import { Router, Request, Response } from 'express'
import { deviceService } from '../services/deviceService'

const router = Router()

// 注册设备
router.post('/register', async (req: Request, res: Response) => {
  try {
    const { deviceId } = req.body
    
    if (!deviceId) {
      return res.status(400).json({
        success: false,
        error: 'deviceId is required'
      })
    }
    
    const device = deviceService.registerDevice(deviceId)
    
    res.json({
      success: true,
      quota: device.quota,
      totalUsed: device.total_used
    })
  } catch (error) {
    console.error('[DeviceRoutes] 注册设备失败:', error)
    res.status(500).json({
      success: false,
      error: String(error)
    })
  }
})

// 查询额度
router.get('/quota', async (req: Request, res: Response) => {
  try {
    const { deviceId } = req.query
    
    if (!deviceId || typeof deviceId !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'deviceId is required'
      })
    }
    
    const quota = deviceService.getQuota(deviceId)
    
    if (!quota) {
      return res.status(404).json({
        success: false,
        error: 'Device not found'
      })
    }
    
    res.json(quota)
  } catch (error) {
    console.error('[DeviceRoutes] 查询额度失败:', error)
    res.status(500).json({
      success: false,
      error: String(error)
    })
  }
})

// 获取使用统计
router.get('/stats', async (req: Request, res: Response) => {
  try {
    const { deviceId, days } = req.query
    
    if (!deviceId || typeof deviceId !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'deviceId is required'
      })
    }
    
    const daysNum = days ? parseInt(days as string) : 30
    const stats = deviceService.getUsageStats(deviceId, daysNum)
    
    res.json({
      success: true,
      stats
    })
  } catch (error) {
    console.error('[DeviceRoutes] 获取统计失败:', error)
    res.status(500).json({
      success: false,
      error: String(error)
    })
  }
})

export default router
