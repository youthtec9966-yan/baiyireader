
---

# 第六部分：翻译引擎实现

## 6.1 适配器模式设计

我们需要支持多种翻译引擎（DeepSeek、通义千问、OpenAI、Ollama），每种引擎的 API 调用方式不同。使用**适配器模式**，定义统一接口，各引擎分别实现。

### 基础引擎接口

```typescript
// electron/services/translation/baseEngine.ts
import { TranslationEngineConfig } from '../../../shared/types/models'

// 翻译结果接口
export interface TranslationResult {
  success: boolean
  text?: string
  error?: string
}

// 基础引擎抽象类
export abstract class BaseTranslationEngine {
  protected config: TranslationEngineConfig

  constructor(config: TranslationEngineConfig) {
    this.config = config
  }

  // 翻译方法 - 子类必须实现
  abstract translate(
    text: string, 
    targetLanguage: string
  ): Promise<TranslationResult>

  // 测试连接 - 子类必须实现
  abstract testConnection(): Promise<boolean>

  // 聊天方法（用于 AI 导读等功能）
  abstract chat(prompt: string): Promise<TranslationResult>

  // 构建翻译提示词
  protected buildTranslationPrompt(text: string, targetLanguage: string): string {
    const langName = this.getLanguageName(targetLanguage)
    return `请将以下文本翻译成，只输出翻译结果，不要有任何解释：

`
  }

  // 语言代码转名称
  protected getLanguageName(code: string): string {
    const names: Record<string, string> = {
      'zh-CN': '简体中文',
      'zh-TW': '繁體中文',
      'en': 'English',
      'ja': '日本語',
      'ko': '한국어',
      'fr': 'Français',
      'de': 'Deutsch',
      'es': 'Español',
      'ru': 'Русский'
    }
    return names[code] || '简体中文'
  }
}
```

## 6.2 DeepSeek 引擎实现

DeepSeek 使用 OpenAI 兼容的 API 格式。

```typescript
// electron/services/translation/deepseekEngine.ts
import axios from 'axios'
import { BaseTranslationEngine, TranslationResult } from './baseEngine'
import { TranslationEngineConfig } from '../../../shared/types/models'

export class DeepSeekEngine extends BaseTranslationEngine {
  constructor(config: TranslationEngineConfig) {
    super(config)
  }

  async translate(text: string, targetLanguage: string): Promise<TranslationResult> {
    const prompt = this.buildTranslationPrompt(text, targetLanguage)
    return this.chat(prompt)
  }

  async chat(prompt: string): Promise<TranslationResult> {
    try {
      const response = await axios.post(
        `/v1/chat/completions`,
        {
          model: this.config.model || 'deepseek-chat',
          messages: [
            { role: 'user', content: prompt }
          ],
          temperature: 0.3,  // 较低的温度，翻译更稳定
          max_tokens: 2000
        },
        {
          headers: {
            'Authorization': `Bearer `,
            'Content-Type': 'application/json'
          },
          timeout: 30000  // 30 秒超时
        }
      )

      const content = response.data.choices[0]?.message?.content
      if (content) {
        return { success: true, text: content.trim() }
      }
      return { success: false, error: '未获取到翻译结果' }
    } catch (error: any) {
      // 详细的错误处理
      if (error.response) {
        const status = error.response.status
        if (status === 401) {
          return { success: false, error: 'API 密钥无效' }
        }
        if (status === 429) {
          return { success: false, error: '请求过于频繁，请稍后重试' }
        }
        if (status === 500) {
          return { success: false, error: '服务器错误，请稍后重试' }
        }
      }
      if (error.code === 'ECONNREFUSED') {
        return { success: false, error: '无法连接到服务器' }
      }
      return { success: false, error: error.message || '翻译失败' }
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      const result = await this.chat('Hello')
      return result.success
    } catch {
      return false
    }
  }
}
```

## 6.3 Ollama 本地引擎实现

Ollama 是本地运行的大模型，不需要 API 密钥。

```typescript
// electron/services/translation/ollamaEngine.ts
import axios from 'axios'
import { BaseTranslationEngine, TranslationResult } from './baseEngine'
import { TranslationEngineConfig } from '../../../shared/types/models'

export class OllamaEngine extends BaseTranslationEngine {
  constructor(config: TranslationEngineConfig) {
    super(config)
    // 默认地址
    if (!this.config.baseUrl) {
      this.config.baseUrl = 'http://127.0.0.1:11434'
    }
  }

  async translate(text: string, targetLanguage: string): Promise<TranslationResult> {
    const prompt = this.buildTranslationPrompt(text, targetLanguage)
    return this.chat(prompt)
  }

  async chat(prompt: string): Promise<TranslationResult> {
    try {
      // Ollama 使用不同的 API 格式
      const response = await axios.post(
        `/api/generate`,
        {
          model: this.config.model || 'llama2',
          prompt: prompt,
          stream: false,  // 不使用流式响应
          options: {
            temperature: 0.3
          }
        },
        {
          timeout: 60000  // Ollama 本地运行可能较慢
        }
      )

      const content = response.data.response
      if (content) {
        return { success: true, text: content.trim() }
      }
      return { success: false, error: '未获取到翻译结果' }
    } catch (error: any) {
      if (error.code === 'ECONNREFUSED') {
        return { 
          success: false, 
          error: 'Ollama 服务未启动，请先运行 ollama serve' 
        }
      }
      return { success: false, error: error.message || '翻译失败' }
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      // 检查 Ollama 是否运行
      await axios.get(`/api/tags`)
      return true
    } catch {
      return false
    }
  }

  // 获取可用模型列表
  static async getModels(baseUrl: string): Promise<{ name: string; size: number }[]> {
    try {
      const response = await axios.get(`/api/tags`)
      return response.data.models || []
    } catch {
      return []
    }
  }
}
```

## 6.4 翻译服务（统一入口）

```typescript
// electron/services/translationService.ts
import { BaseTranslationEngine, TranslationResult } from './translation/baseEngine'
import { DeepSeekEngine } from './translation/deepseekEngine'
import { QwenEngine } from './translation/qwenEngine'
import { OpenAIEngine } from './translation/openaiEngine'
import { OllamaEngine } from './translation/ollamaEngine'
import { translationCacheService } from './translationCacheService'
import { TranslationEngineConfig, TranslationRequest } from '../../shared/types/models'

class TranslationService {
  private engine: BaseTranslationEngine | null = null

  // 设置翻译引擎
  setEngine(config: TranslationEngineConfig): void {
    switch (config.type) {
      case 'deepseek':
        this.engine = new DeepSeekEngine(config)
        break
      case 'qwen':
        this.engine = new QwenEngine(config)
        break
      case 'openai':
        this.engine = new OpenAIEngine(config)
        break
      case 'ollama':
        this.engine = new OllamaEngine(config)
        break
      default:
        throw new Error(`不支持的翻译引擎: `)
    }
  }

  // 翻译
  async translate(request: TranslationRequest): Promise<TranslationResult & { translatedText?: string }> {
    if (!this.engine) {
      return { success: false, error: '翻译引擎未初始化' }
    }

    // 先检查缓存
    const cached = translationCacheService.getTranslation(
      request.bookId,
      request.chapterId,
      request.paragraphId
    )
    if (cached) {
      return { success: true, translatedText: cached.translatedText }
    }

    // 调用引擎翻译
    const result = await this.engine.translate(request.text, request.targetLanguage)

    if (result.success && result.text) {
      // 保存到缓存
      translationCacheService.saveTranslation({
        bookId: request.bookId,
        chapterId: request.chapterId,
        paragraphId: request.paragraphId,
        originalText: request.text,
        translatedText: result.text,
        targetLanguage: request.targetLanguage
      })
      return { success: true, translatedText: result.text }
    }

    return { success: false, error: result.error }
  }

  // 测试连接
  async testConnection(): Promise<boolean> {
    if (!this.engine) return false
    return this.engine.testConnection()
  }
}

export const translationService = new TranslationService()
```

## 6.5 翻译缓存服务

```typescript
// electron/services/translationCacheService.ts
import { getDatabase, commitChanges } from './database'

interface TranslationRecord {
  bookId: string
  chapterId: string
  paragraphId: string
  originalText: string
  translatedText: string
  targetLanguage: string
  translatedAt: string
}

class TranslationCacheService {
  private getCache(): TranslationRecord[] {
    const db = getDatabase()
    if (!db.translations) {
      db.translations = []
    }
    return db.translations
  }

  // 获取单条翻译
  getTranslation(
    bookId: string, 
    chapterId: string, 
    paragraphId: string
  ): TranslationRecord | null {
    const cache = this.getCache()
    return cache.find(t => 
      t.bookId === bookId && 
      t.chapterId === chapterId && 
      t.paragraphId === paragraphId
    ) || null
  }

  // 获取章节所有翻译
  getChapterTranslations(bookId: string, chapterId: string): TranslationRecord[] {
    const cache = this.getCache()
    return cache.filter(t => t.bookId === bookId && t.chapterId === chapterId)
  }

  // 保存翻译
  saveTranslation(record: Omit<TranslationRecord, 'translatedAt'>): void {
    const cache = this.getCache()
    
    // 检查是否已存在
    const existingIndex = cache.findIndex(t =>
      t.bookId === record.bookId &&
      t.chapterId === record.chapterId &&
      t.paragraphId === record.paragraphId
    )

    const newRecord: TranslationRecord = {
      ...record,
      translatedAt: new Date().toISOString()
    }

    if (existingIndex >= 0) {
      cache[existingIndex] = newRecord
    } else {
      cache.push(newRecord)
    }

    commitChanges()
  }

  // 删除翻译
  deleteTranslation(
    bookId: string, 
    chapterId: string, 
    paragraphId: string
  ): void {
    const db = getDatabase()
    db.translations = this.getCache().filter(t =>
      !(t.bookId === bookId && 
        t.chapterId === chapterId && 
        t.paragraphId === paragraphId)
    )
    commitChanges()
  }
}

export const translationCacheService = new TranslationCacheService()
```

