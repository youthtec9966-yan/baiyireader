# 百译阅读器 (BaiyiReader)

> AI 驱动的 EPUB 翻译阅读器 - 让外语阅读更简单

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey.svg)](https://github.com)

## ✨ 特性

- 📚 **EPUB 阅读** - 支持标准 EPUB 格式电子书
- 🌐 **AI 翻译** - 句子级别的精准翻译
- 🔄 **双栏对照** - 原文译文并排显示
- 🎯 **点击导航** - 点击句子快速定位
- 📝 **生词本** - 保存生词和例句
- 🔊 **朗读功能** - 支持原文朗读
- 💾 **翻译缓存** - 自动缓存翻译结果
- 🎨 **界面美观** - 现代化的用户界面

## 🚀 支持的 AI 引擎

- **DeepSeek** - 高性价比的国产大模型
- **Qwen** - 阿里云通义千问
- **OpenAI** - 支持自定义 API 地址
- **Ollama** - 本地运行的开源模型

## 📥 下载安装

### Windows

下载 `百译阅读器 Setup 1.0.0.exe` 并安装

### macOS

下载 `百译阅读器-1.0.0.dmg` 并安装

### Linux

下载 `百译阅读器-1.0.0.AppImage` 并运行

## 🔧 使用方法

### 1. 配置 AI 接口

#### 方式一：使用 DeepSeek（推荐）

1. 访问 [DeepSeek 官网](https://platform.deepseek.com/)
2. 注册并登录
3. 创建 API Key
4. 充值 10-50 元
5. 在软件设置中填入 API Key

**费用**：约 0.01-0.02 元/千字，10 元可翻译约 50 万字符（25 本小说）

#### 方式二：使用 Ollama（本地免费）

1. 安装 [Ollama](https://ollama.ai/)
2. 下载模型：`ollama pull qwen2.5:7b`
3. 在软件设置中选择 Ollama 引擎
4. 选择已下载的模型

**优点**：完全免费，数据不出本地

### 2. 导入书籍

1. 点击"导入书籍"按钮
2. 选择 EPUB 文件
3. 等待导入完成

### 3. 开始阅读

1. 点击书籍封面打开
2. 点击"翻译"按钮开始翻译
3. 原文和译文并排显示
4. 点击句子可以快速定位

### 4. 其他功能

- **查词**：选中单词右键查询
- **朗读**：双击句子朗读
- **生词本**：保存生词和例句
- **重新翻译**：右键单句重新翻译

## 💖 支持开发

如果这个软件对你有帮助，欢迎打赏支持开发：

- 微信支付：见软件设置页面
- 支付宝：见软件设置页面

## 📞 联系方式

- **QQ**：1048944652
- **问题反馈**：通过 QQ 联系

## 🛠️ 技术栈

- **前端**：React + TypeScript + Tailwind CSS
- **桌面框架**：Electron
- **EPUB 解析**：epub2
- **数据存储**：SQLite
- **AI 接口**：DeepSeek / Qwen / OpenAI / Ollama

## 📄 开源协议

本项目采用 [MIT 协议](LICENSE) 开源。

## 🙏 致谢

感谢所有使用和支持百译阅读器的用户！

---

**百译阅读器** - 让外语阅读更简单 🎉
