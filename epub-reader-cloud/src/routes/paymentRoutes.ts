import { Router, Request, Response } from 'express'
import { paymentService } from '../services/paymentService'

const router = Router()

// 创建支付订单
router.post('/create', async (req: Request, res: Response) => {
  try {
    const { deviceId, amount } = req.body
    
    if (!deviceId || !amount) {
      return res.status(400).json({
        success: false,
        error: 'deviceId and amount are required'
      })
    }
    
    const result = await paymentService.createOrder(deviceId, amount)
    
    res.json(result)
  } catch (error) {
    console.error('[PaymentRoutes] 创建订单失败:', error)
    res.status(500).json({
      success: false,
      error: String(error)
    })
  }
})

// 查询支付状态
router.get('/status', async (req: Request, res: Response) => {
  try {
    const { orderId } = req.query
    
    if (!orderId || typeof orderId !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'orderId is required'
      })
    }
    
    const status = paymentService.getOrderStatus(orderId)
    
    res.json({ status })
  } catch (error) {
    console.error('[PaymentRoutes] 查询状态失败:', error)
    res.status(500).json({
      success: false,
      error: String(error)
    })
  }
})

// 支付回调（虎皮椒）
router.post('/notify', async (req: Request, res: Response) => {
  try {
    console.log('[PaymentRoutes] 收到支付回调:', req.body)
    
    const result = paymentService.handlePaymentNotify(req.body)
    
    if (result.success) {
      res.send('success')
    } else {
      res.send('fail')
    }
  } catch (error) {
    console.error('[PaymentRoutes] 处理回调失败:', error)
    res.send('fail')
  }
})

export default router
