import { getDatabase } from '../database'
import { config } from '../config'
import crypto from 'crypto'
import axios from 'axios'

export interface Order {
  order_id: string
  device_id: string
  amount: number
  quota: number
  status: 'pending' | 'paid' | 'expired'
  trade_no?: string
  created_at: string
  paid_at?: string
}

export class PaymentService {
  // 创建支付订单
  async createOrder(deviceId: string, amount: number): Promise<{
    success: boolean
    orderId?: string
    qrcode?: string
    error?: string
  }> {
    try {
      // 查找对应的充值套餐
      const pkg = config.quota.packages.find(p => p.amount === amount)
      if (!pkg) {
        return {
          success: false,
          error: '无效的充值金额'
        }
      }
      
      // 生成订单ID
      const orderId = this.generateOrderId()
      
      // 保存订单到数据库
      const db = getDatabase()
      db.prepare(`
        INSERT INTO orders (order_id, device_id, amount, quota, status)
        VALUES (?, ?, ?, ?, 'pending')
      `).run(orderId, deviceId, amount, pkg.quota)
      
      // 调用虎皮椒创建支付
      const paymentResult = await this.createXunhupayOrder(orderId, amount)
      
      if (!paymentResult.success) {
        return {
          success: false,
          error: paymentResult.error
        }
      }
      
      console.log(`[PaymentService] 订单创建成功: ${orderId}, 金额: ${amount}元, 额度: ${pkg.quota}`)
      
      return {
        success: true,
        orderId,
        qrcode: paymentResult.qrcode
      }
    } catch (error) {
      console.error('[PaymentService] 创建订单失败:', error)
      return {
        success: false,
        error: String(error)
      }
    }
  }
  
  // 查询订单状态
  getOrderStatus(orderId: string): 'pending' | 'paid' | 'expired' {
    const db = getDatabase()
    const order = db.prepare('SELECT status FROM orders WHERE order_id = ?').get(orderId) as { status: string } | undefined
    
    if (!order) {
      return 'expired'
    }
    
    // 检查订单是否超时（30分钟）
    const orderData = db.prepare('SELECT created_at FROM orders WHERE order_id = ?').get(orderId) as { created_at: string }
    const createdAt = new Date(orderData.created_at).getTime()
    const now = Date.now()
    const thirtyMinutes = 30 * 60 * 1000
    
    if (order.status === 'pending' && now - createdAt > thirtyMinutes) {
      // 标记为过期
      db.prepare('UPDATE orders SET status = ? WHERE order_id = ?').run('expired', orderId)
      return 'expired'
    }
    
    return order.status as 'pending' | 'paid' | 'expired'
  }
  
  // 处理支付回调
  handlePaymentNotify(params: any): { success: boolean; message: string } {
    try {
      // 验证签名
      if (!this.verifyXunhupaySign(params)) {
        console.error('[PaymentService] 签名验证失败')
        return { success: false, message: 'Invalid signature' }
      }
      
      const orderId = params.trade_order_id
      const tradeNo = params.trade_no
      const status = params.status
      
      if (status !== 'OD') {
        // OD 表示支付成功
        return { success: false, message: 'Payment not completed' }
      }
      
      const db = getDatabase()
      
      // 检查订单是否已处理
      const order = db.prepare('SELECT * FROM orders WHERE order_id = ?').get(orderId) as Order | undefined
      
      if (!order) {
        return { success: false, message: 'Order not found' }
      }
      
      if (order.status === 'paid') {
        return { success: true, message: 'Already processed' }
      }
      
      // 开启事务处理支付
      const transaction = db.transaction(() => {
        // 更新订单状态
        db.prepare(`
          UPDATE orders 
          SET status = 'paid', 
              trade_no = ?,
              paid_at = datetime('now')
          WHERE order_id = ?
        `).run(tradeNo, orderId)
        
        // 增加设备额度
        db.prepare(`
          UPDATE devices 
          SET quota = quota + ?
          WHERE device_id = ?
        `).run(order.quota, order.device_id)
      })
      
      transaction()
      
      console.log(`[PaymentService] 支付成功: 订单 ${orderId}, 设备 ${order.device_id}, +${order.quota} 字符`)
      
      return { success: true, message: 'Success' }
    } catch (error) {
      console.error('[PaymentService] 处理支付回调失败:', error)
      return { success: false, message: String(error) }
    }
  }
  
  // 生成订单ID
  private generateOrderId(): string {
    const timestamp = Date.now()
    const random = Math.random().toString(36).substring(2, 8)
    return `ORDER_${timestamp}_${random}`
  }
  
  // 调用虎皮椒创建支付订单
  private async createXunhupayOrder(orderId: string, amount: number): Promise<{
    success: boolean
    qrcode?: string
    error?: string
  }> {
    // 如果是开发环境，返回模拟二维码
    if (config.nodeEnv === 'development' || !config.xunhupay.appid) {
      console.log('[PaymentService] 开发模式，返回模拟支付二维码')
      return {
        success: true,
        qrcode: `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=DEV_PAYMENT_${orderId}`
      }
    }
    
    try {
      // 虎皮椒支付参数
      const params: any = {
        version: '1.1',
        appid: config.xunhupay.appid,
        trade_order_id: orderId,
        total_fee: amount.toFixed(2),
        title: 'AI翻译阅读器充值',
        time: Math.floor(Date.now() / 1000).toString(),
        notify_url: config.xunhupay.notifyUrl,
        return_url: config.xunhupay.notifyUrl,
        callback_url: config.xunhupay.notifyUrl,
        type: 'wechat', // 微信支付
        nonce_str: this.generateNonceStr()
      }
      
      // 生成签名
      params.hash = this.generateXunhupaySign(params)
      
      // 调用虎皮椒API
      const response = await axios.post('https://api.xunhupay.com/payment/do.html', params, {
        timeout: 30000
      })
      
      if (response.data.errcode === 0) {
        return {
          success: true,
          qrcode: response.data.url
        }
      } else {
        return {
          success: false,
          error: response.data.errmsg || '创建支付失败'
        }
      }
    } catch (error) {
      console.error('[PaymentService] 调用虎皮椒API失败:', error)
      return {
        success: false,
        error: String(error)
      }
    }
  }
  
  // 生成虎皮椒签名
  private generateXunhupaySign(params: any): string {
    // 按key排序
    const keys = Object.keys(params).sort()
    const signStr = keys
      .filter(key => key !== 'hash' && params[key])
      .map(key => `${key}=${params[key]}`)
      .join('&') + config.xunhupay.appsecret
    
    return crypto.createHash('md5').update(signStr).digest('hex')
  }
  
  // 验证虎皮椒签名
  private verifyXunhupaySign(params: any): boolean {
    const receivedHash = params.hash
    delete params.hash
    
    const calculatedHash = this.generateXunhupaySign(params)
    
    return receivedHash === calculatedHash
  }
  
  // 生成随机字符串
  private generateNonceStr(): string {
    return crypto.randomBytes(16).toString('hex')
  }
}

export const paymentService = new PaymentService()
