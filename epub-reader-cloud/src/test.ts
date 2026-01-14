import axios from 'axios'

const BASE_URL = 'http://127.0.0.1:3001/api'
const TEST_DEVICE_ID = 'test_device_' + Date.now()

async function test() {
  console.log('='.repeat(50))
  console.log('开始测试云服务 API')
  console.log('='.repeat(50))
  console.log(`测试设备ID: ${TEST_DEVICE_ID}\n`)
  
  try {
    // 1. 健康检查
    console.log('1. 测试健康检查...')
    const health = await axios.get(`${BASE_URL}/health`)
    console.log('✓ 健康检查通过:', health.data)
    console.log()
    
    // 2. 注册设备
    console.log('2. 测试设备注册...')
    const register = await axios.post(`${BASE_URL}/device/register`, {
      deviceId: TEST_DEVICE_ID
    })
    console.log('✓ 设备注册成功:', register.data)
    console.log()
    
    // 3. 查询额度
    console.log('3. 测试查询额度...')
    const quota = await axios.get(`${BASE_URL}/device/quota`, {
      params: { deviceId: TEST_DEVICE_ID }
    })
    console.log('✓ 额度查询成功:', quota.data)
    console.log()
    
    // 4. 翻译测试
    console.log('4. 测试翻译功能...')
    const translate = await axios.post(`${BASE_URL}/translate`, {
      deviceId: TEST_DEVICE_ID,
      text: 'Hello, world! This is a test.',
      targetLanguage: 'zh-CN'
    })
    console.log('✓ 翻译成功:', translate.data)
    console.log()
    
    // 5. 再次查询额度（应该减少了）
    console.log('5. 再次查询额度（应该减少了）...')
    const quota2 = await axios.get(`${BASE_URL}/device/quota`, {
      params: { deviceId: TEST_DEVICE_ID }
    })
    console.log('✓ 额度查询成功:', quota2.data)
    console.log()
    
    // 6. 聊天测试
    console.log('6. 测试聊天功能（查词）...')
    const chat = await axios.post(`${BASE_URL}/chat`, {
      deviceId: TEST_DEVICE_ID,
      prompt: '请解释单词 "serendipity" 的含义'
    })
    console.log('✓ 聊天成功:', chat.data)
    console.log()
    
    // 7. 创建支付订单
    console.log('7. 测试创建支付订单...')
    const payment = await axios.post(`${BASE_URL}/pay/create`, {
      deviceId: TEST_DEVICE_ID,
      amount: 10
    })
    console.log('✓ 订单创建成功:', payment.data)
    console.log()
    
    // 8. 查询订单状态
    if (payment.data.orderId) {
      console.log('8. 测试查询订单状态...')
      const status = await axios.get(`${BASE_URL}/pay/status`, {
        params: { orderId: payment.data.orderId }
      })
      console.log('✓ 订单状态查询成功:', status.data)
      console.log()
    }
    
    // 9. 获取使用统计
    console.log('9. 测试获取使用统计...')
    const stats = await axios.get(`${BASE_URL}/device/stats`, {
      params: { deviceId: TEST_DEVICE_ID, days: 30 }
    })
    console.log('✓ 统计查询成功:', stats.data)
    console.log()
    
    console.log('='.repeat(50))
    console.log('所有测试通过！✓')
    console.log('='.repeat(50))
  } catch (error: any) {
    console.error('\n✗ 测试失败:')
    if (error.response) {
      console.error('状态码:', error.response.status)
      console.error('响应:', error.response.data)
    } else {
      console.error(error.message)
    }
    process.exit(1)
  }
}

test()
