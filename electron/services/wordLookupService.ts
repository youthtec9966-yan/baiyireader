import { translationService } from './translationService'
import { settingsService } from './settingsService'

export interface WordLookupRequest {
  word: string
  sentence: string
  sourceLanguage?: string
}

export interface WordLookupResult {
  success: boolean
  explanation?: string
  error?: string
}

// 语言名称映射
const LANGUAGE_NAMES: Record<string, string> = {
  'en': 'English',
  'zh-CN': 'Chinese',
  'zh-TW': 'Chinese',
  'ja': 'Japanese',
  'ko': 'Korean',
  'fr': 'French',
  'de': 'German',
  'es': 'Spanish',
  'ru': 'Russian',
}

export class WordLookupService {
  async lookup(request: WordLookupRequest): Promise<WordLookupResult> {
    try {
      const settings = settingsService.getSettings()
      const targetLang = settings.targetLanguage
      const targetLangName = LANGUAGE_NAMES[targetLang] || targetLang
      
      // 检测源语言
      const sourceLang = request.sourceLanguage || this.detectLanguage(request.word)
      const sourceLangName = LANGUAGE_NAMES[sourceLang] || sourceLang
      
      // 构建提示词
      const prompt = this.buildPrompt(request.word, request.sentence, sourceLangName, targetLangName)
      
      // 调用翻译服务（复用现有的大模型接口）
      const result = await translationService.lookupWord(prompt)
      
      if (result.success && result.text) {
        return {
          success: true,
          explanation: result.text
        }
      }
      
      return {
        success: false,
        error: result.error || 'Lookup failed'
      }
    } catch (error) {
      console.error('Word lookup error:', error)
      return {
        success: false,
        error: String(error)
      }
    }
  }
  
  private buildPrompt(word: string, sentence: string, sourceLang: string, targetLang: string): string {
    return `You are an experienced ${sourceLang} language teacher. Please explain the word "${word}" in the context of the following sentence. Provide your explanation in ${targetLang}.

Sentence: "${sentence}"

Please include:
1. The meaning of "${word}" in this specific context
2. Common usages and collocations
3. 2-3 example sentences with translations

Keep your explanation clear and helpful for language learners.`
  }
  
  private detectLanguage(text: string): string {
    // 检测中文
    if (/[\u4e00-\u9fa5]/.test(text)) {
      return 'zh-CN'
    }
    // 检测日文
    if (/[\u3040-\u309f\u30a0-\u30ff]/.test(text)) {
      return 'ja'
    }
    // 检测韩文
    if (/[\uac00-\ud7af]/.test(text)) {
      return 'ko'
    }
    // 默认英文
    return 'en'
  }
}

export const wordLookupService = new WordLookupService()
