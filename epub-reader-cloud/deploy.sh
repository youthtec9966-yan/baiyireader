#!/bin/bash

# AI EPUB Reader Cloud Service 部署脚本

echo "=================================="
echo "AI EPUB Reader Cloud 部署脚本"
echo "=================================="

# 检查 Node.js
if ! command -v node &> /dev/null; then
    echo "错误: 未安装 Node.js"
    echo "请先安装 Node.js: https://nodejs.org/"
    exit 1
fi

echo "Node.js 版本: $(node -v)"

# 检查 npm
if ! command -v npm &> /dev/null; then
    echo "错误: 未安装 npm"
    exit 1
fi

echo "npm 版本: $(npm -v)"

# 安装依赖
echo ""
echo "正在安装依赖..."
npm install

if [ $? -ne 0 ]; then
    echo "错误: 依赖安装失败"
    exit 1
fi

# 检查 .env 文件
if [ ! -f .env ]; then
    echo ""
    echo "警告: 未找到 .env 文件"
    echo "正在从 .env.example 创建..."
    cp .env.example .env
    echo ""
    echo "请编辑 .env 文件，填写必要的配置："
    echo "  - DEEPSEEK_API_KEY (必填)"
    echo "  - XUNHUPAY_APPID (生产环境必填)"
    echo "  - XUNHUPAY_APPSECRET (生产环境必填)"
    echo "  - XUNHUPAY_NOTIFY_URL (生产环境必填)"
    echo ""
    read -p "按回车键继续..."
fi

# 构建项目
echo ""
echo "正在构建项目..."
npm run build

if [ $? -ne 0 ]; then
    echo "错误: 构建失败"
    exit 1
fi

# 检查 PM2
if ! command -v pm2 &> /dev/null; then
    echo ""
    echo "未安装 PM2，正在安装..."
    npm install -g pm2
fi

# 停止旧服务
echo ""
echo "停止旧服务..."
pm2 stop epub-cloud 2>/dev/null || true
pm2 delete epub-cloud 2>/dev/null || true

# 启动服务
echo ""
echo "启动服务..."
pm2 start dist/index.js --name epub-cloud

# 保存 PM2 配置
pm2 save

# 设置开机自启
echo ""
echo "设置开机自启..."
pm2 startup

echo ""
echo "=================================="
echo "部署完成！"
echo "=================================="
echo ""
echo "服务状态:"
pm2 status

echo ""
echo "查看日志: pm2 logs epub-cloud"
echo "重启服务: pm2 restart epub-cloud"
echo "停止服务: pm2 stop epub-cloud"
echo ""
