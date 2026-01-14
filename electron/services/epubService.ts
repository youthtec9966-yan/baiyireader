import { ChapterContent, Paragraph, TOCItem } from '../../shared/types/models'
import path from 'path'
import { randomUUID } from 'crypto'
import AdmZip from 'adm-zip'
import { parseStringPromise } from 'xml2js'

interface EPUBBook {
  zip: AdmZip
  basePath: string
  opfPath: string
  metadata: {
    title: string
    author: string
  }
  manifest: Map<string, { href: string; mediaType: string }>
  spine: string[]
  toc: TOCItem[]
}

// Store opened books in memory
const openedBooks: Map<string, EPUBBook> = new Map()

export class EPUBService {
  // Parse EPUB and extract metadata
  async parseEpub(filePath: string): Promise<{
    title: string
    author: string
    coverPath: string | null
  }> {
    const book = await this.loadEpub(filePath)
    const coverPath = await this.extractCover(book, filePath)
    
    return {
      title: book.metadata.title,
      author: book.metadata.author,
      coverPath
    }
  }

  // Load and parse EPUB file
  private async loadEpub(filePath: string): Promise<EPUBBook> {
    const zip = new AdmZip(filePath)
    
    // Find container.xml to get OPF path
    const containerXml = zip.readAsText('META-INF/container.xml')
    const container = await parseStringPromise(containerXml)
    const opfPath = container.container.rootfiles[0].rootfile[0].$['full-path']
    const basePath = path.dirname(opfPath)
    
    // Parse OPF file
    const opfContent = zip.readAsText(opfPath)
    const opf = await parseStringPromise(opfContent)
    
    // Extract metadata
    const metadata = opf.package.metadata[0]
    const title = this.getMetadataValue(metadata, 'dc:title') || 'Unknown Title'
    const author = this.getMetadataValue(metadata, 'dc:creator') || 'Unknown Author'
    
    // Build manifest map
    const manifest = new Map<string, { href: string; mediaType: string }>()
    const manifestItems = opf.package.manifest[0].item || []
    for (const item of manifestItems) {
      manifest.set(item.$.id, {
        href: item.$.href,
        mediaType: item.$['media-type']
      })
    }
    
    // Build spine (reading order)
    const spine: string[] = []
    const spineItems = opf.package.spine[0].itemref || []
    for (const item of spineItems) {
      spine.push(item.$.idref)
    }
    
    // Parse TOC
    const toc = await this.parseToc(zip, basePath, manifest, opf)
    
    return {
      zip,
      basePath,
      opfPath,
      metadata: { title, author },
      manifest,
      spine,
      toc
    }
  }

  private getMetadataValue(metadata: any, key: string): string | null {
    const value = metadata[key]
    if (!value) return null
    if (typeof value[0] === 'string') return value[0]
    if (value[0]._) return value[0]._
    return null
  }

  // Parse table of contents
  private async parseToc(
    zip: AdmZip,
    basePath: string,
    manifest: Map<string, { href: string; mediaType: string }>,
    opf: any
  ): Promise<TOCItem[]> {
    // Try to find NCX file first
    const ncxId = opf.package.spine[0].$?.toc
    if (ncxId && manifest.has(ncxId)) {
      const ncxHref = manifest.get(ncxId)!.href
      const ncxPath = basePath ? `${basePath}/${ncxHref}` : ncxHref
      try {
        const ncxContent = zip.readAsText(ncxPath)
        const ncx = await parseStringPromise(ncxContent)
        return this.parseNcxNavPoints(ncx.ncx.navMap[0].navPoint || [])
      } catch (e) {
        console.error('Failed to parse NCX:', e)
      }
    }
    
    // Fallback: generate TOC from spine
    return this.generateTocFromSpine(manifest, opf.package.spine[0].itemref || [])
  }

  private parseNcxNavPoints(navPoints: any[]): TOCItem[] {
    return navPoints.map(np => ({
      id: np.$.id || randomUUID(),
      title: np.navLabel?.[0]?.text?.[0] || 'Untitled',
      href: np.content?.[0]?.$?.src || '',
      children: np.navPoint ? this.parseNcxNavPoints(np.navPoint) : undefined
    }))
  }

  private generateTocFromSpine(
    manifest: Map<string, { href: string; mediaType: string }>,
    spineItems: any[]
  ): TOCItem[] {
    return spineItems.map((item, index) => {
      const manifestItem = manifest.get(item.$.idref)
      return {
        id: item.$.idref || String(index),
        title: `Chapter ${index + 1}`,
        href: manifestItem?.href || ''
      }
    })
  }

  // Extract cover image from EPUB and return as base64
  private async extractCover(book: EPUBBook, filePath: string): Promise<string | null> {
    try {
      // Find cover image in manifest
      let coverHref: string | null = null
      
      const manifestEntries = Array.from(book.manifest.entries())
      for (const [id, item] of manifestEntries) {
        if (
          id.toLowerCase().includes('cover') &&
          item.mediaType.startsWith('image/')
        ) {
          coverHref = item.href
          break
        }
      }
      
      if (!coverHref) {
        // Try to find any image
        for (const [, item] of manifestEntries) {
          if (item.mediaType.startsWith('image/')) {
            coverHref = item.href
            break
          }
        }
      }
      
      if (!coverHref) return null
      
      // Read cover image
      const coverPath = book.basePath ? `${book.basePath}/${coverHref}` : coverHref
      const coverBuffer = book.zip.readFile(coverPath)
      
      if (!coverBuffer) return null
      
      // Convert to base64 data URL
      const ext = path.extname(coverHref).toLowerCase()
      let mimeType = 'image/jpeg'
      if (ext === '.png') mimeType = 'image/png'
      else if (ext === '.gif') mimeType = 'image/gif'
      else if (ext === '.webp') mimeType = 'image/webp'
      
      const base64 = coverBuffer.toString('base64')
      return `data:${mimeType};base64,${base64}`
    } catch (error) {
      console.error('Failed to extract cover:', error)
      return null
    }
  }

  // Open a book and keep it in memory
  async openBook(bookId: string, filePath: string): Promise<void> {
    if (openedBooks.has(bookId)) {
      return
    }
    
    const book = await this.loadEpub(filePath)
    openedBooks.set(bookId, book)
  }

  // Close a book
  closeBook(bookId: string): void {
    openedBooks.delete(bookId)
  }

  // Get table of contents
  async getTableOfContents(bookId: string, filePath: string): Promise<TOCItem[]> {
    await this.openBook(bookId, filePath)
    const book = openedBooks.get(bookId)
    
    if (!book) {
      throw new Error(`Book not opened: ${bookId}`)
    }
    
    return book.toc
  }


  // Get chapter content
  async getChapterContent(bookId: string, filePath: string, chapterId: string): Promise<ChapterContent> {
    await this.openBook(bookId, filePath)
    const book = openedBooks.get(bookId)
    
    if (!book) {
      throw new Error(`Book not opened: ${bookId}`)
    }
    
    // Find the chapter href
    let chapterHref: string | null = null
    
    // Try to find by href in TOC
    const findInToc = (items: TOCItem[]): string | null => {
      for (const item of items) {
        if (item.id === chapterId || item.href === chapterId) {
          return item.href
        }
        if (item.children) {
          const found = findInToc(item.children)
          if (found) return found
        }
      }
      return null
    }
    
    chapterHref = findInToc(book.toc)
    
    // Try to find by spine index
    if (!chapterHref && !isNaN(Number(chapterId))) {
      const spineIndex = Number(chapterId)
      if (spineIndex >= 0 && spineIndex < book.spine.length) {
        const manifestId = book.spine[spineIndex]
        const manifestItem = book.manifest.get(manifestId)
        if (manifestItem) {
          chapterHref = manifestItem.href
        }
      }
    }
    
    // Try to find by manifest id
    if (!chapterHref) {
      const manifestItem = book.manifest.get(chapterId)
      if (manifestItem) {
        chapterHref = manifestItem.href
      }
    }
    
    // Default to first chapter
    if (!chapterHref && book.spine.length > 0) {
      const firstManifestId = book.spine[0]
      const manifestItem = book.manifest.get(firstManifestId)
      if (manifestItem) {
        chapterHref = manifestItem.href
      }
    }
    
    if (!chapterHref) {
      return {
        id: chapterId,
        title: 'Chapter',
        paragraphs: []
      }
    }
    
    // Remove fragment identifier if present
    const hrefWithoutFragment = chapterHref.split('#')[0]
    
    // Read chapter content
    const chapterPath = book.basePath ? `${book.basePath}/${hrefWithoutFragment}` : hrefWithoutFragment
    let content: string
    try {
      content = book.zip.readAsText(chapterPath)
    } catch (e) {
      console.error(`Failed to read chapter: ${chapterPath}`, e)
      return {
        id: chapterId,
        title: 'Chapter',
        paragraphs: []
      }
    }
    
    // Parse HTML content
    const paragraphs = this.parseHtmlContent(content, book)
    
    // Extract title from content
    const titleMatch = content.match(/<title[^>]*>([^<]*)<\/title>/i) ||
                       content.match(/<h1[^>]*>([^<]*)<\/h1>/i) ||
                       content.match(/<h2[^>]*>([^<]*)<\/h2>/i)
    const title = titleMatch ? titleMatch[1].trim() : `Chapter ${chapterId}`
    
    return {
      id: chapterId,
      title,
      paragraphs
    }
  }

  // Parse HTML content to extract paragraphs
  private parseHtmlContent(html: string, book: EPUBBook): Paragraph[] {
    const paragraphs: Paragraph[] = []
    
    // Extract body content
    const bodyMatch = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)
    const bodyContent = bodyMatch ? bodyMatch[1] : html
    
    // Parse headings
    const headingRegex = /<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi
    let match
    const elements: { type: string; content: string; level?: number; index: number; imageSrc?: string }[] = []
    
    while ((match = headingRegex.exec(bodyContent)) !== null) {
      const level = parseInt(match[1])
      const text = this.stripHtml(match[2]).trim()
      if (text) {
        elements.push({ type: 'heading', content: text, level, index: match.index })
      }
    }
    
    // Parse paragraphs
    const pRegex = /<p[^>]*>([\s\S]*?)<\/p>/gi
    while ((match = pRegex.exec(bodyContent)) !== null) {
      const text = this.stripHtml(match[1]).trim()
      if (text) {
        elements.push({ type: 'text', content: text, index: match.index })
      }
    }
    
    // Parse images
    const imgRegex = /<img[^>]*src=["']([^"']*)["'][^>]*(?:alt=["']([^"']*)["'])?[^>]*\/?>/gi
    while ((match = imgRegex.exec(bodyContent)) !== null) {
      const src = match[1]
      const alt = match[2] || ''
      
      // Extract image from EPUB and convert to base64
      let imageSrc = ''
      try {
        // Resolve relative path
        const chapterDir = book.basePath
        let imagePath = src
        
        // Handle relative paths
        if (!src.startsWith('/') && !src.startsWith('http')) {
          imagePath = chapterDir ? `${chapterDir}/${src}` : src
        } else if (src.startsWith('/')) {
          imagePath = src.substring(1)
        }
        
        // Try to read image from EPUB
        const imageBuffer = book.zip.readFile(imagePath)
        if (imageBuffer) {
          // Determine MIME type from extension
          const ext = path.extname(src).toLowerCase()
          let mimeType = 'image/jpeg'
          if (ext === '.png') mimeType = 'image/png'
          else if (ext === '.gif') mimeType = 'image/gif'
          else if (ext === '.webp') mimeType = 'image/webp'
          else if (ext === '.svg') mimeType = 'image/svg+xml'
          
          const base64 = imageBuffer.toString('base64')
          imageSrc = `data:${mimeType};base64,${base64}`
        }
      } catch (error) {
        console.error('Failed to extract image:', src, error)
      }
      
      elements.push({ type: 'image', content: alt, index: match.index, imageSrc })
    }
    
    // Sort by index and create paragraphs
    elements.sort((a, b) => a.index - b.index)
    
    for (const el of elements) {
      if (el.type === 'heading') {
        paragraphs.push({
          id: randomUUID(),
          type: 'heading',
          content: el.content,
          level: el.level
        })
      } else if (el.type === 'image') {
        paragraphs.push({
          id: randomUUID(),
          type: 'image',
          content: el.content,
          imageSrc: el.imageSrc || ''
        })
      } else {
        // Split text into sentences
        const sentences = this.splitIntoSentences(el.content)
        paragraphs.push({
          id: randomUUID(),
          type: 'text',
          content: el.content,
          sentences
        })
      }
    }
    
    // If no paragraphs found, try to extract plain text
    if (paragraphs.length === 0) {
      const plainText = this.stripHtml(bodyContent).trim()
      if (plainText) {
        // Split by double newlines or long whitespace
        const chunks = plainText.split(/\n\s*\n|\r\n\s*\r\n/).filter(c => c.trim())
        for (const chunk of chunks) {
          const sentences = this.splitIntoSentences(chunk.trim())
          paragraphs.push({
            id: randomUUID(),
            type: 'text',
            content: chunk.trim(),
            sentences
          })
        }
      }
    }
    
    return paragraphs
  }

  // Split text into sentences
  private splitIntoSentences(text: string): { id: string; content: string }[] {
    // Split by sentence-ending punctuation, keeping the punctuation
    const sentenceRegex = /[^.!?;。！？；]+[.!?;。！？；]+|[^.!?;。！？；]+$/g
    const matches = text.match(sentenceRegex)
    
    if (!matches || matches.length === 0) {
      // If no sentence boundaries found, return the whole text as one sentence
      return [{ id: this.hashString(text.trim()), content: text.trim() }]
    }
    
    return matches
      .map(s => s.trim())
      .filter(s => s.length > 0)
      .map(content => ({ id: this.hashString(content), content }))
  }

  // Generate a stable hash from string content
  private hashString(str: string): string {
    let hash = 0
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i)
      hash = ((hash << 5) - hash) + char
      hash = hash & hash // Convert to 32bit integer
    }
    return Math.abs(hash).toString(16)
  }

  // Strip HTML tags from text
  private stripHtml(html: string): string {
    return html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\s+/g, ' ')
  }

  // Get all spine items (chapters)
  async getSpineItems(bookId: string, filePath: string): Promise<{ id: string; href: string }[]> {
    await this.openBook(bookId, filePath)
    const book = openedBooks.get(bookId)
    
    if (!book) {
      throw new Error(`Book not opened: ${bookId}`)
    }
    
    return book.spine.map((manifestId, index) => {
      const manifestItem = book.manifest.get(manifestId)
      return {
        id: manifestId || String(index),
        href: manifestItem?.href || ''
      }
    })
  }
}

export const epubService = new EPUBService()
