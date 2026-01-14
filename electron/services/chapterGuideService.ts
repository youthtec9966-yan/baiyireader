import { settingsService } from './settingsService'
import { getDatabase, commitChanges } from './database'
import { DeepSeekEngine } from './translation/deepseekEngine'
import { QwenEngine } from './translation/qwenEngine'
import { OpenAIEngine } from './translation/openaiEngine'
import { OllamaEngine } from './translation/ollamaEngine'

// 导读缓存
interface GuideCache {
  [key: string]: {  // key = bookId:chapterId
    guide: string
    createdAt: string
  }
}

// 最大内容长度（字符数），超过这个长度需要截取
const MAX_CONTENT_LENGTH = 8000

class ChapterGuideService {
  private getCache(): GuideCache {
    const db = getDatabase()
    if (!db.chapterGuides) {
      db.chapterGuides = {}
    }
    return db.chapterGuides as GuideCache
  }

  // 获取缓存的导读
  getCachedGuide(bookId: string, chapterId: string): string | null {
    const cache = this.getCache()
    const key = `${bookId}:${chapterId}`
    return cache[key]?.guide || null
  }

  // 保存导读到缓存
  private saveGuide(bookId: string, chapterId: string, guide: string): void {
    const cache = this.getCache()
    const key = `${bookId}:${chapterId}`
    cache[key] = {
      guide,
      createdAt: new Date().toISOString()
    }
    commitChanges()
  }

  // 处理超长内容：提取开头、中间、结尾
  private truncateContent(content: string): string {
    if (content.length <= MAX_CONTENT_LENGTH) {
      return content
    }

    const partLength = Math.floor(MAX_CONTENT_LENGTH / 3)
    const start = content.substring(0, partLength)
    const middleStart = Math.floor(content.length / 2) - Math.floor(partLength / 2)
    const middle = content.substring(middleStart, middleStart + partLength)
    const end = content.substring(content.length - partLength)

    return `[章节开头]\n${start}\n\n[章节中间]\n${middle}\n\n[章节结尾]\n${end}\n\n[注：由于章节内容较长，以上为摘取的关键部分]`
  }

  // 生成导读
  async generateGuide(
    bookId: string,
    chapterId: string,
    chapterTitle: string,
    content: string,
    targetLanguage: string,
    forceRegenerate = false
  ): Promise<{ success: boolean; guide?: string; error?: string }> {
    // 如果强制重新生成，先删除缓存
    if (forceRegenerate) {
      this.deleteGuide(bookId, chapterId)
    } else {
      // 先检查缓存
      const cached = this.getCachedGuide(bookId, chapterId)
      if (cached) {
        return { success: true, guide: cached }
      }
    }

    const settings = settingsService.getSettings()
    const engineConfig = settings.translationEngine

    // 处理超长内容
    const processedContent = this.truncateContent(content)

    // 构建提示词
    const prompt = this.buildPrompt(chapterTitle, processedContent, targetLanguage)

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
        return { success: false, error: result.error || '生成导读失败' }
      }

      // 保存到缓存
      this.saveGuide(bookId, chapterId, result.text)

      return { success: true, guide: result.text }
    } catch (error) {
      console.error('Generate guide error:', error)
      return { success: false, error: String(error) }
    }
  }

  private buildPrompt(chapterTitle: string, content: string, targetLanguage: string): string {
    const langName = this.getLanguageName(targetLanguage)
    
    return `你是一位专业的阅读导师和内容分析专家。请仔细阅读以下章节内容，用${langName}撰写一份详尽的导读分析。

章节标题：${chapterTitle}

章节内容：
${content}

请按以下格式撰写详细导读（500-800字）：

📖 **内容概要**
详细概括本章的主要内容、情节发展和叙事脉络。包括：
- 主要事件和场景描述
- 人物行为和互动
- 时间线和背景信息

📌 **核心观点与事实**
提炼本章中的关键信息：
- 重要的事实、数据或历史背景
- 作者表达的核心观点或论述
- 关键概念和术语解释
- 值得记住的引用或金句

👥 **人物分析**（如适用）
- 本章涉及的主要人物
- 人物的行为动机和心理状态
- 人物关系的发展变化

💡 **深度解读**
- 本章的主题意义
- 与全书或更大背景的关联
- 作者的写作手法或叙事技巧

🤔 **思考与启发**
提出2-3个引发深度思考的问题，帮助读者：
- 理解文本的深层含义
- 联系现实或个人经验
- 为后续阅读做准备

请确保导读内容详实、有深度，能够帮助读者全面理解本章内容。直接输出导读内容，不要有其他说明。`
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

  // 删除缓存的导读
  deleteGuide(bookId: string, chapterId: string): void {
    const cache = this.getCache()
    const key = `${bookId}:${chapterId}`
    delete cache[key]
    commitChanges()
  }
}

export const chapterGuideService = new ChapterGuideService()
