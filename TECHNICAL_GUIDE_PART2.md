
---

# 第五部分：EPUB 解析与处理

## 5.1 EPUB 格式简介

EPUB（Electronic Publication）是一种开放的电子书标准格式。本质上，EPUB 文件是一个 ZIP 压缩包，里面包含：

- **META-INF/container.xml** - 指向主配置文件的位置
- **content.opf** - 书籍元数据（标题、作者）和文件清单
- **toc.ncx 或 nav.xhtml** - 目录结构
- **OEBPS/*.xhtml** - 章节内容（HTML 格式）
- **OEBPS/images/** - 图片资源
- **OEBPS/styles/** - CSS 样式

## 5.2 使用 epub.js 解析电子书

我们使用 `epub.js` 库来解析 EPUB 文件。

### 安装

```bash
npm install epub
npm install -D @types/epub
```

### 解析服务实现

```typescript
// electron/services/epubService.ts
import Epub from 'epub'
import path from 'path'
import { ChapterContent, Paragraph, Sentence, TOCItem } from '../../shared/types/models'

class EpubService {
  private epubCache: Map<string, Epub> = new Map()

  // 打开 EPUB 文件
  private async openEpub(filePath: string): Promise<Epub> {
    return new Promise((resolve, reject) => {
      const epub = new Epub(filePath)
      
      epub.on('end', () => {
        resolve(epub)
      })
      
      epub.on('error', (err) => {
        reject(err)
      })
      
      epub.parse()
    })
  }

  // 获取或缓存 EPUB 实例
  private async getEpub(bookId: string, filePath: string): Promise<Epub> {
    if (!this.epubCache.has(bookId)) {
      const epub = await this.openEpub(filePath)
      this.epubCache.set(bookId, epub)
    }
    return this.epubCache.get(bookId)!
  }

  // 获取目录
  async getTableOfContents(bookId: string, filePath: string): Promise<TOCItem[]> {
    const epub = await this.getEpub(bookId, filePath)
    
    // epub.toc 是扁平数组，需要转换为我们的格式
    return epub.toc.map((item, index) => ({
      id: item.id || String(index),
      title: item.title,
      href: item.href,
      children: []  // epub.js 不提供嵌套结构
    }))
  }

  // 获取章节内容
  async getChapterContent(
    bookId: string, 
    filePath: string, 
    chapterId: string
  ): Promise<ChapterContent | null> {
    const epub = await this.getEpub(bookId, filePath)
    
    // 查找章节
    const chapter = epub.toc.find(t => t.id === chapterId) || epub.toc[parseInt(chapterId)]
    if (!chapter) return null

    // 获取章节 HTML 内容
    const html = await this.getChapterHtml(epub, chapter.href)
    
    // 解析 HTML 为段落和句子
    const paragraphs = this.parseHtmlToParagraphs(html)

    return {
      id: chapterId,
      title: chapter.title,
      paragraphs
    }
  }

  // 获取章节 HTML
  private getChapterHtml(epub: Epub, href: string): Promise<string> {
    return new Promise((resolve, reject) => {
      // 移除 href 中的锚点（#section1）
      const cleanHref = href.split('#')[0]
      
      epub.getChapter(cleanHref, (err, text) => {
        if (err) reject(err)
        else resolve(text || '')
      })
    })
  }

  // 解析 HTML 为段落
  private parseHtmlToParagraphs(html: string): Paragraph[] {
    const paragraphs: Paragraph[] = []
    
    // 使用正则提取段落（简化版，实际项目中可用 cheerio）
    // 匹配 <p>...</p> 和 <h1>...</h1> 等
    const tagRegex = /<(p|h[1-6])([^>]*)>([\s\S]*?)<\/\1>/gi
    let match
    let index = 0

    while ((match = tagRegex.exec(html)) !== null) {
      const [, tag, , content] = match
      const cleanContent = this.stripHtml(content).trim()
      
      if (!cleanContent) continue

      const id = `para_${index++}`

      if (tag.toLowerCase().startsWith('h')) {
        // 标题
        paragraphs.push({
          id,
          type: 'heading',
          content: cleanContent,
          level: parseInt(tag[1])
        })
      } else {
        // 普通段落 - 分割成句子
        const sentences = this.splitIntoSentences(cleanContent)
        paragraphs.push({
          id,
          type: 'text',
          content: cleanContent,
          sentences: sentences.map((s, i) => ({
            id: `sent_${index}_${i}`,
            content: s
          }))
        })
      }
    }

    return paragraphs
  }

  // 去除 HTML 标签
  private stripHtml(html: string): string {
    return html
      .replace(/<[^>]+>/g, '')  // 移除标签
      .replace(/&nbsp;/g, ' ')   // 替换空格实体
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
  }

  // 分割句子
  private splitIntoSentences(text: string): string[] {
    // 按句号、问号、感叹号分割
    // 注意：需要处理缩写（Mr. Mrs.）和小数点
    const sentences: string[] = []
    
    // 简单实现：按 .!? 后跟空格或结尾分割
    const regex = /[^.!?]*[.!?]+(?:\s|$)/g
    let match
    
    while ((match = regex.exec(text)) !== null) {
      const sentence = match[0].trim()
      if (sentence) {
        sentences.push(sentence)
      }
    }
    
    // 如果没有匹配到任何句子，返回整段
    if (sentences.length === 0 && text.trim()) {
      sentences.push(text.trim())
    }
    
    return sentences
  }
}

export const epubService = new EpubService()
```

## 5.3 文件管理服务

```typescript
// electron/services/fileManager.ts
import { app } from 'electron'
import path from 'path'
import fs from 'fs'
import crypto from 'crypto'
import Epub from 'epub'
import { Book } from '../../shared/types/models'
import { bookService } from './bookService'

class FileManager {
  private dataDir: string
  private booksDir: string
  private coversDir: string

  constructor() {
    // 应用数据目录
    this.dataDir = path.join(app.getPath('userData'), 'data')
    this.booksDir = path.join(this.dataDir, 'books')
    this.coversDir = path.join(this.dataDir, 'covers')
    
    // 确保目录存在
    this.ensureDirectories()
  }

  private ensureDirectories() {
    [this.dataDir, this.booksDir, this.coversDir].forEach(dir => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true })
      }
    })
  }

  // 导入 EPUB 文件
  async importEpub(sourcePath: string): Promise<Book> {
    // 生成唯一 ID
    const bookId = crypto.randomUUID()
    
    // 复制文件到应用目录
    const fileName = path.basename(sourcePath)
    const destPath = path.join(this.booksDir, `_`)
    fs.copyFileSync(sourcePath, destPath)

    // 解析 EPUB 获取元数据
    const metadata = await this.parseEpubMetadata(destPath)
    
    // 提取封面
    let coverPath: string | null = null
    if (metadata.cover) {
      coverPath = await this.extractCover(destPath, bookId, metadata.cover)
    }

    // 创建书籍记录
    const book: Book = {
      id: bookId,
      title: metadata.title || fileName.replace('.epub', ''),
      author: metadata.author || '未知作者',
      coverPath,
      filePath: destPath,
      importedAt: new Date().toISOString(),
      lastReadAt: null,
      lastChapterId: null,
      lastSentenceId: null
    }

    // 保存到数据库
    bookService.addBook(book)

    return book
  }

  // 解析 EPUB 元数据
  private parseEpubMetadata(filePath: string): Promise<{
    title?: string
    author?: string
    cover?: string
  }> {
    return new Promise((resolve, reject) => {
      const epub = new Epub(filePath)
      
      epub.on('end', () => {
        resolve({
          title: epub.metadata.title,
          author: epub.metadata.creator,
          cover: epub.metadata.cover
        })
      })
      
      epub.on('error', reject)
      epub.parse()
    })
  }

  // 提取封面图片
  private async extractCover(
    epubPath: string, 
    bookId: string, 
    coverId: string
  ): Promise<string | null> {
    return new Promise((resolve) => {
      const epub = new Epub(epubPath)
      
      epub.on('end', () => {
        epub.getImage(coverId, (err, data, mimeType) => {
          if (err || !data) {
            resolve(null)
            return
          }
          
          // 确定文件扩展名
          const ext = mimeType?.includes('png') ? 'png' : 'jpg'
          const coverPath = path.join(this.coversDir, `.`)
          
          // 保存封面
          fs.writeFileSync(coverPath, data)
          resolve(coverPath)
        })
      })
      
      epub.on('error', () => resolve(null))
      epub.parse()
    })
  }

  // 删除书籍
  async deleteBook(bookId: string): Promise<void> {
    const book = bookService.getBook(bookId)
    if (!book) return

    // 删除 EPUB 文件
    if (fs.existsSync(book.filePath)) {
      fs.unlinkSync(book.filePath)
    }

    // 删除封面
    if (book.coverPath && fs.existsSync(book.coverPath)) {
      fs.unlinkSync(book.coverPath)
    }

    // 从数据库删除
    bookService.deleteBook(bookId)
  }
}

export const fileManager = new FileManager()
```

