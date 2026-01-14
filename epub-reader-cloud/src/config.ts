import dotenv from 'dotenv'
import path from 'path'

dotenv.config()

export const config = {
  // 服务器配置
  port: parseInt(process.env.PORT || '3001'),
  nodeEnv: process.env.NODE_ENV || 'development',
  
  // DeepSeek API 配置
  deepseek: {
    apiKey: process.env.DEEPSEEK_API_KEY || '',
    baseUrl: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
    model: 'deepseek-chat'
  },
  
  // 虎皮椒支付配置
  xunhupay: {
    appid: process.env.XUNHUPAY_APPID || '',
    appsecret: process.env.XUNHUPAY_APPSECRET || '',
    notifyUrl: process.env.XUNHUPAY_NOTIFY_URL || ''
  },
  
  // 数据库配置
  database: {
    path: process.env.DATABASE_PATH || path.join(__dirname, '../data/database.db')
  },
  
  // 额度配置
  quota: {
    initial: parseInt(process.env.INITIAL_QUOTA || '10000'),
    // 解析充值套餐配置
    packages: parseRechargePackages(process.env.RECHARGE_PACKAGES || '5:100000,10:250000,20:600000,50:1800000')
  }
}

function parseRechargePackages(packagesStr: string) {
  return packagesStr.split(',').map(pkg => {
    const [amount, quota] = pkg.split(':').map(Number)
    return { amount, quota }
  })
}

// 验证配置
export function validateConfig() {
  const errors: string[] = []
  
  if (!config.deepseek.apiKey) {
    errors.push('DEEPSEEK_API_KEY is required')
  }
  
  if (config.nodeEnv === 'production') {
    if (!config.xunhupay.appid) {
      errors.push('XUNHUPAY_APPID is required in production')
    }
    if (!config.xunhupay.appsecret) {
      errors.push('XUNHUPAY_APPSECRET is required in production')
    }
    if (!config.xunhupay.notifyUrl) {
      errors.push('XUNHUPAY_NOTIFY_URL is required in production')
    }
  }
  
  return errors
}
