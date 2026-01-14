import { getDatabase } from '../database'
import { config } from '../config'

export interface Device {
  device_id: string
  quota: number
  total_used: number
  created_at: string
  last_active_at: string
}

export class DeviceService {
  // 注册设备
  registerDevice(deviceId: string): Device {
    const db = getDatabase()
    
    // 检查设备是否已存在
    const existing = db.prepare('SELECT * FROM devices WHERE device_id = ?').get(deviceId) as Device | undefined
    
    if (existing) {
      // 更新最后活跃时间
      db.prepare('UPDATE devices SET last_active_at = datetime("now") WHERE device_id = ?').run(deviceId)
      return existing
    }
    
    // 创建新设备
    db.prepare(`
      INSERT INTO devices (device_id, quota, total_used)
      VALUES (?, ?, 0)
    `).run(deviceId, config.quota.initial)
    
    const device = db.prepare('SELECT * FROM devices WHERE device_id = ?').get(deviceId) as Device
    
    console.log(`[DeviceService] 新设备注册: ${deviceId}, 初始额度: ${config.quota.initial}`)
    
    return device
  }
  
  // 获取设备信息
  getDevice(deviceId: string): Device | null {
    const db = getDatabase()
    const device = db.prepare('SELECT * FROM devices WHERE device_id = ?').get(deviceId) as Device | undefined
    return device || null
  }
  
  // 获取设备额度
  getQuota(deviceId: string): { quota: number; totalUsed: number } | null {
    const device = this.getDevice(deviceId)
    if (!device) {
      return null
    }
    return {
      quota: device.quota,
      totalUsed: device.total_used
    }
  }
  
  // 扣减额度
  deductQuota(deviceId: string, characters: number, type: 'translate' | 'chat'): boolean {
    const db = getDatabase()
    
    // 开启事务
    const transaction = db.transaction(() => {
      // 检查额度
      const device = this.getDevice(deviceId)
      if (!device || device.quota < characters) {
        throw new Error('Insufficient quota')
      }
      
      // 扣减额度
      db.prepare(`
        UPDATE devices 
        SET quota = quota - ?, 
            total_used = total_used + ?,
            last_active_at = datetime('now')
        WHERE device_id = ?
      `).run(characters, characters, deviceId)
      
      // 记录使用日志
      db.prepare(`
        INSERT INTO usage_logs (device_id, type, characters)
        VALUES (?, ?, ?)
      `).run(deviceId, type, characters)
    })
    
    try {
      transaction()
      console.log(`[DeviceService] 扣减额度: ${deviceId}, ${characters} 字符, 类型: ${type}`)
      return true
    } catch (error) {
      console.error('[DeviceService] 扣减额度失败:', error)
      return false
    }
  }
  
  // 增加额度（充值）
  addQuota(deviceId: string, quota: number): boolean {
    const db = getDatabase()
    
    try {
      db.prepare(`
        UPDATE devices 
        SET quota = quota + ?
        WHERE device_id = ?
      `).run(quota, deviceId)
      
      console.log(`[DeviceService] 充值成功: ${deviceId}, +${quota} 字符`)
      return true
    } catch (error) {
      console.error('[DeviceService] 充值失败:', error)
      return false
    }
  }
  
  // 获取使用统计
  getUsageStats(deviceId: string, days: number = 30) {
    const db = getDatabase()
    
    const stats = db.prepare(`
      SELECT 
        type,
        COUNT(*) as count,
        SUM(characters) as total_characters
      FROM usage_logs
      WHERE device_id = ?
        AND created_at >= datetime('now', '-${days} days')
      GROUP BY type
    `).all(deviceId)
    
    return stats
  }
}

export const deviceService = new DeviceService()
