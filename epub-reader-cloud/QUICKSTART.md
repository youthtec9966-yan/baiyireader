# 快速启动指南

## 本地开发测试（5分钟）

### 1. 安装依赖

```bash
cd epub-reader-cloud
npm install
```

### 2. 配置 DeepSeek API Key

1. 访问 https://platform.deepseek.com/
2. 注册并登录
3. 创建 API Key
4. 充值 50-100 元（测试用）

### 3. 创建配置文件

```bash
cp .env.example .env
```

编辑 `.env`，只需填写 DeepSeek API Key：

```env
DEEPSEEK_API_KEY=sk-xxxxxxxxxxxxxxxx
```

其他配置保持默认即可。

### 4. 启动服务

```bash
npm run dev
```

看到以下输出表示启动成功：

```
==================================================
AI EPUB Reader Cloud Service
==================================================
环境: development
端口: 3001
数据库: ./data/database.db
DeepSeek API: 已配置
虎皮椒支付: 未配置（开发模式）
初始额度: 10000 字符
充值套餐: 5元=100000字符, 10元=250000字符, ...
==================================================
服务已启动: http://127.0.0.1:3001
==================================================
```

### 5. 测试 API

打开新终端，运行测试：

```bash
npm test
```

如果所有测试通过，说明服务运行正常！

### 6. 更新客户端配置

编辑 `electron/services/cloudService.ts`：

```typescript
const CLOUD_CONFIG = {
  baseUrl: 'https://your-server.com/api',
  devUrl: 'http://127.0.0.1:3001/api',
  isDev: true,  // 开发模式使用本地服务
  timeout: 60000,
}
```

现在客户端就可以连接到本地云服务了！

## 部署到生产环境

### 准备工作

1. **购买云服务器**
   - 推荐：阿里云/腾讯云轻量服务器
   - 配置：2核2G，60元/月
   - 系统：Ubuntu 20.04 或 CentOS 7

2. **购买域名**
   - 任意域名注册商
   - 约 50元/年

3. **配置虎皮椒支付**
   - 注册：https://admin.xunhupay.com/
   - 获取 appid 和 appsecret

### 部署步骤

#### 1. 连接服务器

```bash
ssh root@your-server-ip
```

#### 2. 安装 Node.js

```bash
# 使用 nvm 安装（推荐）
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
source ~/.bashrc
nvm install 18
nvm use 18
```

#### 3. 上传代码

方式一：使用 Git（推荐）

```bash
cd /var/www
git clone your-repo-url epub-reader-cloud
cd epub-reader-cloud
```

方式二：使用 SCP

```bash
# 在本地执行
scp -r epub-reader-cloud root@your-server-ip:/var/www/
```

#### 4. 配置环境变量

```bash
cd /var/www/epub-reader-cloud
cp .env.example .env
nano .env
```

填写生产环境配置：

```env
PORT=3001
NODE_ENV=production

DEEPSEEK_API_KEY=sk-xxxxxxxxxxxxxxxx
DEEPSEEK_BASE_URL=https://api.deepseek.com

XUNHUPAY_APPID=your_appid
XUNHUPAY_APPSECRET=your_appsecret
XUNHUPAY_NOTIFY_URL=https://your-domain.com/api/pay/notify

DATABASE_PATH=./data/database.db
INITIAL_QUOTA=10000
RECHARGE_PACKAGES=5:100000,10:250000,20:600000,50:1800000
```

#### 5. 运行部署脚本

```bash
chmod +x deploy.sh
./deploy.sh
```

#### 6. 配置 Nginx

安装 Nginx：

```bash
sudo apt update
sudo apt install nginx
```

创建配置文件：

```bash
sudo nano /etc/nginx/sites-available/epub-cloud
```

填入以下内容：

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
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_cache_bypass $http_upgrade;
    }
}
```

启用配置：

```bash
sudo ln -s /etc/nginx/sites-available/epub-cloud /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

#### 7. 配置 SSL 证书

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

#### 8. 配置防火墙

```bash
sudo ufw allow 80
sudo ufw allow 443
sudo ufw allow 22
sudo ufw enable
```

#### 9. 测试服务

```bash
curl http://your-domain.com/api/health
```

应该返回：

```json
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "env": "production"
}
```

#### 10. 更新客户端配置

编辑 `electron/services/cloudService.ts`：

```typescript
const CLOUD_CONFIG = {
  baseUrl: 'https://your-domain.com/api',
  devUrl: 'http://127.0.0.1:3001/api',
  isDev: false,  // 生产模式
  timeout: 60000,
}
```

重新打包客户端：

```bash
npm run build
```

## 常用命令

### 服务管理

```bash
# 查看状态
pm2 status

# 查看日志
pm2 logs epub-cloud

# 重启服务
pm2 restart epub-cloud

# 停止服务
pm2 stop epub-cloud

# 删除服务
pm2 delete epub-cloud
```

### 数据库管理

```bash
# 查看数据库
sqlite3 data/database.db

# 查询设备数量
sqlite3 data/database.db "SELECT COUNT(*) FROM devices;"

# 查询总使用量
sqlite3 data/database.db "SELECT SUM(total_used) FROM devices;"

# 备份数据库
cp data/database.db data/backup-$(date +%Y%m%d).db
```

### 日志查看

```bash
# PM2 日志
pm2 logs epub-cloud --lines 100

# Nginx 访问日志
tail -f /var/log/nginx/access.log

# Nginx 错误日志
tail -f /var/log/nginx/error.log
```

## 故障排查

### 问题1：服务无法启动

```bash
# 检查端口占用
lsof -i :3001

# 查看详细日志
pm2 logs epub-cloud --lines 200

# 检查配置
cat .env
```

### 问题2：API 调用失败

```bash
# 测试健康检查
curl http://127.0.0.1:3001/api/health

# 测试翻译
curl -X POST http://127.0.0.1:3001/api/translate \
  -H "Content-Type: application/json" \
  -d '{"deviceId":"test","text":"Hello","targetLanguage":"zh-CN"}'
```

### 问题3：支付回调未收到

1. 检查虎皮椒后台配置的回调地址
2. 检查服务器防火墙
3. 查看 Nginx 日志
4. 查看 PM2 日志

## 监控与维护

### 设置定时备份

```bash
# 编辑 crontab
crontab -e

# 添加每天凌晨2点备份
0 2 * * * cp /var/www/epub-reader-cloud/data/database.db /var/www/epub-reader-cloud/data/backup-$(date +\%Y\%m\%d).db
```

### 监控磁盘空间

```bash
# 查看磁盘使用
df -h

# 查看数据库大小
du -h data/database.db
```

### 性能监控

```bash
# PM2 监控
pm2 monit

# 系统资源
htop
```

## 成本预估

### 月度成本（100个活跃用户）

- 服务器：60元
- DeepSeek API：100-200元
- 域名：4元（50元/年）
- 总计：164-264元

### 收入预估（30%充值率，人均10元）

- 收入：300元
- 成本：200元
- 手续费：1元（0.38%）
- 净利润：约100元

## 下一步

1. ✅ 本地测试通过
2. ✅ 部署到生产环境
3. ⬜ 配置监控告警
4. ⬜ 优化性能
5. ⬜ 添加更多功能

## 需要帮助？

- 查看完整文档：README.md
- 查看 API 文档：README.md#api-文档
- 提交问题：GitHub Issues
