import { settingsService } from './settingsService'
import { getDatabase, commitChanges } from './database'
import { DeepSeekEngine } from './translation/deepseekEngine'
import { QwenEngine } from './translation/qwenEngine'
import { OpenAIEngine } from './translation/openaiEngine'
import { OllamaEngine } from './translation/ollamaEngine'
import { BrowserWindow } from 'electron'

// 速读摘要缓存
interface SummaryCache {
  [key: string]: {  // key = bookId:chapterId
    summary: string
    createdAt: string
  }
}

// 每段原文的字符数
const CHUNK_SIZE = 2000
// 压缩比例：原文的 10%
const COMPRESSION_RATIO = 0.1

class SpeedReadingService {
  private getCache(): SummaryCache {
    const db = getDatabase()
    if (!db.speedReadingSummaries) {
      db.speedReadingSummaries = {}
    }
    return db.speedReadingSummaries as SummaryCache
  }

  // 获取缓存的摘要
  getCachedSummary(bookId: string, chapterId: string): string | null {
    const cache = this.getCache()
    const key = `${bookId}:${chapterId}`
    return cache[key]?.summary || null
  }

  // 保存摘要到缓存
  saveSummary(bookId: string, chapterId: string, summary: string): void {
    const cache = this.getCache()
    const key = `${bookId}:${chapterId}`
    cache[key] = {
      summary,
      createdAt: new Date().toISOString()
    }
    commitChanges()
  }

  // 将内容分成多个块
  splitIntoChunks(content: string): string[] {
    const chunks: string[] = []
    let currentChunk = ''
    
    // 按段落分割
    const paragraphs = content.split(/\n\n+/)
    
    for (const paragraph of paragraphs) {
      if (currentChunk.length + paragraph.length > CHUNK_SIZE && currentChunk.length > 0) {
        chunks.push(currentChunk.trim())
        currentChunk = paragraph
      } else {
        currentChunk += (currentChunk ? '\n\n' : '') + paragraph
      }
    }
    
    if (currentChunk.trim()) {
      chunks.push(currentChunk.trim())
    }
    
    return chunks
  }

  // 生成单个块的摘要
  async generateChunkSummary(
    chunkContent: string,
    chunkIndex: number,
    totalChunks: number,
    targetLanguage: string
  ): Promise<{ success: boolean; summary?: string; error?: string }> {
    const settings = settingsService.getSettings()
    const engineConfig = settings.translationEngine

    // 计算目标字数
    const targetLength = Math.max(50, Math.floor(chunkContent.length * COMPRESSION_RATIO))

    const prompt = this.buildChunkPrompt(chunkContent, chunkIndex, totalChunks, targetLanguage, targetLength)

    try {
      let result: { success: boolean; text?: string; error?: string }

      switch (engineConfig.type) {
        case 'deepseek': {
          const engine = new DeepSeekEngine(engineConfig)
          result = await engine.chat(prompt)
          break
        }
        case 'qwen': {
          const engine = new QwenEngine(engineConfig)
          result = await engine.chat(prompt)
          break
        }
        case 'openai': {
          const engine = new OpenAIEngine(engineConfig)
          result = await engine.chat(prompt)
          break
        }
        case 'ollama': {
          const engine = new OllamaEngine(engineConfig)
          result = await engine.chat(prompt)
          break
        }
        default:
          return { success: false, error: '不支持的翻译引擎' }
      }

      if (!result.success || !result.text) {
        return { success: false, error: result.error || '生成摘要失败' }
      }

      return { success: true, summary: result.text }
    } catch (error) {
      console.error('Generate chunk summary error:', error)
      return { success: false, error: String(error) }
    }
  }

  // 生成完整摘要（分块处理，渐进式返回）
  async generateSummary(
    bookId: string,
    chapterId: string,
    _chapterTitle: string,
    content: string,
    targetLanguage: string,
    forceRegenerate = false
  ): Promise<{ success: boolean; summary?: string; error?: string }> {
    // 如果不是强制重新生成，先检查缓存
    if (!forceRegenerate) {
      const cached = this.getCachedSummary(bookId, chapterId)
      if (cached) {
        return { success: true, summary: cached }
      }
    }

    // 分块处理
    const chunks = this.splitIntoChunks(content)
    const totalChunks = chunks.length
    const summaries: string[] = []

    // 发送进度事件到渲染进程
    const sendProgress = (current: number, total: number, partialSummary: string) => {
      const windows = BrowserWindow.getAllWindows()
      windows.forEach(window => {
        window.webContents.send('speed:progress', {
          bookId,
          chapterId,
          current,
          total,
          partialSummary
        })
      })
    }

    // 逐块生成摘要
    for (let i = 0; i < chunks.length; i++) {
      const result = await this.generateChunkSummary(chunks[i], i, totalChunks, targetLanguage)
      
      if (!result.success) {
        return { success: false, error: result.error }
      }

      summaries.push(result.summary!)
      
      // 发送进度更新
      const partialSummary = summaries.join('\n\n')
      sendProgress(i + 1, totalChunks, partialSummary)
    }

    // 合并所有摘要
    const fullSummary = summaries.join('\n\n')
    
    // 保存到缓存
    this.saveSummary(bookId, chapterId, fullSummary)

    return { success: true, summary: fullSummary }
  }

  private buildChunkPrompt(content: string, chunkIndex: number, totalChunks: number, targetLanguage: string, targetLength: number): string {
    const langName = this.getLanguageName(targetLanguage)
    const position = totalChunks > 1 ? `（第 ${chunkIndex + 1}/${totalChunks} 部分）` : ''
    
    return `你是一位专业的内容压缩专家。请将以下内容${position}压缩为约 ${targetLength} 字的精华摘要，用${langName}输出。

原文内容：
${content}

压缩要求：
1. 保留关键信息、核心观点和重要事实
2. 保持原文的逻辑顺序
3. 删除冗余描述和次要细节
4. 使用简洁有力的语言
5. 目标字数约 ${targetLength} 字

请直接输出压缩后的内容，不要有任何说明或标注。`
  }

  private getLanguageName(code: string): string {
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

  // 删除缓存的摘要
  deleteSummary(bookId: string, chapterId: string): void {
    const cache = this.getCache()
    const key = `${bookId}:${chapterId}`
    delete cache[key]
    commitChanges()
  }
}

export const speedReadingService = new SpeedReadingService()
