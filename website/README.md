# 百译阅读器官网

这是百译阅读器的官方网站，纯静态页面，可直接部署到任何静态托管服务。

## 文件说明

- `index.html` - 主页
- `404.html` - 404 错误页面
- `favicon.ico` - 网站图标（需要添加）
- `screenshot.png` - 软件截图（需要添加）

## 部署前准备

1. **添加软件截图**：将软件截图保存为 `screenshot.png` 放在此目录
2. **添加网站图标**：将 `build/icon.ico` 复制为 `favicon.ico` 放在此目录
3. **修改下载链接**：编辑 `index.html`，将下载链接改为实际的下载地址
4. **修改联系方式**：编辑 `index.html`，将 QQ 号改为实际的联系方式

## 腾讯云部署

### 方式一：对象存储 COS + CDN（推荐）

1. 登录腾讯云控制台，创建 COS 存储桶
2. 开启静态网站托管功能
3. 上传所有文件到存储桶
4. 配置 CDN 加速（可选）
5. 绑定自定义域名（可选）

### 方式二：云服务器

1. 将文件上传到服务器
2. 使用 Nginx 配置静态文件服务：

```nginx
server {
    listen 80;
    server_name your-domain.com;
    root /var/www/baiyireader;
    index index.html;
    
    location / {
        try_files $uri $uri/ /404.html;
    }
}
```

## 自定义修改

### 修改颜色主题

编辑 `index.html` 中的 CSS 变量：

```css
:root {
  --primary: #3b82f6;      /* 主色调 */
  --primary-dark: #2563eb; /* 主色调深色 */
  --secondary: #10b981;    /* 辅助色 */
}
```

### 修改渐变背景

搜索 `linear-gradient(135deg, #667eea 0%, #764ba2 100%)` 替换为你喜欢的渐变色。
