import axios from 'axios'
import { randomUUID } from 'crypto'
import { app } from 'electron'
import * as fs from 'fs'
import * as path from 'path'
import { TranslationResult } from '../../shared/types/models'
import { ChatResult } from './translation/baseEngine'

// 云服务配置
const CLOUD_CONFIG = {
  // 你的服务器地址（部署后替换）
  baseUrl: 'https://your-server.com/api',
  // 开发测试用的本地地址
  devUrl: 'http://127.0.0.1:3001/api',
  // 是否使用开发模式
  isDev: true,  // 部署时改为 false
  // 请求超时
  timeout: 60000,
}

export interface CloudQuota {
  quota: number
  totalUsed: number
}

export interface PaymentOrder {
  orderId: string
  qrcode: string
  amount: number
}

class CloudService {
  private deviceId: string | null = null
  private deviceIdPath: string
  
  constructor() {
    // 设备ID存储路径
    const userDataPath = app.getPath('userData')
    this.deviceIdPath = path.join(userDataPath, 'device.json')
  }
  
  // 获取API基础地址
  private getBaseUrl(): string {
    return CLOUD_CONFIG.isDev ? CLOUD_CONFIG.devUrl : CLOUD_CONFIG.baseUrl
  }
  
  // 获取或生成设备ID
  async getDeviceId(): Promise<string> {
    if (this.deviceId !== null) {
      return this.deviceId
    }
    
    // 尝试从文件读取
    try {
      if (fs.existsSync(this.deviceIdPath)) {
        const data = JSON.parse(fs.readFileSync(this.deviceIdPath, 'utf-8'))
        if (data.deviceId) {
          this.deviceId = data.deviceId
          return this.deviceId
        }
      }
    } catch (error) {
      console.log('[CloudService] 读取设备ID失败:', error)
    }
    
    // 生成新的设备ID
    this.deviceId = `device_${randomUUID()}`
    
    // 保存到文件
    try {
      fs.writeFileSync(this.deviceIdPath, JSON.stringify({
        deviceId: this.deviceId,
        createdAt: new Date().toISOString()
      }))
    } catch (error) {
      console.log('[CloudService] 保存设备ID失败:', error)
    }
    
    // 注册设备（获取初始额度）
    await this.registerDevice()
    
    return this.deviceId
  }
  
  // 注册设备
  private async registerDevice(): Promise<void> {
    try {
      const response = await axios.post(
        `${this.getBaseUrl()}/device/register`,
        { deviceId: this.deviceId },
        { timeout: CLOUD_CONFIG.timeout }
      )
      console.log('[CloudService] 设备注册成功:', response.data)
    } catch (error) {
      console.log('[CloudService] 设备注册失败:', error)
      // 注册失败不影响使用，后续请求会自动注册
    }
  }
  
  // 查询额度
  async getQuota(): Promise<CloudQuota | null> {
    try {
      const deviceId = await this.getDeviceId()
      const response = await axios.get(
        `${this.getBaseUrl()}/device/quota`,
        {
          params: { deviceId },
          timeout: CLOUD_CONFIG.timeout
        }
      )
      return response.data
    } catch (error) {
      console.log('[CloudService] 查询额度失败:', error)
      return null
    }
  }
  
  // 翻译
  async translate(text: string, targetLanguage: string): Promise<TranslationResult> {
    const deviceId = await this.getDeviceId()
    
    try {
      const response = await axios.post(
        `${this.getBaseUrl()}/translate`,
        {
          deviceId,
          text,
          targetLanguage
        },
        { timeout: CLOUD_CONFIG.timeout }
      )
      
      if (response.data.success) {
        return {
          success: true,
          translatedText: response.data.translatedText
        }
      } else {
        // 处理特殊错误
        if (response.data.error === 'quota_exceeded') {
          return {
            success: false,
            error: '翻译额度不足，请充值后继续使用'
          }
        }
        return {
          success: false,
          error: response.data.error || '翻译失败'
        }
      }
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 402) {
          return {
            success: false,
            error: '翻译额度不足，请充值后继续使用'
          }
        }
        if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
          return {
            success: false,
            error: '无法连接到云服务，请检查网络连接'
          }
        }
      }
      throw error
    }
  }
  
  // 聊天（用于查词等）
  async chat(prompt: string): Promise<ChatResult> {
    const deviceId = await this.getDeviceId()
    
    try {
      const response = await axios.post(
        `${this.getBaseUrl()}/chat`,
        {
          deviceId,
          prompt
        },
        { timeout: CLOUD_CONFIG.timeout }
      )
      
      if (response.data.success) {
        return {
          success: true,
          text: response.data.text
        }
      } else {
        return {
          success: false,
          error: response.data.error || '请求失败'
        }
      }
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 402) {
          return {
            success: false,
            error: '额度不足，请充值后继续使用'
          }
        }
      }
      throw error
    }
  }
  
  // 测试连接
  async testConnection(): Promise<boolean> {
    try {
      const response = await axios.get(
        `${this.getBaseUrl()}/health`,
        { timeout: 5000 }
      )
      return response.status === 200
    } catch (error) {
      return false
    }
  }
  
  // 创建支付订单
  async createPaymentOrder(amount: number): Promise<{ success: boolean; orderId?: string; qrcode?: string; error?: string }> {
    const deviceId = await this.getDeviceId()
    
    try {
      const response = await axios.post(
        `${this.getBaseUrl()}/pay/create`,
        {
          deviceId,
          amount
        },
        { timeout: CLOUD_CONFIG.timeout }
      )
      
      if (response.data.success) {
        return {
          success: true,
          orderId: response.data.orderId,
          qrcode: response.data.qrcode
        }
      } else {
        return {
          success: false,
          error: response.data.error || '创建订单失败'
        }
      }
    } catch (error) {
      console.log('[CloudService] 创建支付订单失败:', error)
      return {
        success: false,
        error: '创建订单失败，请稍后重试'
      }
    }
  }
  
  // 检查支付状态
  async checkPaymentStatus(orderId: string): Promise<'pending' | 'paid' | 'expired'> {
    try {
      const response = await axios.get(
        `${this.getBaseUrl()}/pay/status`,
        {
          params: { orderId },
          timeout: CLOUD_CONFIG.timeout
        }
      )
      return response.data.status || 'pending'
    } catch (error) {
      console.log('[CloudService] 检查支付状态失败:', error)
      return 'pending'
    }
  }
}

export const cloudService = new CloudService()
