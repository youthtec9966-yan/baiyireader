import { TranslationEngineConfig, TranslationResult } from '../../../shared/types/models'

export interface ChatResult {
  success: boolean
  text?: string
  error?: string
}

export interface TranslationEngine {
  name: string
  translate(text: string, targetLanguage: string): Promise<TranslationResult>
  testConnection(): Promise<boolean>
  chat(prompt: string): Promise<ChatResult>
}

export abstract class BaseTranslationEngine implements TranslationEngine {
  abstract name: string
  protected config: TranslationEngineConfig
  
  constructor(config: TranslationEngineConfig) {
    this.config = config
  }
  
  abstract translate(text: string, targetLanguage: string): Promise<TranslationResult>
  
  abstract testConnection(): Promise<boolean>
  
  // Generic chat method for word lookup and other AI tasks
  abstract chat(prompt: string): Promise<ChatResult>
  
  protected buildPrompt(text: string, targetLanguage: string): string {
    const languageNames: Record<string, string> = {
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
    
    const targetLangName = languageNames[targetLanguage] || targetLanguage
    
    return `翻译成${targetLangName}，只输出译文：

${text}`
  }
}
