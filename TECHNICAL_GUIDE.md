# 百译阅读器技术实现完全指南

> 从零开始，手把手教你构建一个 AI 驱动的双语电子书阅读器

本文档将详细讲解百译阅读器的完整技术实现。即使你是编程新手，只要认真阅读本文档，就能完整复刻这个项目。

---

## 目录

- [第一部分：基础知识与环境准备](#第一部分基础知识与环境准备)
- [第二部分：Electron 核心概念](#第二部分electron-核心概念)
- [第三部分：项目架构设计](#第三部分项目架构设计)
- [第四部分：前端 UI 实现](#第四部分前端-ui-实现)
- [第五部分：EPUB 解析与处理](#第五部分epub-解析与处理)
- [第六部分：翻译引擎实现](#第六部分翻译引擎实现)
- [第七部分：AI 功能实现](#第七部分ai-功能实现)
- [第八部分：数据持久化](#第八部分数据持久化)
- [第九部分：用户体验优化](#第九部分用户体验优化)
- [第十部分：打包与发布](#第十部分打包与发布)

---

# 第一部分：基础知识与环境准备

## 1.1 什么是 Electron？为什么选择它？

### Electron 简介

Electron 是一个使用 Web 技术（HTML、CSS、JavaScript）构建跨平台桌面应用的框架。它由 GitHub 开发，被 VS Code、Slack、Discord 等知名应用采用。

**通俗理解**：Electron 就像是把一个 Chrome 浏览器和一个 Node.js 运行时打包在一起。你的应用界面用网页技术开发，但它可以像普通桌面软件一样运行，还能访问文件系统、调用系统 API。

### 为什么选择 Electron？

1. **跨平台**：一套代码，可以打包成 Windows、macOS、Linux 应用
2. **Web 技术栈**：前端开发者可以快速上手
3. **生态丰富**：npm 上有海量的包可以使用
4. **功能强大**：可以访问本地文件、调用系统 API

### Electron 的缺点

1. **体积大**：打包后的应用至少 100MB+（因为包含了 Chromium）
2. **内存占用高**：运行时内存占用较大
3. **启动慢**：相比原生应用启动速度较慢

对于我们的阅读器应用，这些缺点是可以接受的，因为：
- 阅读器不需要频繁启动
- 现代电脑内存充足
- 开发效率的提升远超这些代价

## 1.2 什么是 React？组件化开发思想

### React 简介

React 是 Facebook 开发的 JavaScript 库，用于构建用户界面。它的核心思想是**组件化**。

### 什么是组件？

组件就像乐高积木。一个复杂的界面可以拆分成多个小组件，每个组件负责一小块功能。

比如我们的阅读器界面可以拆分为：
- `App` - 整个应用的外壳
- `BookshelfView` - 书架页面
- `ReadingView` - 阅读页面
- `SettingsView` - 设置页面
- `TOCSidebar` - 目录侧边栏

### React 基础语法

```jsx
// 这是一个最简单的 React 组件
function HelloWorld() {
  return <h1>Hello, World!</h1>
}
```

**语法解释**：
- `function HelloWorld()` - 定义一个函数，函数名就是组件名（必须大写开头）
- `return <h1>...</h1>` - 返回要显示的内容，这种写法叫 JSX
- JSX 看起来像 HTML，但实际上是 JavaScript

### JSX 语法

JSX 允许你在 JavaScript 中写类似 HTML 的代码：

```jsx
function Greeting({ name }) {
  return (
    <div className="greeting">
      <h1>你好，{name}！</h1>
      <p>欢迎使用百译阅读器</p>
    </div>
  )
}
```

**注意事项**：
- `className` 而不是 `class`（因为 class 是 JavaScript 保留字）
- `{}` 花括号内可以写 JavaScript 表达式
- 组件必须返回单个根元素（可以用 `<div>` 或 `<>` 包裹）

### useState - 状态管理

组件需要记住一些数据（比如用户输入、开关状态），这就是"状态"：

```jsx
import { useState } from 'react'

function Counter() {
  // useState 返回一个数组：[当前值, 修改值的函数]
  const [count, setCount] = useState(0)
  
  return (
    <div>
      <p>你点击了 {count} 次</p>
      <button onClick={() => setCount(count + 1)}>
        点击我
      </button>
    </div>
  )
}
```

**语法解释**：
- `useState(0)` - 初始值是 0
- `count` - 当前的值
- `setCount` - 用来修改值的函数
- `onClick={() => setCount(count + 1)}` - 点击时执行的函数

### useEffect - 副作用处理

有时候组件需要在特定时机执行一些操作（比如加载数据、设置定时器）：

```jsx
import { useState, useEffect } from 'react'

function BookList() {
  const [books, setBooks] = useState([])
  
  // useEffect 在组件加载后执行
  useEffect(() => {
    // 加载书籍列表
    async function loadBooks() {
      const data = await window.electronAPI.getAllBooks()
      setBooks(data)
    }
    loadBooks()
  }, []) // 空数组表示只在组件首次加载时执行
  
  return (
    <ul>
      {books.map(book => (
        <li key={book.id}>{book.title}</li>
      ))}
    </ul>
  )
}
```

**语法解释**：
- `useEffect(() => { ... }, [])` - 第一个参数是要执行的函数，第二个参数是依赖数组
- 依赖数组为空 `[]` - 只在组件首次渲染后执行一次
- 依赖数组有值 `[count]` - 当 count 变化时重新执行
- 没有依赖数组 - 每次渲染都执行（通常不推荐）

## 1.3 什么是 TypeScript？为什么要用它？

### TypeScript 简介

TypeScript 是 JavaScript 的超集，添加了**类型系统**。

**通俗理解**：JavaScript 是"动态类型"语言，变量可以随意赋值任何类型。TypeScript 要求你声明变量的类型，编译器会帮你检查类型错误。

### 为什么要用 TypeScript？

```javascript
// JavaScript - 运行时才发现错误
function greet(name) {
  return "Hello, " + name.toUpperCase()
}
greet(123) // 运行时报错：123.toUpperCase is not a function
```

```typescript
// TypeScript - 编写时就发现错误
function greet(name: string): string {
  return "Hello, " + name.toUpperCase()
}
greet(123) // 编译时报错：类型"number"的参数不能赋给类型"string"的参数
```

### TypeScript 基础语法

#### 基本类型

```typescript
// 基本类型
let name: string = "百译阅读器"
let version: number = 1.0
let isReady: boolean = true

// 数组
let books: string[] = ["书1", "书2", "书3"]
let numbers: Array<number> = [1, 2, 3]

// 对象
let book: { title: string; author: string } = {
  title: "三体",
  author: "刘慈欣"
}
```

#### 接口（Interface）

接口用来定义对象的结构：

```typescript
// 定义一个 Book 接口
interface Book {
  id: string
  title: string
  author: string
  coverPath: string | null  // 可以是 string 或 null
  filePath: string
  importedAt: string
  lastReadAt: string | null
  lastChapterId: string | null
}

// 使用接口
function displayBook(book: Book) {
  console.log(`《${book.title}》 - ${book.author}`)
}
```

#### 类型别名（Type）

```typescript
// 定义类型别名
type TranslationEngineType = 'deepseek' | 'qwen' | 'openai' | 'ollama'

// 使用
let engine: TranslationEngineType = 'deepseek'
engine = 'invalid' // 错误！只能是上面四个值之一
```

#### 函数类型

```typescript
// 函数参数和返回值类型
function add(a: number, b: number): number {
  return a + b
}

// 可选参数（加 ?）
function greet(name: string, greeting?: string): string {
  return (greeting || "Hello") + ", " + name
}

// 异步函数
async function fetchData(): Promise<string[]> {
  const response = await fetch('/api/data')
  return response.json()
}
```

## 1.4 开发环境搭建

### 安装 Node.js

Node.js 是 JavaScript 的运行环境，npm 是包管理器。

1. 访问 https://nodejs.org/
2. 下载 LTS（长期支持）版本
3. 安装时一路下一步即可

验证安装：
```bash
node --version  # 应该显示 v18.x.x 或更高
npm --version   # 应该显示 9.x.x 或更高
```

### 安装 VS Code

VS Code 是最流行的代码编辑器：

1. 访问 https://code.visualstudio.com/
2. 下载并安装

推荐安装的扩展：
- **ESLint** - 代码检查
- **Prettier** - 代码格式化
- **TypeScript Vue Plugin (Volar)** - TypeScript 支持
- **Tailwind CSS IntelliSense** - Tailwind 智能提示

### 创建项目

我们使用 Vite 来创建项目，它是一个现代化的前端构建工具：

```bash
# 创建项目
npm create vite@latest baiyireader -- --template react-ts

# 进入项目目录
cd baiyireader

# 安装依赖
npm install

# 安装 Electron 相关依赖
npm install -D electron electron-builder vite-plugin-electron vite-plugin-electron-renderer

# 安装其他依赖
npm install zustand epub.js axios react-markdown
npm install -D @types/node
```

## 1.5 项目目录结构

创建以下目录结构：

```
baiyireader/
├── electron/                 # Electron 主进程代码
│   ├── main.ts              # 主进程入口
│   ├── preload.ts           # 预加载脚本
│   ├── ipc/                  # IPC 通信
│   │   ├── channels.ts      # 通道定义
│   │   └── handlers.ts      # 处理函数
│   └── services/            # 后端服务
│       ├── bookService.ts
│       ├── translationService.ts
│       └── ...
├── src/                      # 前端代码（渲染进程）
│   ├── main.tsx             # 前端入口
│   ├── App.tsx              # 根组件
│   ├── components/          # UI 组件
│   │   ├── BookshelfView.tsx
│   │   ├── ReadingView.tsx
│   │   └── ...
│   ├── store/               # 状态管理
│   │   └── useStore.ts
│   ├── types/               # 类型定义
│   │   └── index.ts
│   └── i18n/                # 国际化
│       ├── index.ts
│       ├── locales.ts
│       ├── zh-CN.ts
│       └── en.ts
├── shared/                   # 前后端共享代码
│   └── types/
│       └── models.ts
├── public/                   # 静态资源
│   └── icon.png
├── package.json
├── tsconfig.json
├── vite.config.ts
└── electron-builder.yml
```

**目录说明**：
- `electron/` - 主进程代码，可以访问 Node.js API 和文件系统
- `src/` - 渲染进程代码，就是普通的 React 应用
- `shared/` - 前后端共享的类型定义
- `public/` - 静态资源，会被直接复制到打包目录



---

# 第二部分：Electron 核心概念

## 2.1 主进程与渲染进程

Electron 应用有两种进程：

### 主进程（Main Process）

- 每个应用只有一个主进程
- 运行在 Node.js 环境中
- 可以访问文件系统、创建窗口、调用系统 API
- 对应 `electron/main.ts` 文件

### 渲染进程（Renderer Process）

- 每个窗口都有一个渲染进程
- 运行在浏览器环境中（Chromium）
- 负责显示 UI 界面
- 对应 `src/` 目录下的代码

### 为什么要分两个进程？

**安全性**：渲染进程运行的是网页代码，如果直接让它访问文件系统，恶意网页就能读取你的文件。

**稳定性**：如果渲染进程崩溃，主进程还能继续运行，可以重新创建窗口。

### 实际代码示例

**主进程 `electron/main.ts`**：

```typescript
import { app, BrowserWindow } from 'electron'
import path from 'path'

// 创建窗口的函数
function createWindow() {
  // 创建浏览器窗口
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      // 预加载脚本的路径
      preload: path.join(__dirname, 'preload.js'),
      // 禁用 Node.js 集成（安全考虑）
      nodeIntegration: false,
      // 启用上下文隔离（安全考虑）
      contextIsolation: true,
    }
  })

  // 开发环境加载本地服务器
  if (process.env.NODE_ENV === 'development') {
    win.loadURL('http://localhost:5173')
  } else {
    // 生产环境加载打包后的文件
    win.loadFile(path.join(__dirname, '../dist/index.html'))
  }
}

// 当 Electron 准备好时创建窗口
app.whenReady().then(createWindow)

// 所有窗口关闭时退出应用（macOS 除外）
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
```

**语法解释**：
- `import { app, BrowserWindow } from 'electron'` - 从 electron 包导入需要的模块
- `app` - 控制应用生命周期
- `BrowserWindow` - 创建和管理窗口
- `app.whenReady()` - 返回一个 Promise，当 Electron 初始化完成时 resolve
- `.then(createWindow)` - Promise 完成后执行 createWindow 函数

## 2.2 IPC 通信机制详解

IPC（Inter-Process Communication）是进程间通信的意思。主进程和渲染进程需要通过 IPC 来交换数据。

### 通信模式

1. **渲染进程 → 主进程**（最常用）
   - 渲染进程发送请求，主进程处理后返回结果
   - 使用 `ipcRenderer.invoke()` 和 `ipcMain.handle()`

2. **主进程 → 渲染进程**
   - 主进程主动推送消息给渲染进程
   - 使用 `webContents.send()` 和 `ipcRenderer.on()`

### 代码实现

**第一步：定义通道名称 `electron/ipc/channels.ts`**

```typescript
// 通道名称常量，避免拼写错误
export const IPC_CHANNELS = {
  // 文件操作
  IMPORT_EPUB: 'file:import-epub',
  DELETE_BOOK: 'file:delete-book',
  
  // 书籍操作
  GET_ALL_BOOKS: 'book:get-all',
  GET_BOOK: 'book:get',
  UPDATE_BOOK: 'book:update',
  
  // 翻译操作
  TRANSLATE: 'translation:translate',
  GET_CACHED_TRANSLATION: 'translation:get-cached',
  
  // 设置操作
  GET_SETTINGS: 'settings:get',
  SAVE_SETTINGS: 'settings:save',
} as const
```

**语法解释**：
- `as const` - 告诉 TypeScript 这是一个常量对象，值不会改变
- 使用常量而不是字符串，可以避免拼写错误，IDE 也能提供自动补全

**第二步：注册处理函数 `electron/ipc/handlers.ts`**

```typescript
import { ipcMain, dialog } from 'electron'
import { IPC_CHANNELS } from './channels'
import { bookService } from '../services/bookService'

// 注册所有 IPC 处理函数
export function registerIPCHandlers(): void {
  // 处理获取所有书籍的请求
  ipcMain.handle(IPC_CHANNELS.GET_ALL_BOOKS, async () => {
    return bookService.getAllBooks()
  })
  
  // 处理导入 EPUB 的请求
  ipcMain.handle(IPC_CHANNELS.IMPORT_EPUB, async () => {
    // 打开文件选择对话框
    const result = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'EPUB Files', extensions: ['epub'] }]
    })
    
    if (result.canceled || result.filePaths.length === 0) {
      return { success: false, error: 'No file selected' }
    }
    
    const filePath = result.filePaths[0]
    const book = await fileManager.importEpub(filePath)
    return { success: true, book }
  })
  
  // 处理翻译请求
  ipcMain.handle(IPC_CHANNELS.TRANSLATE, async (_event, request) => {
    return translationService.translate(request)
  })
}
```

**语法解释**：
- `ipcMain.handle(channel, handler)` - 注册一个处理函数
- `async () => { ... }` - 异步函数，可以使用 await
- `_event` - 下划线开头表示这个参数不使用（TypeScript 约定）
- `dialog.showOpenDialog()` - Electron 提供的文件选择对话框

**第三步：在主进程入口调用注册函数**

```typescript
// electron/main.ts
import { registerIPCHandlers } from './ipc/handlers'

app.whenReady().then(() => {
  registerIPCHandlers()  // 注册 IPC 处理函数
  createWindow()
})
```

## 2.3 preload 脚本的作用

preload 脚本是连接主进程和渲染进程的桥梁。它在渲染进程加载网页之前执行，可以安全地暴露特定的 API 给网页使用。

**`electron/preload.ts`**：

```typescript
import { contextBridge, ipcRenderer } from 'electron'

// 定义通道常量（与 channels.ts 保持一致）
const IPC_CHANNELS = {
  GET_ALL_BOOKS: 'book:get-all',
  IMPORT_EPUB: 'file:import-epub',
  TRANSLATE: 'translation:translate',
  // ... 其他通道
} as const

// 通过 contextBridge 暴露 API 给渲染进程
contextBridge.exposeInMainWorld('electronAPI', {
  // 获取所有书籍
  getAllBooks: () => ipcRenderer.invoke(IPC_CHANNELS.GET_ALL_BOOKS),
  
  // 导入 EPUB
  importEpub: () => ipcRenderer.invoke(IPC_CHANNELS.IMPORT_EPUB),
  
  // 翻译
  translate: (request: unknown) => 
    ipcRenderer.invoke(IPC_CHANNELS.TRANSLATE, request),
  
  // 监听事件（主进程推送）
  onTranslationProgress: (callback: (progress: unknown) => void) => {
    ipcRenderer.on('translation:progress', (_event, progress) => {
      callback(progress)
    })
  },
})
```

**语法解释**：
- `contextBridge.exposeInMainWorld(name, api)` - 在渲染进程的 window 对象上暴露 API
- `ipcRenderer.invoke(channel, ...args)` - 发送请求到主进程并等待返回
- `ipcRenderer.on(channel, callback)` - 监听主进程发来的消息

**在渲染进程中使用**：

```typescript
// src/components/BookshelfView.tsx
async function loadBooks() {
  // 调用 preload 暴露的 API
  const books = await window.electronAPI.getAllBooks()
  setBooks(books)
}
```

## 2.4 安全性考虑

### contextIsolation（上下文隔离）

```typescript
webPreferences: {
  contextIsolation: true,  // 必须开启
}
```

开启后，preload 脚本和网页运行在不同的 JavaScript 上下文中。网页无法直接访问 preload 脚本中的变量，只能通过 `contextBridge` 暴露的 API 通信。

### nodeIntegration（Node.js 集成）

```typescript
webPreferences: {
  nodeIntegration: false,  // 必须关闭
}
```

关闭后，渲染进程无法直接使用 Node.js API（如 `require`、`fs`）。这样即使加载了恶意网页，也无法访问文件系统。

### 为什么这样设计？

想象一下，如果 `nodeIntegration: true`，那么网页中的 JavaScript 就能这样做：

```javascript
// 恶意代码
const fs = require('fs')
fs.readFileSync('/etc/passwd')  // 读取系统文件！
```

通过 preload + contextBridge 的方式，我们只暴露必要的、安全的 API，网页无法执行任意的 Node.js 代码。

---

# 第三部分：项目架构设计

## 3.1 整体架构图

```
┌─────────────────────────────────────────────────────────────┐
│                      Electron 应用                           │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────────────┐   │
│  │                   渲染进程 (React)                    │   │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐   │   │
│  │  │ 书架页面 │ │ 阅读页面 │ │ 设置页面 │ │ 笔记本  │   │   │
│  │  └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘   │   │
│  │       │           │           │           │         │   │
│  │       └───────────┴───────────┴───────────┘         │   │
│  │                       │                              │   │
│  │              ┌────────┴────────┐                    │   │
│  │              │  Zustand Store  │                    │   │
│  │              └────────┬────────┘                    │   │
│  └───────────────────────┼─────────────────────────────┘   │
│                          │ window.electronAPI               │
│  ┌───────────────────────┼─────────────────────────────┐   │
│  │              Preload Script                          │   │
│  │         (contextBridge.exposeInMainWorld)           │   │
│  └───────────────────────┼─────────────────────────────┘   │
│                          │ IPC                              │
│  ┌───────────────────────┼─────────────────────────────┐   │
│  │                   主进程 (Node.js)                    │   │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐   │   │
│  │  │书籍服务 │ │翻译服务 │ │EPUB服务 │ │设置服务 │   │   │
│  │  └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘   │   │
│  │       │           │           │           │         │   │
│  │       └───────────┴───────────┴───────────┘         │   │
│  │                       │                              │   │
│  │              ┌────────┴────────┐                    │   │
│  │              │   本地数据库     │                    │   │
│  │              │   (JSON 文件)   │                    │   │
│  │              └─────────────────┘                    │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

## 3.2 数据流设计

以"导入书籍"为例，数据流如下：

```
1. 用户点击"导入书籍"按钮
   ↓
2. BookshelfView 组件调用 window.electronAPI.importEpub()
   ↓
3. preload 脚本调用 ipcRenderer.invoke('file:import-epub')
   ↓
4. 主进程 ipcMain.handle('file:import-epub') 接收请求
   ↓
5. 打开文件选择对话框，用户选择 EPUB 文件
   ↓
6. fileManager.importEpub() 处理文件
   - 复制文件到应用数据目录
   - 解析 EPUB 元数据（标题、作者、封面）
   - 保存书籍信息到数据库
   ↓
7. 返回书籍信息给渲染进程
   ↓
8. BookshelfView 更新状态，显示新书籍
```

## 3.3 类型系统设计

良好的类型定义是项目可维护性的基础。

**`shared/types/models.ts`** - 核心数据模型：

```typescript
// 书籍信息
export interface Book {
  id: string                    // 唯一标识（UUID）
  title: string                 // 书名
  author: string                // 作者
  coverPath: string | null      // 封面图片路径
  filePath: string              // EPUB 文件路径
  importedAt: string            // 导入时间（ISO 格式）
  lastReadAt: string | null     // 最后阅读时间
  lastChapterId: string | null  // 最后阅读的章节
  lastSentenceId: string | null // 最后阅读的句子
}

// 章节内容
export interface ChapterContent {
  id: string           // 章节 ID
  title: string        // 章节标题
  paragraphs: Paragraph[]  // 段落列表
}

// 段落
export interface Paragraph {
  id: string
  type: 'text' | 'heading' | 'image'  // 段落类型
  content: string
  sentences?: Sentence[]  // 句子列表（仅 text 类型）
  level?: number          // 标题级别（仅 heading 类型）
  imageSrc?: string       // 图片路径（仅 image 类型）
}

// 句子
export interface Sentence {
  id: string
  content: string
}

// 目录项
export interface TOCItem {
  id: string
  title: string
  href: string
  children?: TOCItem[]  // 子目录
}
```

**`src/types/index.ts`** - 前端类型定义：

```typescript
// 翻译引擎类型
export type TranslationEngineType = 'deepseek' | 'qwen' | 'openai' | 'ollama'

// 翻译引擎配置
export interface TranslationEngineConfig {
  type: TranslationEngineType
  apiKey?: string
  baseUrl?: string
  model?: string
}

// 应用设置
export interface AppSettings {
  translationEngine: TranslationEngineConfig
  targetLanguage: string  // 目标语言代码，如 'zh-CN'
  fontSize: {
    original: number      // 原文字号
    translated: number    // 译文字号
  }
  theme: 'light' | 'dark'
}

// 翻译请求
export interface TranslationRequest {
  bookId: string
  chapterId: string
  paragraphId: string
  text: string
  targetLanguage: string
}

// 翻译结果
export interface TranslationResult {
  success: boolean
  translatedText?: string
  error?: string
}

// 书签
export interface Bookmark {
  id: string
  bookId: string
  chapterId: string
  chapterTitle: string
  sentenceId: string
  sentenceText: string
  createdAt: string
  note?: string
}
```

**为什么要定义这么多类型？**

1. **自动补全**：IDE 能提示对象有哪些属性
2. **错误检查**：拼错属性名会立即报错
3. **文档作用**：看类型定义就知道数据结构
4. **重构安全**：修改类型定义后，所有使用处都会报错提醒



---

# 第四部分：前端 UI 实现

## 4.1 React 组件设计

### 组件层次结构

```
App
├── Header（顶部导航栏）
├── BookshelfView（书架页面）
│   └── BookCard（书籍卡片）
├── ReadingView（阅读页面）
│   ├── TOCSidebar（目录侧边栏）
│   ├── LeftColumn（原文栏）
│   ├── RightColumn（译文栏）
│   ├── WordLookupModal（查词弹窗）
│   └── TranslationErrorModal（错误弹窗）
├── SettingsView（设置页面）
└── NotebookView（笔记本页面）
```

### App.tsx - 根组件

```tsx
// src/App.tsx
import { useStore } from './store/useStore'
import { BookshelfView, ReadingView, SettingsView } from './components'
import { NotebookView } from './components/NotebookView'

function App() {
  // 从全局状态获取当前视图和相关函数
  const { 
    currentView,      // 当前显示的视图
    setCurrentView,   // 切换视图的函数
    goBack,           // 返回上一个视图
    selectedBook,     // 当前选中的书籍
    t                 // 翻译函数（国际化）
  } = useStore()

  // 返回书架的处理函数
  const handleBackToBookshelf = () => {
    setCurrentView('bookshelf')
    // 清理阅读相关状态...
  }

  // 处理返回按钮点击
  const handleBack = () => {
    if (currentView === 'settings' || currentView === 'notebook') {
      goBack()  // 返回之前的视图（可能是阅读页面）
    } else {
      handleBackToBookshelf()  // 返回书架
    }
  }

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* 顶部导航栏 */}
      <header className="h-12 bg-white border-b border-gray-200 flex items-center px-4">
        <div className="flex items-center gap-4">
          {/* 返回按钮 - 只在非书架页面显示 */}
          {currentView !== 'bookshelf' && (
            <button onClick={handleBack} className="text-gray-600 hover:text-gray-900">
              {currentView === 'settings' || currentView === 'notebook' 
                ? t.back 
                : t.backToBookshelf}
            </button>
          )}
          <h1 className="text-lg font-semibold">{t.appName}</h1>
        </div>
        
        {/* 右侧按钮 */}
        <div className="ml-auto flex items-center gap-2">
          <button onClick={() => setCurrentView('notebook')}>📝</button>
          <button onClick={() => setCurrentView('settings')}>⚙️</button>
        </div>
      </header>

      {/* 主内容区域 - 根据 currentView 显示不同组件 */}
      <main className="flex-1 overflow-hidden">
        {currentView === 'bookshelf' && <BookshelfView />}
        {currentView === 'reading' && <ReadingView />}
        {currentView === 'settings' && <SettingsView />}
        {currentView === 'notebook' && <NotebookView />}
      </main>
    </div>
  )
}

export default App
```

**语法解释**：
- `&&` 短路运算符：`{condition && <Component />}` 当 condition 为 true 时才渲染组件
- `className` 中的字符串是 Tailwind CSS 类名
- `h-screen` = height: 100vh（占满整个屏幕高度）
- `flex flex-col` = display: flex; flex-direction: column
- `ml-auto` = margin-left: auto（推到右边）

## 4.2 Zustand 状态管理

### 什么是状态管理？

当多个组件需要共享数据时，把数据放在组件内部会很麻烦（需要层层传递 props）。状态管理库提供一个"全局仓库"，任何组件都可以直接访问和修改。

### 为什么选择 Zustand？

- **简单**：比 Redux 简单很多，没有 action、reducer 等概念
- **轻量**：只有 1KB
- **TypeScript 友好**：类型推断很好

### 实现代码

```typescript
// src/store/useStore.ts
import { create } from 'zustand'
import { Book, AppSettings, ChapterContent, TOCItem, DEFAULT_SETTINGS } from '../types'
import { UILanguage, getTranslations, Translations } from '../i18n'

// 定义视图类型
type View = 'bookshelf' | 'reading' | 'settings' | 'notebook'

// 定义状态接口
interface AppState {
  // === 视图状态 ===
  currentView: View
  previousView: View | null
  setCurrentView: (view: View) => void
  goBack: () => void
  
  // === 国际化 ===
  uiLanguage: UILanguage
  setUILanguage: (lang: UILanguage) => void
  t: Translations  // 当前语言的翻译文本
  
  // === 书籍状态 ===
  books: Book[]
  setBooks: (books: Book[]) => void
  addBook: (book: Book) => void
  removeBook: (bookId: string) => void
  
  // === 当前阅读状态 ===
  selectedBook: Book | null
  setSelectedBook: (book: Book | null) => void
  currentChapter: ChapterContent | null
  setCurrentChapter: (chapter: ChapterContent | null) => void
  
  // === 目录状态 ===
  toc: TOCItem[]
  setToc: (toc: TOCItem[]) => void
  showToc: boolean
  setShowToc: (show: boolean) => void
  
  // === 设置状态 ===
  settings: AppSettings
  setSettings: (settings: AppSettings) => void
  
  // === 加载状态 ===
  isLoading: boolean
  setIsLoading: (loading: boolean) => void
  loadingMessage: string
  setLoadingMessage: (message: string) => void
  
  // === 错误状态 ===
  error: string | null
  setError: (error: string | null) => void
}

// 创建 store
export const useStore = create<AppState>((set, get) => ({
  // === 视图状态 ===
  currentView: 'bookshelf',
  previousView: null,
  
  setCurrentView: (view) => set((state) => ({ 
    currentView: view,
    // 进入设置或笔记本时，记住当前视图
    previousView: (view === 'settings' || view === 'notebook') 
      ? state.currentView 
      : state.previousView
  })),
  
  goBack: () => {
    const { previousView } = get()  // get() 获取当前状态
    set({ 
      currentView: previousView || 'bookshelf', 
      previousView: null 
    })
  },
  
  // === 国际化 ===
  uiLanguage: 'zh-CN',
  t: getTranslations('zh-CN'),
  setUILanguage: (lang) => set({ 
    uiLanguage: lang, 
    t: getTranslations(lang) 
  }),
  
  // === 书籍状态 ===
  books: [],
  setBooks: (books) => set({ books }),
  addBook: (book) => set((state) => ({ 
    books: [book, ...state.books]  // 新书放在最前面
  })),
  removeBook: (bookId) => set((state) => ({ 
    books: state.books.filter(b => b.id !== bookId) 
  })),
  
  // === 当前阅读状态 ===
  selectedBook: null,
  setSelectedBook: (book) => set({ selectedBook: book }),
  currentChapter: null,
  setCurrentChapter: (chapter) => set({ currentChapter: chapter }),
  
  // === 目录状态 ===
  toc: [],
  setToc: (toc) => set({ toc }),
  showToc: false,
  setShowToc: (show) => set({ showToc: show }),
  
  // === 设置状态 ===
  settings: DEFAULT_SETTINGS,
  setSettings: (settings) => set({ settings }),
  
  // === 加载状态 ===
  isLoading: false,
  setIsLoading: (loading) => set({ isLoading: loading }),
  loadingMessage: '',
  setLoadingMessage: (message) => set({ loadingMessage: message }),
  
  // === 错误状态 ===
  error: null,
  setError: (error) => set({ error }),
}))
```

**语法解释**：
- `create<AppState>((set, get) => ({ ... }))` - 创建 store
- `set` - 用于更新状态的函数
- `get` - 用于获取当前状态的函数
- `set({ books })` - 等同于 `set({ books: books })`（ES6 简写）
- `set((state) => ({ ... }))` - 基于当前状态计算新状态

### 在组件中使用

```tsx
// 在任何组件中
import { useStore } from '../store/useStore'

function MyComponent() {
  // 方式1：获取多个状态
  const { books, selectedBook, setSelectedBook } = useStore()
  
  // 方式2：只获取需要的状态（性能更好）
  const books = useStore(state => state.books)
  
  return (
    <div>
      {books.map(book => (
        <div key={book.id} onClick={() => setSelectedBook(book)}>
          {book.title}
        </div>
      ))}
    </div>
  )
}
```

## 4.3 Tailwind CSS 样式系统

### 什么是 Tailwind CSS？

Tailwind 是一个"原子化"CSS 框架。不用写 CSS 文件，直接在 HTML/JSX 中用类名定义样式。

### 传统 CSS vs Tailwind

```css
/* 传统 CSS */
.card {
  background-color: white;
  border-radius: 8px;
  padding: 16px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
}
```

```jsx
{/* Tailwind */}
<div className="bg-white rounded-lg p-4 shadow">
  ...
</div>
```

### 常用类名速查

```
布局：
  flex          - display: flex
  flex-col      - flex-direction: column
  items-center  - align-items: center
  justify-between - justify-content: space-between
  gap-4         - gap: 1rem (16px)

尺寸：
  w-full        - width: 100%
  h-screen      - height: 100vh
  max-w-2xl     - max-width: 42rem

间距：
  p-4           - padding: 1rem
  px-4          - padding-left/right: 1rem
  py-2          - padding-top/bottom: 0.5rem
  m-4           - margin: 1rem
  ml-auto       - margin-left: auto

颜色：
  bg-white      - background-color: white
  bg-gray-100   - background-color: #f3f4f6
  text-gray-600 - color: #4b5563
  border-gray-200 - border-color: #e5e7eb

边框：
  border        - border-width: 1px
  border-b      - border-bottom-width: 1px
  rounded       - border-radius: 0.25rem
  rounded-lg    - border-radius: 0.5rem

交互：
  hover:bg-gray-100  - 鼠标悬停时的背景色
  cursor-pointer     - cursor: pointer
  transition-colors  - 颜色变化有过渡动画

响应式：
  md:flex       - 中等屏幕以上才 flex
  lg:w-1/2      - 大屏幕时宽度 50%
```

### 配置文件

```javascript
// tailwind.config.js
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",  // 扫描这些文件中的类名
  ],
  theme: {
    extend: {
      // 可以在这里扩展默认主题
    },
  },
  plugins: [],
}
```

## 4.4 多语言国际化（i18n）

### 设计思路

1. 定义所有需要翻译的文本键
2. 为每种语言提供翻译
3. 根据用户选择的语言返回对应文本

### 实现代码

**定义翻译接口 `src/i18n/locales.ts`**：

```typescript
// 支持的语言
export type UILanguage = 'en' | 'zh-CN' | 'zh-TW' | 'ja'

// 所有需要翻译的文本
export interface Translations {
  // 应用
  appName: string
  backToBookshelf: string
  back: string
  settings: string
  
  // 书架
  myBookshelf: string
  importBook: string
  emptyBookshelf: string
  deleteBook: string
  
  // 阅读
  original: string
  translation: string
  translating: string
  toc: string
  prevChapter: string
  nextChapter: string
  
  // 设置
  translationEngine: string
  apiKey: string
  targetLanguage: string
  
  // ... 更多文本
}
```

**中文翻译 `src/i18n/zh-CN.ts`**：

```typescript
import { Translations } from './locales'

export const zhCN: Translations = {
  // 应用
  appName: '百译阅读器',
  backToBookshelf: '← 返回书柜',
  back: '← 返回',
  settings: '⚙️ 设置',
  
  // 书架
  myBookshelf: '我的书柜',
  importBook: '导入书籍',
  emptyBookshelf: '书柜空空如也',
  deleteBook: '删除书籍',
  
  // 阅读
  original: '原文',
  translation: '译文',
  translating: '翻译中...',
  toc: '📖 目录',
  prevChapter: '上一章',
  nextChapter: '下一章',
  
  // 设置
  translationEngine: '翻译引擎',
  apiKey: 'API 密钥',
  targetLanguage: '目标语言',
}
```

**英文翻译 `src/i18n/en.ts`**：

```typescript
import { Translations } from './locales'

export const en: Translations = {
  appName: 'BaiyiReader',
  backToBookshelf: '← Bookshelf',
  back: '← Back',
  settings: '⚙️ Settings',
  
  myBookshelf: 'My Bookshelf',
  importBook: 'Import Book',
  emptyBookshelf: 'Your bookshelf is empty',
  deleteBook: 'Delete Book',
  
  original: 'Original',
  translation: 'Translation',
  translating: 'Translating...',
  toc: '📖 Contents',
  prevChapter: 'Previous',
  nextChapter: 'Next',
  
  translationEngine: 'Translation Engine',
  apiKey: 'API Key',
  targetLanguage: 'Target Language',
}
```

**导出函数 `src/i18n/index.ts`**：

```typescript
import { UILanguage, Translations } from './locales'
import { zhCN } from './zh-CN'
import { en } from './en'

// 所有翻译
const translations: Record<UILanguage, Translations> = {
  'zh-CN': zhCN,
  'en': en,
  // 可以添加更多语言
}

// 获取指定语言的翻译
export function getTranslations(lang: UILanguage): Translations {
  return translations[lang] || translations['zh-CN']
}

// 检测系统语言
export function detectSystemLanguage(): UILanguage {
  const lang = navigator.language
  if (lang.startsWith('zh')) {
    return lang.includes('TW') || lang.includes('HK') ? 'zh-TW' : 'zh-CN'
  }
  if (lang.startsWith('ja')) return 'ja'
  return 'en'
}

export type { UILanguage, Translations }
export { UI_LANGUAGES } from './locales'
```

### 在组件中使用

```tsx
function MyComponent() {
  const { t } = useStore()  // t 是当前语言的翻译对象
  
  return (
    <div>
      <h1>{t.appName}</h1>
      <button>{t.importBook}</button>
    </div>
  )
}
```



## 4.5 核心页面组件实现

### BookshelfView - 书架页面

```tsx
// src/components/BookshelfView.tsx
import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore'
import { Book } from '../types'

export function BookshelfView() {
  const { 
    books, 
    setBooks, 
    setSelectedBook, 
    setCurrentView,
    t 
  } = useStore()
  
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)

  // 组件加载时获取书籍列表
  useEffect(() => {
    loadBooks()
  }, [])

  const loadBooks = async () => {
    const bookList = await window.electronAPI.getAllBooks()
    setBooks(bookList)
  }

  // 导入书籍
  const handleImport = async () => {
    const result = await window.electronAPI.importEpub()
    if (result.success && result.book) {
      // 添加到列表开头
      setBooks([result.book, ...books])
    }
  }

  // 打开书籍
  const handleOpenBook = (book: Book) => {
    setSelectedBook(book)
    setCurrentView('reading')
  }

  // 删除书籍
  const handleDelete = async (bookId: string) => {
    await window.electronAPI.deleteBook(bookId)
    setBooks(books.filter(b => b.id !== bookId))
    setDeleteConfirm(null)
  }

  return (
    <div className="h-full p-6 overflow-auto">
      {/* 标题栏 */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">{t.myBookshelf}</h2>
        <button
          onClick={handleImport}
          className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
        >
          {t.importBook}
        </button>
      </div>

      {/* 书籍网格 */}
      {books.length === 0 ? (
        // 空状态
        <div className="text-center text-gray-400 py-20">
          <p className="text-xl">{t.emptyBookshelf}</p>
          <p className="mt-2">{t.emptyBookshelfHint}</p>
        </div>
      ) : (
        // 书籍列表
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {books.map(book => (
            <div
              key={book.id}
              className="group relative bg-white rounded-lg shadow hover:shadow-lg transition-shadow cursor-pointer"
              onClick={() => handleOpenBook(book)}
            >
              {/* 封面 */}
              <div className="aspect-[3/4] bg-gray-100 rounded-t-lg overflow-hidden">
                {book.coverPath ? (
                  <img
                    src={`file://${book.coverPath}`}
                    alt={book.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-400">
                    📚
                  </div>
                )}
              </div>
              
              {/* 书名和作者 */}
              <div className="p-2">
                <h3 className="font-medium text-sm truncate">{book.title}</h3>
                <p className="text-xs text-gray-500 truncate">{book.author}</p>
              </div>

              {/* 删除按钮 - 悬停时显示 */}
              <button
                onClick={(e) => {
                  e.stopPropagation()  // 阻止冒泡，不触发打开书籍
                  setDeleteConfirm(book.id)
                }}
                className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 
                           bg-red-500 text-white rounded-full w-6 h-6 text-xs"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 删除确认弹窗 */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
          <div className="bg-white rounded-lg p-6 max-w-sm">
            <p className="mb-4">{t.confirmDelete}</p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 border rounded"
              >
                {t.cancel}
              </button>
              <button
                onClick={() => handleDelete(deleteConfirm)}
                className="px-4 py-2 bg-red-500 text-white rounded"
              >
                {t.delete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
```

**关键点解释**：

1. **`useEffect(() => { loadBooks() }, [])`**
   - 空依赖数组 `[]` 表示只在组件首次渲染后执行一次
   - 用于加载初始数据

2. **`e.stopPropagation()`**
   - 阻止事件冒泡
   - 点击删除按钮时，不会触发父元素的 onClick（打开书籍）

3. **`group` 和 `group-hover:opacity-100`**
   - Tailwind 的组合功能
   - 当鼠标悬停在 `group` 元素上时，子元素的 `group-hover:` 样式生效

4. **`aspect-[3/4]`**
   - 设置宽高比为 3:4（书籍封面的常见比例）

### ReadingView - 阅读页面（核心组件）

这是最复杂的组件，我们分部分讲解。

#### 状态定义

```tsx
// src/components/ReadingView.tsx
import { useEffect, useRef, useState, useCallback } from 'react'
import ReactMarkdown from 'react-markdown'
import { useStore } from '../store/useStore'
import { ChapterContent, TOCItem, Paragraph, Sentence, Bookmark } from '../types'

export function ReadingView() {
  const {
    selectedBook,
    currentChapter,
    setCurrentChapter,
    toc,
    setToc,
    showToc,
    setShowToc,
    settings,
    t
  } = useStore()

  // DOM 引用
  const leftColumnRef = useRef<HTMLDivElement>(null)   // 左侧原文容器
  const rightColumnRef = useRef<HTMLDivElement>(null)  // 右侧译文容器
  
  // 句子元素引用（用于滚动定位）
  const sentenceRefsLeft = useRef<Map<string, HTMLSpanElement>>(new Map())
  const sentenceRefsRight = useRef<Map<string, HTMLSpanElement>>(new Map())
  
  // 翻译状态
  const translationsRef = useRef<Record<string, string>>({})  // 翻译结果缓存
  const [, setUpdateCount] = useState(0)  // 用于强制刷新
  const [isTranslating, setIsTranslating] = useState(false)
  const [translatingSentenceId, setTranslatingSentenceId] = useState<string | null>(null)
  
  // UI 状态
  const [highlightedSentence, setHighlightedSentence] = useState<string | null>(null)
  const [isScrolling, setIsScrolling] = useState(false)
  
  // 速读模式
  const [speedReadingMode, setSpeedReadingMode] = useState(false)
  const [speedSummary, setSpeedSummary] = useState<string | null>(null)
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false)
  
  // 书签
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([])
  const [showBookmarks, setShowBookmarks] = useState(false)

  // 强制刷新函数
  const forceUpdate = useCallback(() => {
    setUpdateCount(c => c + 1)
  }, [])
```

**为什么用 `useRef` 存储翻译结果？**

```typescript
const translationsRef = useRef<Record<string, string>>({})
```

- `useState` 每次更新都会触发重新渲染
- 翻译是逐句进行的，如果每翻译一句就重新渲染整个组件，性能会很差
- 用 `useRef` 存储，只在需要时手动调用 `forceUpdate()` 刷新

#### 加载章节和翻译

```tsx
  // 加载目录和第一章
  useEffect(() => {
    if (selectedBook) {
      loadToc()
      loadFirstChapter()
      loadBookmarks()
    }
    return () => {
      // 清理
      translationsRef.current = {}
    }
  }, [selectedBook])

  // 章节变化时翻译
  useEffect(() => {
    if (currentChapter) {
      translationsRef.current = {}
      forceUpdate()
      translateChapterSentences()
      // 重置速读模式
      setSpeedReadingMode(false)
      setSpeedSummary(null)
    }
  }, [currentChapter?.id])

  const loadFirstChapter = async () => {
    if (!selectedBook) return
    
    // 加载上次阅读的章节，或第一章
    const chapterId = selectedBook.lastChapterId || '0'
    const chapter = await window.electronAPI.getChapter(selectedBook.id, chapterId)
    
    if (chapter) {
      setCurrentChapter(chapter)
      // 恢复到上次阅读的位置
      if (selectedBook.lastSentenceId) {
        setTimeout(() => scrollToSentence(selectedBook.lastSentenceId!), 500)
      }
    }
  }

  // 翻译章节所有句子
  const translateChapterSentences = async () => {
    if (!selectedBook || !currentChapter) return

    // 先加载缓存的翻译
    const cached = await window.electronAPI.getChapterTranslations(
      selectedBook.id,
      currentChapter.id
    )
    
    if (cached.length > 0) {
      cached.forEach((t) => {
        translationsRef.current[t.paragraphId] = t.translatedText
      })
      forceUpdate()
    }

    // 收集需要翻译的句子
    const sentencesToTranslate: Sentence[] = []
    for (const paragraph of currentChapter.paragraphs) {
      if (paragraph.type === 'text' && paragraph.sentences) {
        for (const sentence of paragraph.sentences) {
          // 跳过已有翻译的
          if (!translationsRef.current[sentence.id]) {
            sentencesToTranslate.push(sentence)
          }
        }
      }
    }

    if (sentencesToTranslate.length === 0) return

    setIsTranslating(true)

    // 逐句翻译
    for (const sentence of sentencesToTranslate) {
      setTranslatingSentenceId(sentence.id)

      const result = await window.electronAPI.translate({
        bookId: selectedBook.id,
        chapterId: currentChapter.id,
        paragraphId: sentence.id,
        text: sentence.content,
        targetLanguage: settings.targetLanguage
      })

      if (result.success && result.translatedText) {
        translationsRef.current[sentence.id] = result.translatedText
        forceUpdate()
      }

      setTranslatingSentenceId(null)
    }

    setIsTranslating(false)
  }
```

#### 双栏同步滚动

```tsx
  // 同步滚动处理
  const handleScroll = useCallback((source: 'left' | 'right') => {
    if (isScrolling) return  // 防止循环触发

    const sourceRef = source === 'left' ? leftColumnRef : rightColumnRef
    const targetRef = source === 'left' ? rightColumnRef : leftColumnRef

    if (!sourceRef.current || !targetRef.current) return

    setIsScrolling(true)

    // 计算滚动百分比
    const sourceEl = sourceRef.current
    const scrollPercentage = sourceEl.scrollTop / (sourceEl.scrollHeight - sourceEl.clientHeight)
    
    // 应用到目标元素
    const targetEl = targetRef.current
    targetEl.scrollTop = scrollPercentage * (targetEl.scrollHeight - targetEl.clientHeight)

    // 延迟重置标志，防止循环
    setTimeout(() => setIsScrolling(false), 50)
  }, [isScrolling])
```

#### 句子点击处理

```tsx
  // 点击句子
  const handleSentenceClick = (sentenceId: string, side: 'left' | 'right', text: string) => {
    // 高亮句子
    setHighlightedSentence(prev => prev === sentenceId ? null : sentenceId)
    
    // 保存阅读位置
    if (selectedBook && currentChapter) {
      window.electronAPI.updateBook({
        id: selectedBook.id,
        lastChapterId: currentChapter.id,
        lastSentenceId: sentenceId,
        lastReadAt: new Date().toISOString()
      })
    }
    
    // 滚动另一侧到对应位置
    if (side === 'left') {
      const rightElement = sentenceRefsRight.current.get(sentenceId)
      if (rightElement && rightColumnRef.current) {
        const containerHeight = rightColumnRef.current.clientHeight
        const elementTop = rightElement.offsetTop
        rightColumnRef.current.scrollTop = elementTop - containerHeight / 2
      }
    } else {
      const leftElement = sentenceRefsLeft.current.get(sentenceId)
      if (leftElement && leftColumnRef.current) {
        const containerHeight = leftColumnRef.current.clientHeight
        const elementTop = leftElement.offsetTop
        leftColumnRef.current.scrollTop = elementTop - containerHeight / 2
      }
    }
  }
```

#### 渲染句子

```tsx
  // 渲染单个句子
  const renderSentence = (sentence: Sentence, side: 'left' | 'right', fontSize: number) => {
    const isHighlighted = highlightedSentence === sentence.id
    const translatedText = translationsRef.current[sentence.id]
    const isTranslatingThis = translatingSentenceId === sentence.id
    
    if (side === 'left') {
      // 原文
      return (
        <span
          key={sentence.id}
          ref={(el) => {
            if (el) sentenceRefsLeft.current.set(sentence.id, el)
          }}
          onClick={() => handleSentenceClick(sentence.id, 'left', sentence.content)}
          className={`cursor-pointer rounded px-0.5 transition-colors ${
            isHighlighted ? 'bg-yellow-200' : 'hover:bg-yellow-50'
          }`}
          style={{ fontSize }}
        >
          {sentence.content}{' '}
        </span>
      )
    }

    // 译文
    return (
      <span
        key={sentence.id}
        ref={(el) => {
          if (el) sentenceRefsRight.current.set(sentence.id, el)
        }}
        onClick={() => handleSentenceClick(sentence.id, 'right', translatedText || '')}
        className={`cursor-pointer rounded px-0.5 transition-colors ${
          isHighlighted ? 'bg-yellow-200' : 'hover:bg-yellow-50'
        }`}
        style={{ fontSize }}
      >
        {isTranslatingThis ? (
          <span className="text-blue-500 animate-pulse">{t.translating}</span>
        ) : translatedText ? (
          translatedText
        ) : (
          <span className="text-gray-300">•••</span>
        )}{' '}
      </span>
    )
  }
```

#### 主渲染

```tsx
  return (
    <div className="h-full flex">
      {/* 目录侧边栏 */}
      {showToc && (
        <TOCSidebar
          toc={toc}
          currentChapterId={currentChapter?.id}
          onChapterSelect={loadChapter}
          onClose={() => setShowToc(false)}
        />
      )}

      <div className="flex-1 flex">
        {/* 左侧原文 */}
        <div
          ref={leftColumnRef}
          className="flex-1 p-6 overflow-auto border-r border-gray-200"
          onScroll={() => handleScroll('left')}
        >
          <div className="max-w-2xl mx-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-600">{t.original}</h3>
              <div className="flex items-center gap-2">
                <button onClick={() => setShowBookmarks(true)}>🔖 {t.bookmarks}</button>
                <button onClick={() => setShowToc(true)}>{t.toc}</button>
              </div>
            </div>
            
            {currentChapter && (
              <>
                <h2 className="text-xl font-bold mb-6">{currentChapter.title}</h2>
                {currentChapter.paragraphs.map(p => renderParagraph(p, 'left'))}
              </>
            )}
          </div>
        </div>

        {/* 右侧译文 */}
        <div
          ref={rightColumnRef}
          className="flex-1 p-6 overflow-auto bg-gray-50"
          onScroll={() => handleScroll('right')}
        >
          <div className="max-w-2xl mx-auto">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <h3 className="text-lg font-semibold text-gray-600">{t.translation}</h3>
                {/* 速读开关 */}
                <button
                  onClick={toggleSpeedReading}
                  className={`px-3 py-1 text-sm rounded-full ${
                    speedReadingMode 
                      ? 'bg-green-500 text-white' 
                      : 'bg-gray-200 text-gray-600'
                  }`}
                >
                  ⚡ {speedReadingMode ? t.speedReadingOn : t.speedReadingOff}
                </button>
              </div>
            </div>
            
            {currentChapter && (
              <>
                <h2 className="text-xl font-bold mb-6">{currentChapter.title}</h2>
                {speedReadingMode ? (
                  // 速读模式显示摘要
                  <div className="bg-green-50 border border-green-200 rounded-lg p-6">
                    {isGeneratingSummary ? (
                      <div className="text-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-4 border-green-500 border-t-transparent mx-auto mb-4"></div>
                        <p>{t.generatingSummary}</p>
                      </div>
                    ) : speedSummary ? (
                      <ReactMarkdown>{speedSummary}</ReactMarkdown>
                    ) : null}
                  </div>
                ) : (
                  // 精读模式显示逐句翻译
                  currentChapter.paragraphs.map(p => renderParagraph(p, 'right'))
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
```

