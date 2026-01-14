import express from 'express'
import cors from 'cors'
import { config, validateConfig } from './config'
import { initDatabase, closeDatabase } from './database'
import deviceRoutes from './routes/deviceRoutes'
import translationRoutes from './routes/translationRoutes'
import paymentRoutes from './routes/paymentRoutes'

// 验证配置
const configErrors = validateConfig()
if (configErrors.length > 0) {
  console.error('配置错误:')
  configErrors.forEach(error => console.error(`  - ${error}`))
  if (config.nodeEnv === 'production') {
    process.exit(1)
  } else {
    console.warn('开发模式，继续运行...')
  }
}

// 初始化数据库
initDatabase()

// 创建 Express 应用
const app = express()

// 中间件
app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// 请求日志
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`)
  next()
})

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok',
    timestamp: new Date().toISOString(),
    env: config.nodeEnv
  })
})

// 路由
app.use('/api/device', deviceRoutes)
app.use('/api', translationRoutes)
app.use('/api/pay', paymentRoutes)

// 404 处理
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Not found'
  })
})

// 错误处理
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('[Error]', err)
  res.status(500).json({
    success: false,
    error: err.message || 'Internal server error'
  })
})

// 启动服务器
const server = app.listen(config.port, () => {
  console.log('='.repeat(50))
  console.log('百译阅读器云服务 (BaiyiReader Cloud Service)')
  console.log('='.repeat(50))
  console.log(`环境: ${config.nodeEnv}`)
  console.log(`端口: ${config.port}`)
  console.log(`数据库: ${config.database.path}`)
  console.log(`DeepSeek API: ${config.deepseek.apiKey ? '已配置' : '未配置'}`)
  console.log(`虎皮椒支付: ${config.xunhupay.appid ? '已配置' : '未配置（开发模式）'}`)
  console.log(`初始额度: ${config.quota.initial} 字符`)
  console.log(`充值套餐: ${config.quota.packages.map(p => `${p.amount}元=${p.quota}字符`).join(', ')}`)
  console.log('='.repeat(50))
  console.log(`服务已启动: http://127.0.0.1:${config.port}`)
  console.log('='.repeat(50))
})

// 优雅关闭
process.on('SIGTERM', () => {
  console.log('收到 SIGTERM 信号，正在关闭服务...')
  server.close(() => {
    console.log('HTTP 服务已关闭')
    closeDatabase()
    console.log('数据库已关闭')
    process.exit(0)
  })
})

process.on('SIGINT', () => {
  console.log('\n收到 SIGINT 信号，正在关闭服务...')
  server.close(() => {
    console.log('HTTP 服务已关闭')
    closeDatabase()
    console.log('数据库已关闭')
    process.exit(0)
  })
})
