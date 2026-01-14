import { Router, Request, Response } from 'express'
import { translationService } from '../services/translationService'
import { deviceService } from '../services/deviceService'

const router = Router()

// 翻译
router.post('/translate', async (req: Request, res: Response) => {
  try {
    const { deviceId, text, targetLanguage } = req.body
    
    if (!deviceId || !text || !targetLanguage) {
      return res.status(400).json({
        success: false,
        error: 'deviceId, text, and targetLanguage are required'
      })
    }
    
    // 检查设备是否存在
    const device = deviceService.getDevice(deviceId)
    if (!device) {
      // 自动注册设备
      deviceService.registerDevice(deviceId)
    }
    
    // 预估字符数
    const characters = text.length
    
    // 检查额度
    const quota = deviceService.getQuota(deviceId)
    if (!quota || quota.quota < characters) {
      return res.status(402).json({
        success: false,
        error: 'quota_exceeded'
      })
    }
    
    // 执行翻译
    const result = await translationService.translate(text, targetLanguage)
    
    if (!result.success) {
      return res.json(result)
    }
    
    // 扣减额度
    const deducted = deviceService.deductQuota(deviceId, characters, 'translate')
    
    if (!deducted) {
      return res.status(402).json({
        success: false,
        error: 'quota_exceeded'
      })
    }
    
    res.json({
      success: true,
      translatedText: result.translatedText
    })
  } catch (error) {
    console.error('[TranslationRoutes] 翻译失败:', error)
    res.status(500).json({
      success: false,
      error: String(error)
    })
  }
})

// 聊天（查词等）
router.post('/chat', async (req: Request, res: Response) => {
  try {
    const { deviceId, prompt } = req.body
    
    if (!deviceId || !prompt) {
      return res.status(400).json({
        success: false,
        error: 'deviceId and prompt are required'
      })
    }
    
    // 检查设备是否存在
    const device = deviceService.getDevice(deviceId)
    if (!device) {
      deviceService.registerDevice(deviceId)
    }
    
    // 预估字符数
    const characters = prompt.length
    
    // 检查额度
    const quota = deviceService.getQuota(deviceId)
    if (!quota || quota.quota < characters) {
      return res.status(402).json({
        success: false,
        error: 'quota_exceeded'
      })
    }
    
    // 执行聊天
    const result = await translationService.chat(prompt)
    
    if (!result.success) {
      return res.json(result)
    }
    
    // 扣减额度
    const deducted = deviceService.deductQuota(deviceId, characters, 'chat')
    
    if (!deducted) {
      return res.status(402).json({
        success: false,
        error: 'quota_exceeded'
      })
    }
    
    res.json({
      success: true,
      text: result.text
    })
  } catch (error) {
    console.error('[TranslationRoutes] 聊天失败:', error)
    res.status(500).json({
      success: false,
      error: String(error)
    })
  }
})

export default router
