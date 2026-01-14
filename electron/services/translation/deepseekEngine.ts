import axios from 'axios'
import { BaseTranslationEngine, ChatResult } from './baseEngine'
import { TranslationResult } from '../../../shared/types/models'

export class DeepSeekEngine extends BaseTranslationEngine {
  name = 'DeepSeek'
  
  async translate(text: string, targetLanguage: string): Promise<TranslationResult> {
    const startTime = Date.now()
    console.log(`[DeepSeek] 开始翻译: "${text.substring(0, 50)}..."`)
    
    try {
      if (!this.config.apiKey) {
        console.log('[DeepSeek] 错误: API Key 未配置')
        return { success: false, error: 'API Key not configured' }
      }
      
      const baseUrl = (this.config.baseUrl || 'https://api.deepseek.com').replace(/\/+$/, '')
      const model = this.config.model || 'deepseek-chat'
      const url = `${baseUrl}/chat/completions`
      const prompt = this.buildPrompt(text, targetLanguage)
      
      console.log(`[DeepSeek] 请求URL: ${url}`)
      console.log(`[DeepSeek] 模型: ${model}`)
      console.log(`[DeepSeek] 提示词: ${prompt}`)
      
      const response = await axios.post(
        url,
        {
          model,
          messages: [
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.1,
          max_tokens: 1024
        },
        {
          headers: {
            'Authorization': `Bearer ${this.config.apiKey}`,
            'Content-Type': 'application/json'
          },
          timeout: 60000
        }
      )
      
      const elapsed = Date.now() - startTime
      console.log(`[DeepSeek] 响应状态: ${response.status}, 耗时: ${elapsed}ms`)
      console.log(`[DeepSeek] 响应数据:`, JSON.stringify(response.data, null, 2))
      
      const translatedText = response.data.choices[0]?.message?.content?.trim()
      
      if (!translatedText) {
        console.log('[DeepSeek] 错误: 响应为空')
        return { success: false, error: 'Empty response from API' }
      }
      
      console.log(`[DeepSeek] 翻译成功: "${translatedText.substring(0, 50)}..."`)
      return { success: true, translatedText }
    } catch (error) {
      const elapsed = Date.now() - startTime
      console.log(`[DeepSeek] 请求失败, 耗时: ${elapsed}ms`)
      
      if (axios.isAxiosError(error)) {
        console.log(`[DeepSeek] Axios错误:`, error.message)
        console.log(`[DeepSeek] 错误代码:`, error.code)
        console.log(`[DeepSeek] 响应状态:`, error.response?.status)
        console.log(`[DeepSeek] 响应数据:`, error.response?.data)
        
        const message = error.response?.data?.error?.message || error.message
        return { success: false, error: `DeepSeek API error: ${message}` }
      }
      console.log(`[DeepSeek] 未知错误:`, error)
      return { success: false, error: String(error) }
    }
  }
  
  async chat(prompt: string): Promise<ChatResult> {
    try {
      if (!this.config.apiKey) {
        return { success: false, error: 'API Key not configured' }
      }
      
      const baseUrl = (this.config.baseUrl || 'https://api.deepseek.com').replace(/\/+$/, '')
      const model = this.config.model || 'deepseek-chat'
      
      const response = await axios.post(
        `${baseUrl}/chat/completions`,
        {
          model,
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.7,
          max_tokens: 2048
        },
        {
          headers: {
            'Authorization': `Bearer ${this.config.apiKey}`,
            'Content-Type': 'application/json'
          },
          timeout: 60000
        }
      )
      
      const text = response.data.choices[0]?.message?.content?.trim()
      if (!text) {
        return { success: false, error: 'Empty response' }
      }
      
      return { success: true, text }
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const message = error.response?.data?.error?.message || error.message
        return { success: false, error: message }
      }
      return { success: false, error: String(error) }
    }
  }
  
  async testConnection(): Promise<boolean> {
    console.log('[DeepSeek] 测试连接...')
    try {
      if (!this.config.apiKey) {
        console.log('[DeepSeek] 测试失败: API Key 未配置')
        return false
      }
      
      const baseUrl = (this.config.baseUrl || 'https://api.deepseek.com').replace(/\/+$/, '')
      
      const response = await axios.post(
        `${baseUrl}/chat/completions`,
        {
          model: this.config.model || 'deepseek-chat',
          messages: [{ role: 'user', content: '你好' }],
          max_tokens: 10
        },
        {
          headers: {
            'Authorization': `Bearer ${this.config.apiKey}`,
            'Content-Type': 'application/json'
          },
          timeout: 15000
        }
      )
      
      console.log('[DeepSeek] 测试成功, 状态:', response.status)
      return response.status === 200
    } catch (error) {
      console.log('[DeepSeek] 测试失败:', error)
      return false
    }
  }
}
