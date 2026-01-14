import axios from 'axios'
import { BaseTranslationEngine, ChatResult } from './baseEngine'
import { TranslationResult } from '../../../shared/types/models'
import { cloudService } from '../cloudService'

export class CloudEngine extends BaseTranslationEngine {
  name = 'Cloud Service'
  
  async translate(text: string, targetLanguage: string): Promise<TranslationResult> {
    console.log('[CloudEngine] 开始翻译...')
    
    try {
      const result = await cloudService.translate(text, targetLanguage)
      return result
    } catch (error) {
      console.log('[CloudEngine] 翻译失败:', error)
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNREFUSED') {
          return { success: false, error: '无法连接到云服务，请检查网络连接' }
        }
        const message = error.response?.data?.error || error.message
        return { success: false, error: `云服务错误: ${message}` }
      }
      return { success: false, error: String(error) }
    }
  }
  
  async chat(prompt: string): Promise<ChatResult> {
    try {
      const result = await cloudService.chat(prompt)
      return result
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNREFUSED') {
          return { success: false, error: '无法连接到云服务' }
        }
        const message = error.response?.data?.error || error.message
        return { success: false, error: message }
      }
      return { success: false, error: String(error) }
    }
  }
  
  async testConnection(): Promise<boolean> {
    console.log('[CloudEngine] 测试连接...')
    try {
      const result = await cloudService.testConnection()
      console.log('[CloudEngine] 连接测试结果:', result)
      return result
    } catch (error) {
      console.log('[CloudEngine] 连接测试失败:', error)
      return false
    }
  }
}
