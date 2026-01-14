# 百译阅读器云服务 (BaiyiReader Cloud Service)

百译阅读器的云端翻译服务，提供设备管理、翻译服务、额度管理和支付功能。

## 功能特性

- ✅ 设备注册与管理
- ✅ 翻译服务（基于 DeepSeek API）
- ✅ 聊天服务（用于查词等）
- ✅ 额度管理（字符计费）
- ✅ 支付集成（虎皮椒）
- ✅ 使用统计
- ✅ SQLite 数据库

## 技术栈

- Node.js + TypeScript
- Express.js
- Better-SQLite3
- DeepSeek API
- 虎皮椒支付

## 快速开始

### 1. 安装依赖

```bash
cd epub-reader-cloud
npm install
```

### 2. 配置环境变量

复制 `.env.example` 为 `.env` 并填写配置：

```bash
cp .env.example .env
```

编辑 `.env` 文件：

```env
# 服务器配置
PORT=3001
NODE_ENV=development

# DeepSeek API 配置（必填）
DEEPSEEK_API_KEY=your_deepseek_api_key_here
DEEPSEEK_BASE_URL=https://api.deepseek.com

# 虎皮椒支付配置（生产环境必填）
XUNHUPAY_APPID=your_xunhupay_appid_here
XUNHUPAY_APPSECRET=your_xunhupay_appsecret_here
XUNHUPAY_NOTIFY_URL=https://your-domain.com/api/pay/notify

# 数据库配置
DATABASE_PATH=./data/database.db

# 额度配置
INITIAL_QUOTA=10000
RECHARGE_PACKAGES=5:100000,10:250000,20:600000,50:1800000
```

### 3. 获取 DeepSeek API Key

1. 访问 https://platform.deepseek.com/
2. 注册并登录
3. 在 API Keys 页面创建新的 API Key
4. 充值一些余额（建议 50-100 元用于测试）
5. 将 API Key 填入 `.env` 文件

### 4. 启动开发服务器

```bash
npm run dev
```

服务将在 http://127.0.0.1:3001 启动

### 5. 测试 API

```bash
npm test
```

## API 文档

### 健康检查

```
GET /api/health
```

响应：
```json
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "env": "development"
}
```

### 设备注册

```
POST /api/device/register
Content-Type: application/json

{
  "deviceId": "device_xxx"
}
```

响应：
```json
{
  "success": true,
  "quota": 10000,
  "totalUsed": 0
}
```

### 查询额度

```
GET /api/device/quota?deviceId=device_xxx
```

响应：
```json
{
  "quota": 10000,
  "totalUsed": 0
}
```

### 翻译

```
POST /api/translate
Content-Type: application/json

{
  "deviceId": "device_xxx",
  "text": "Hello, world!",
  "targetLanguage": "zh-CN"
}
```

响应：
```json
{
  "success": true,
  "translatedText": "你好，世界！"
}
```

### 聊天（查词）

```
POST /api/chat
Content-Type: application/json

{
  "deviceId": "device_xxx",
  "prompt": "请解释单词 hello 的含义"
}
```

响应：
```json
{
  "success": true,
  "text": "Hello 是英语中常用的问候语..."
}
```

### 创建支付订单

```
POST /api/pay/create
Content-Type: application/json

{
  "deviceId": "device_xxx",
  "amount": 10
}
```

响应：
```json
{
  "success": true,
  "orderId": "ORDER_xxx",
  "qrcode": "https://..."
}
```

### 查询订单状态

```
GET /api/pay/status?orderId=ORDER_xxx
```

响应：
```json
{
  "status": "pending"
}
```

状态值：
- `pending`: 待支付
- `paid`: 已支付
- `expired`: 已过期

## 充值套餐

默认套餐配置：

| 金额 | 额度 | 说明 |
|------|------|------|
| 5元 | 10万字符 | 约可翻译 5 本小说 |
| 10元 | 25万字符 | 约可翻译 12 本小说（推荐）|
| 20元 | 60万字符 | 约可翻译 30 本小说 |
| 50元 | 180万字符 | 约可翻译 90 本小说 |

## 部署到生产环境

### 方案一：使用 PM2（推荐）

1. 安装 PM2：
```bash
npm install -g pm2
```

2. 构建项目：
```bash
npm run build
```

3. 启动服务：
```bash
pm2 start dist/index.js --name epub-cloud
```

4. 设置开机自启：
```bash
pm2 startup
pm2 save
```

5. 查看日志：
```bash
pm2 logs epub-cloud
```

### 方案二：使用 Docker

创建 `Dockerfile`：

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
EXPOSE 3001
CMD ["node", "dist/index.js"]
```

构建并运行：

```bash
docker build -t epub-cloud .
docker run -d -p 3001:3001 --env-file .env epub-cloud
```

### 配置 Nginx 反向代理

```nginx
server {
    listen 80;
    server_name your-domain.com;
    
    location /api {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### 配置 SSL 证书（Let's Encrypt）

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

## 虎皮椒支付配置

### 1. 注册虎皮椒

访问 https://admin.xunhupay.com/ 注册账号

### 2. 获取配置信息

- 登录后台
- 进入"应用管理"
- 创建新应用
- 获取 `appid` 和 `appsecret`

### 3. 配置回调地址

在虎皮椒后台配置：
```
https://your-domain.com/api/pay/notify
```

### 4. 测试支付

开发环境会返回模拟二维码，生产环境需要配置真实的虎皮椒参数。

## 成本估算

### 服务器成本
- 阿里云/腾讯云轻量服务器（2核2G）：约 60元/月
- 域名：约 50元/年

### API 成本（DeepSeek）
- 输入：0.001元/千tokens
- 输出：0.002元/千tokens
- 平均翻译 1000 字符约 0.01-0.02 元

### 支付手续费
- 虎皮椒：0.38%

## 监控与维护

### 查看日志

```bash
# PM2 日志
pm2 logs epub-cloud

# 系统日志
tail -f /var/log/nginx/access.log
```

### 数据库备份

```bash
# 备份数据库
cp data/database.db data/database.backup.db

# 定时备份（crontab）
0 2 * * * cp /path/to/data/database.db /path/to/backup/database-$(date +\%Y\%m\%d).db
```

### 性能监控

使用 PM2 监控：

```bash
pm2 monit
```

## 故障排查

### 服务无法启动

1. 检查端口是否被占用：
```bash
lsof -i :3001
```

2. 检查配置文件：
```bash
cat .env
```

3. 查看日志：
```bash
pm2 logs epub-cloud --lines 100
```

### DeepSeek API 调用失败

1. 检查 API Key 是否正确
2. 检查账户余额是否充足
3. 检查网络连接

### 支付回调未收到

1. 检查回调地址是否正确配置
2. 检查服务器防火墙设置
3. 查看虎皮椒后台的回调日志

## 开发说明

### 项目结构

```
epub-reader-cloud/
├── src/
│   ├── config.ts              # 配置管理
│   ├── database.ts            # 数据库初始化
│   ├── index.ts               # 主入口
│   ├── test.ts                # 测试脚本
│   ├── services/              # 业务逻辑
│   │   ├── deviceService.ts   # 设备管理
│   │   ├── translationService.ts  # 翻译服务
│   │   └── paymentService.ts  # 支付服务
│   └── routes/                # API 路由
│       ├── deviceRoutes.ts
│       ├── translationRoutes.ts
│       └── paymentRoutes.ts
├── data/                      # 数据目录（自动创建）
├── package.json
├── tsconfig.json
├── .env.example
└── README.md
```

### 添加新功能

1. 在 `services/` 目录添加新的服务类
2. 在 `routes/` 目录添加新的路由
3. 在 `index.ts` 中注册路由
4. 更新 API 文档

## 许可证

MIT
