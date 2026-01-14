# 🚀 从这里开始

欢迎使用 AI EPUB Reader 云服务！

## 📋 第一步：安装依赖

```bash
cd epub-reader-cloud
npm install
```

## 🔑 第二步：配置 API Key

### 获取 DeepSeek API Key

1. 访问 https://platform.deepseek.com/
2. 注册并登录
3. 点击"API Keys"
4. 创建新的 API Key
5. 充值 50-100 元（用于测试）

### 配置环境变量

```bash
cp .env.example .env
```

编辑 `.env` 文件，填写你的 API Key：

```env
DEEPSEEK_API_KEY=sk-xxxxxxxxxxxxxxxx
```

其他配置保持默认即可。

## ▶️ 第三步：启动服务

```bash
npm run dev
```

看到以下输出表示成功：

```
==================================================
AI EPUB Reader Cloud Service
==================================================
服务已启动: http://127.0.0.1:3001
==================================================
```

## ✅ 第四步：测试服务

打开新终端，运行：

```bash
npm test
```

如果所有测试通过，说明服务运行正常！✨

## 🎯 第五步：连接客户端

客户端已经配置好了，直接启动即可：

```bash
cd ..  # 回到项目根目录
npm run dev  # 启动客户端
```

在客户端的设置页面，你会看到：
- ✅ 云服务已连接
- ✅ 剩余额度：10000 字符
- ✅ 可以开始翻译了！

## 📚 更多文档

- **快速启动**: [QUICKSTART.md](QUICKSTART.md)
- **完整文档**: [README.md](README.md)
- **项目总结**: [PROJECT_SUMMARY.md](PROJECT_SUMMARY.md)

## 🆘 遇到问题？

### 问题1：npm install 失败

```bash
# 清理缓存重试
npm cache clean --force
npm install
```

### 问题2：服务启动失败

检查端口是否被占用：

```bash
# Windows
netstat -ano | findstr :3001

# Linux/Mac
lsof -i :3001
```

### 问题3：测试失败

1. 确认服务已启动
2. 检查 DeepSeek API Key 是否正确
3. 检查网络连接

## 🎉 下一步

1. ✅ 本地测试通过
2. ⬜ 部署到生产环境（参考 QUICKSTART.md）
3. ⬜ 配置虎皮椒支付
4. ⬜ 开始使用！

---

**提示**: 开发模式下，支付功能会返回模拟二维码，不会真实扣费。
