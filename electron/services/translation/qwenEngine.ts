import axios from 'axios'
import { BaseTranslationEngine, ChatResult } from './baseEngine'
import { TranslationResult } from '../../../shared/types/models'

export class QwenEngine extends BaseTranslationEngine {
  name = 'Qwen'
  
  async translate(text: string, targetLanguage: string): Promise<TranslationResult> {
    try {
      if (!this.config.apiKey) {
        return { success: false, error: 'API Key not configured' }
      }
      
      const baseUrl = (this.config.baseUrl || 'https://dashscope.aliyuncs.com/compatible-mode').replace(/\/+$/, '')
      const model = this.config.model || 'qwen-turbo'
      
      const response = await axios.post(
        `${baseUrl}/v1/chat/completions`,
        {
          model,
          messages: [
            {
              role: 'user',
              content: this.buildPrompt(text, targetLanguage)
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
      
      const translatedText = response.data.choices[0]?.message?.content?.trim()
      
      if (!translatedText) {
        return { success: false, error: 'Empty response from API' }
      }
      
      return { success: true, translatedText }
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const message = error.response?.data?.error?.message || error.message
        return { success: false, error: `Qwen API error: ${message}` }
      }
      return { success: false, error: String(error) }
    }
  }
  
  async chat(prompt: string): Promise<ChatResult> {
    try {
      if (!this.config.apiKey) {
        return { success: false, error: 'API Key not configured' }
      }
      
      const baseUrl = (this.config.baseUrl || 'https://dashscope.aliyuncs.com/compatible-mode').replace(/\/+$/, '')
      const model = this.config.model || 'qwen-turbo'
      
      const response = await axios.post(
        `${baseUrl}/v1/chat/completions`,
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
    try {
      if (!this.config.apiKey) {
        return false
      }
      
      const baseUrl = (this.config.baseUrl || 'https://dashscope.aliyuncs.com/compatible-mode').replace(/\/+$/, '')
      
      const response = await axios.post(
        `${baseUrl}/v1/chat/completions`,
        {
          model: this.config.model || 'qwen-turbo',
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
      
      return response.status === 200
    } catch {
      return false
    }
  }
}
