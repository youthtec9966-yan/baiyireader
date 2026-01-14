import axios from 'axios'
import { BaseTranslationEngine, ChatResult } from './baseEngine'
import { TranslationResult } from '../../../shared/types/models'

export interface OllamaModel {
  name: string
  size: number
  modifiedAt: string
}

export class OllamaEngine extends BaseTranslationEngine {
  name = 'Ollama'
  
  // 规范化 URL，将 localhost 替换为 127.0.0.1
  private normalizeUrl(url: string): string {
    return url.replace('localhost', '127.0.0.1').replace(/\/+$/, '')
  }
  
  // 静态方法：获取 Ollama 模型列表
  static async getModels(baseUrl: string = 'http://127.0.0.1:11434'): Promise<OllamaModel[]> {
    const normalizedUrl = baseUrl.replace('localhost', '127.0.0.1').replace(/\/+$/, '')
    
    try {
      const response = await axios.get(`${normalizedUrl}/api/tags`, {
        timeout: 5000,
        proxy: false
      })
      
      if (response.data?.models) {
        return response.data.models.map((m: any) => ({
          name: m.name,
          size: m.size,
          modifiedAt: m.modified_at
        }))
      }
      return []
    } catch (error) {
      console.log('[Ollama] 获取模型列表失败:', error)
      return []
    }
  }
  
  async translate(text: string, targetLanguage: string): Promise<TranslationResult> {
    console.log('[Ollama] 开始翻译...')
    try {
      const baseUrl = this.normalizeUrl(this.config.baseUrl || 'http://127.0.0.1:11434')
      const model = this.config.model || 'llama2'
      
      console.log(`[Ollama] URL: ${baseUrl}/api/generate`)
      console.log(`[Ollama] 模型: ${model}`)
      
      const response = await axios.post(
        `${baseUrl}/api/generate`,
        {
          model,
          prompt: this.buildPrompt(text, targetLanguage),
          stream: false,
          options: {
            temperature: 0.1
          }
        },
        {
          headers: {
            'Content-Type': 'application/json'
          },
          timeout: 120000
        }
      )
      
      console.log('[Ollama] 响应状态:', response.status)
      const translatedText = response.data.response?.trim()
      
      if (!translatedText) {
        return { success: false, error: 'Empty response from Ollama' }
      }
      
      console.log(`[Ollama] 翻译成功: ${translatedText.substring(0, 50)}...`)
      return { success: true, translatedText }
    } catch (error) {
      console.log('[Ollama] 翻译失败:', error)
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNREFUSED') {
          return { success: false, error: '无法连接到 Ollama，请确保 Ollama 正在运行' }
        }
        const message = error.response?.data?.error || error.message
        return { success: false, error: `Ollama 错误: ${message}` }
      }
      return { success: false, error: String(error) }
    }
  }
  
  async chat(prompt: string): Promise<ChatResult> {
    try {
      const baseUrl = this.normalizeUrl(this.config.baseUrl || 'http://127.0.0.1:11434')
      const model = this.config.model || 'llama2'
      
      const response = await axios.post(
        `${baseUrl}/api/generate`,
        {
          model,
          prompt,
          stream: false,
          options: {
            temperature: 0.7
          }
        },
        {
          headers: {
            'Content-Type': 'application/json'
          },
          timeout: 120000
        }
      )
      
      const text = response.data.response?.trim()
      if (!text) {
        return { success: false, error: 'Empty response' }
      }
      
      return { success: true, text }
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNREFUSED') {
          return { success: false, error: 'Cannot connect to Ollama' }
        }
        const message = error.response?.data?.error || error.message
        return { success: false, error: message }
      }
      return { success: false, error: String(error) }
    }
  }
  
  async testConnection(): Promise<boolean> {
    const baseUrl = this.normalizeUrl(this.config.baseUrl || 'http://127.0.0.1:11434')
    console.log(`[Ollama] 测试连接: ${baseUrl}`)
    
    // 创建一个不验证证书的 axios 实例（用于本地连接）
    const client = axios.create({
      timeout: 10000,
      // 对于本地连接，禁用一些可能导致问题的选项
      proxy: false,
    })
    
    try {
      // 先尝试获取模型列表
      const response = await client.get(`${baseUrl}/api/tags`)
      
      console.log('[Ollama] 连接成功, 状态:', response.status)
      console.log('[Ollama] 可用模型:', response.data?.models?.map((m: any) => m.name) || [])
      return response.status === 200
    } catch (error) {
      console.log('[Ollama] /api/tags 失败，尝试其他端点...')
      
      // 如果 /api/tags 失败，尝试 /api/version
      try {
        const versionResponse = await client.get(`${baseUrl}/api/version`)
        console.log('[Ollama] 版本检测成功:', versionResponse.data)
        return versionResponse.status === 200
      } catch (versionError) {
        console.log('[Ollama] /api/version 也失败')
        
        // 最后尝试根路径
        try {
          const rootResponse = await client.get(baseUrl)
          console.log('[Ollama] 根路径响应:', rootResponse.status)
          // Ollama 根路径返回 "Ollama is running"
          return rootResponse.status === 200
        } catch (rootError) {
          if (axios.isAxiosError(rootError)) {
            console.log('[Ollama] 连接失败:', rootError.code, rootError.message)
          }
          return false
        }
      }
    }
  }
}
