import { TranslationEngine } from './translation/baseEngine'
import { DeepSeekEngine } from './translation/deepseekEngine'
import { QwenEngine } from './translation/qwenEngine'
import { OpenAIEngine } from './translation/openaiEngine'
import { OllamaEngine } from './translation/ollamaEngine'
import { CloudEngine } from './translation/cloudEngine'
import { translationCacheService } from './translationCacheService'
import { settingsService } from './settingsService'
import { 
  TranslationEngineConfig, 
  TranslationRequest, 
  TranslationResult,
  TranslationRecord
} from '../../shared/types/models'

export class TranslationService {
  private engine: TranslationEngine | null = null
  private requestQueue: Map<string, Promise<TranslationResult>> = new Map()
  
  // Initialize engine from settings
  async initialize(): Promise<void> {
    const settings = settingsService.getSettings()
    this.setEngine(settings.translationEngine)
  }
  
  // Set the translation engine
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
      case 'cloud':
        this.engine = new CloudEngine()
        break
      default:
        throw new Error(`Unknown engine type: ${config.type}`)
    }
  }
  
  // Translate text with caching (now handles single sentences)
  async translate(request: TranslationRequest): Promise<TranslationResult> {
    console.log(`[TranslationService] 收到翻译请求: "${request.text.substring(0, 30)}..."`)
    
    // Check cache first
    const cached = translationCacheService.getTranslation(
      request.bookId,
      request.chapterId,
      request.paragraphId, // This is now sentence ID
      request.targetLanguage
    )
    
    if (cached) {
      console.log(`[TranslationService] 命中缓存`)
      return { success: true, translatedText: cached.translatedText }
    }
    
    // Check if already translating this sentence
    const queueKey = `${request.bookId}:${request.chapterId}:${request.paragraphId}:${request.targetLanguage}`
    const existingRequest = this.requestQueue.get(queueKey)
    if (existingRequest) {
      console.log(`[TranslationService] 已在翻译队列中，等待...`)
      return existingRequest
    }
    
    console.log(`[TranslationService] 开始翻译...`)
    // Perform translation
    const translationPromise = this.performTranslation(request)
    this.requestQueue.set(queueKey, translationPromise)
    
    try {
      const result = await translationPromise
      console.log(`[TranslationService] 翻译完成:`, result.success ? '成功' : `失败: ${result.error}`)
      return result
    } finally {
      this.requestQueue.delete(queueKey)
    }
  }
  
  private async performTranslation(request: TranslationRequest): Promise<TranslationResult> {
    if (!this.engine) {
      console.log(`[TranslationService] 引擎未初始化，正在初始化...`)
      await this.initialize()
    }
    
    if (!this.engine) {
      console.log(`[TranslationService] 引擎初始化失败`)
      return { success: false, error: 'Translation engine not configured' }
    }
    
    console.log(`[TranslationService] 使用引擎: ${this.engine.name}`)
    const result = await this.engine.translate(request.text, request.targetLanguage)
    
    // Cache successful translation
    if (result.success && result.translatedText) {
      const settings = settingsService.getSettings()
      
      const record: Omit<TranslationRecord, 'id'> = {
        bookId: request.bookId,
        chapterId: request.chapterId,
        paragraphId: request.paragraphId,
        originalText: request.text,
        translatedText: result.translatedText,
        targetLanguage: request.targetLanguage,
        translatedAt: new Date().toISOString(),
        engineType: settings.translationEngine.type
      }
      
      translationCacheService.saveTranslation(record)
    }
    
    return result
  }
  
  // Translate multiple paragraphs
  async translateBatch(requests: TranslationRequest[]): Promise<Map<string, TranslationResult>> {
    const results = new Map<string, TranslationResult>()
    
    // Process in parallel with concurrency limit
    const concurrencyLimit = 3
    const chunks: TranslationRequest[][] = []
    
    for (let i = 0; i < requests.length; i += concurrencyLimit) {
      chunks.push(requests.slice(i, i + concurrencyLimit))
    }
    
    for (const chunk of chunks) {
      const chunkResults = await Promise.all(
        chunk.map(async (req) => {
          const result = await this.translate(req)
          return { paragraphId: req.paragraphId, result }
        })
      )
      
      chunkResults.forEach(({ paragraphId, result }) => {
        results.set(paragraphId, result)
      })
    }
    
    return results
  }
  
  // Test connection to the translation service
  async testConnection(): Promise<boolean> {
    if (!this.engine) {
      await this.initialize()
    }
    
    if (!this.engine) {
      return false
    }
    
    return this.engine.testConnection()
  }
  
  // Lookup word using the AI model (for dictionary-like explanations)
  async lookupWord(prompt: string): Promise<{ success: boolean; text?: string; error?: string }> {
    if (!this.engine) {
      await this.initialize()
    }
    
    if (!this.engine) {
      return { success: false, error: 'Translation engine not configured' }
    }
    
    try {
      // Use the engine's chat/completion capability directly
      const result = await this.engine.chat(prompt)
      return result
    } catch (error) {
      console.error('Word lookup error:', error)
      return { success: false, error: String(error) }
    }
  }
  
  // Get current engine name
  getEngineName(): string {
    return this.engine?.name || 'Not configured'
  }
}

export const translationService = new TranslationService()
