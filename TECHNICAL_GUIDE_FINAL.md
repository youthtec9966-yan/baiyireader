# 第五部分：EPUB 解析与处理

## 5.1 EPUB 格式简介
EPUB 本质是 ZIP 压缩包，包含 XML 配置、HTML 章节内容、图片等。

## 5.2 使用 epub.js 解析
\\\	ypescript
// 获取目录
const toc = epub.toc.map(item => ({
  id: item.id,
  title: item.title,
  href: item.href
}))

// 获取章节内容
epub.getChapter(href, (err, text) => {
  // text 是 HTML 格式的章节内容
})
\\\

## 5.3 HTML 转段落和句子
- 用正则提取 \<p>\ 和 \<h1-6>\ 标签
- 去除 HTML 标签，保留纯文本
- 按句号、问号、感叹号分割成句子

---

# 第六部分：翻译引擎实现

## 6.1 适配器模式设计
不同的翻译服务有不同的 API，用适配器模式统一接口：

\\\	ypescript
// 基础接口
interface TranslationEngine {
  chat(prompt: string): Promise<{ success: boolean; text?: string }>
}

// DeepSeek 实现
class DeepSeekEngine implements TranslationEngine {
  async chat(prompt: string) {
    const response = await axios.post('https://api.deepseek.com/v1/chat/completions', {
      model: 'deepseek-chat',
      messages: [{ role: 'user', content: prompt }]
    })
    return { success: true, text: response.data.choices[0].message.content }
  }
}

// OpenAI 实现
class OpenAIEngine implements TranslationEngine {
  async chat(prompt: string) {
    // 类似的实现，只是 API 端点不同
  }
}

// Ollama 本地实现
class OllamaEngine implements TranslationEngine {
  async chat(prompt: string) {
    const response = await axios.post('http://127.0.0.1:11434/api/generate', {
      model: 'llama2',
      prompt: prompt
    })
    return { success: true, text: response.data.response }
  }
}
\\\

## 6.2 翻译缓存机制
避免重复调用 API：

\\\	ypescript
// 缓存翻译结果
const cache = {
  'bookId:chapterId:sentenceId': '翻译结果'
}

// 翻译前先查缓存
const cached = cache[key]
if (cached) return cached

// 没有缓存才调用 API
const result = await engine.chat(prompt)
cache[key] = result
\\\

---

# 第七部分：AI 功能实现

## 7.1 AI 导读功能
\\\	ypescript
// 生成导读
async function generateGuide(content: string) {
  const prompt = \
    请为以下章节内容生成导读，包括：
    1. 内容概要
    2. 核心观点
    3. 关键信息
    
    内容：\
  \
  
  const result = await engine.chat(prompt)
  return result.text
}
\\\

## 7.2 速读模式（分块摘要）
\\\	ypescript
// 分块处理长章节
const chunks = splitIntoChunks(content, 2000)  // 每 2000 字一块

for (const chunk of chunks) {
  const summary = await generateSummary(chunk)
  // 边生成边显示
  sendToRenderer('speed:progress', { summary })
}
\\\

---

# 第八部分：数据持久化

## 8.1 本地 JSON 数据库
\\\	ypescript
// 简单的 JSON 数据库
class Database {
  private data: any = {}
  private filePath: string

  load() {
    if (fs.existsSync(this.filePath)) {
      this.data = JSON.parse(fs.readFileSync(this.filePath, 'utf-8'))
    }
  }

  save() {
    fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2))
  }

  get(key: string) {
    return this.data[key]
  }

  set(key: string, value: any) {
    this.data[key] = value
    this.save()
  }
}
\\\

## 8.2 存储内容
- **books** - 书籍列表
- **translations** - 翻译缓存
- **bookmarks** - 书签
- **settings** - 用户设置
- **guides** - AI 导读缓存

---

# 第九部分：用户体验优化

## 9.1 双栏同步滚动
\\\	ypescript
// 计算滚动百分比
const percentage = leftScroll / (leftHeight - viewportHeight)

// 应用到右侧
rightScroll = percentage * (rightHeight - viewportHeight)
\\\

## 9.2 句子点击与高亮
- 点击句子时高亮显示
- 对面栏自动滚动到对应位置
- 保存阅读位置

## 9.3 朗读功能
\\\	ypescript
// 使用 Web Speech API
const utterance = new SpeechSynthesisUtterance(text)
utterance.lang = 'en-US'
window.speechSynthesis.speak(utterance)
\\\

---

# 第十部分：打包与发布

## 10.1 electron-builder 配置
\\\javascript
// electron-builder.yml
appId: com.baiyireader.app
productName: 百译阅读器
directories:
  buildResources: public
files:
  - dist
  - dist-electron
win:
  target:
    - portable  # 便携版 exe
    - nsis      # 安装程序
\\\

## 10.2 打包命令
\\\ash
npm run build  # 编译 TypeScript 和 Vite
electron-builder  # 打包应用
\\\

---

# 总结

这个项目的核心流程：

1. **用户导入 EPUB**  fileManager 复制文件、解析元数据
2. **打开书籍**  epubService 解析章节、分割句子
3. **逐句翻译**  translationService 调用 AI 引擎、缓存结果
4. **显示界面**  React 组件渲染、双栏同步
5. **保存进度**  数据库存储阅读位置、翻译缓存

关键技术点：
- **Electron** - 跨平台桌面应用
- **React + TypeScript** - 前端框架
- **IPC 通信** - 主进程和渲染进程交互
- **适配器模式** - 多个翻译引擎统一接口
- **缓存机制** - 提高性能
- **Zustand** - 全局状态管理

