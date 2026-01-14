import axios from 'axios'
import { config } from '../config'

export interface TranslationResult {
  success: boolean
  translatedText?: string
  error?: string
  characters?: number
}

export class TranslationService {
  // 翻译文本
  async translate(text: string, targetLanguage: string): Promise<TranslationResult> {
    try {
      const characters = text.length
      
      // 构建翻译提示词
      const prompt = this.buildTranslationPrompt(text, targetLanguage)
      
      // 调用 DeepSeek API
      const response = await axios.post(
        `${config.deepseek.baseUrl}/chat/completions`,
        {
          model: config.deepseek.model,
          messages: [
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.3,
          max_tokens: 2000
        },
        {
          headers: {
            'Authorization': `Bearer ${config.deepseek.apiKey}`,
            'Content-Type': 'application/json'
          },
          timeout: 60000
        }
      )
      
      const translatedText = response.data.choices[0]?.message?.content?.trim()
      
      if (!translatedText) {
        return {
          success: false,
          error: '翻译结果为空'
        }
      }
      
      console.log(`[TranslationService] 翻译成功: ${characters} 字符`)
      
      return {
        success: true,
        translatedText,
        characters
      }
    } catch (error) {
      console.error('[TranslationService] 翻译失败:', error)
      
      if (axios.isAxiosError(error)) {
        const message = error.response?.data?.error?.message || error.message
        return {
          success: false,
          error: `翻译服务错误: ${message}`
        }
      }
      
      return {
        success: false,
        error: String(error)
      }
    }
  }
  
  // 聊天（用于查词等）
  async chat(prompt: string): Promise<{ success: boolean; text?: string; error?: string; characters?: number }> {
    try {
      const characters = prompt.length
      
      const response = await axios.post(
        `${config.deepseek.baseUrl}/chat/completions`,
        {
          model: config.deepseek.model,
          messages: [
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.7,
          max_tokens: 1000
        },
        {
          headers: {
            'Authorization': `Bearer ${config.deepseek.apiKey}`,
            'Content-Type': 'application/json'
          },
          timeout: 60000
        }
      )
      
      const text = response.data.choices[0]?.message?.content?.trim()
      
      if (!text) {
        return {
          success: false,
          error: '响应为空'
        }
      }
      
      console.log(`[TranslationService] 聊天成功: ${characters} 字符`)
      
      return {
        success: true,
        text,
        characters
      }
    } catch (error) {
      console.error('[TranslationService] 聊天失败:', error)
      
      if (axios.isAxiosError(error)) {
        const message = error.response?.data?.error?.message || error.message
        return {
          success: false,
          error: `服务错误: ${message}`
        }
      }
      
      return {
        success: false,
        error: String(error)
      }
    }
  }
  
  // 构建翻译提示词
  private buildTranslationPrompt(text: string, targetLanguage: string): string {
    const languageMap: Record<string, string> = {
      'zh-CN': '简体中文',
      'zh-TW': '繁体中文',
      'en': 'English',
      'ja': '日本語',
      'ko': '한국어',
      'fr': 'Français',
      'de': 'Deutsch',
      'es': 'Español',
      'ru': 'Русский'
    }
    
    const targetLang = languageMap[targetLanguage] || targetLanguage
    
    return `请将以下文本翻译成${targetLang}，保持原文的语气和风格，只返回翻译结果，不要添加任何解释：

${text}`
  }
}

export const translationService = new TranslationService()
