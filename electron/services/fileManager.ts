import { getDataDirectory } from './database'
import { bookService } from './bookService'
import { translationCacheService } from './translationCacheService'
import { epubService } from './epubService'
import { Book } from '../../shared/types/models'
import path from 'path'
import fs from 'fs'
import { randomUUID } from 'crypto'

export class FileManager {
  // Import an EPUB file
  async importEpub(sourcePath: string): Promise<Book> {
    // Validate file exists
    if (!fs.existsSync(sourcePath)) {
      throw new Error(`File not found: ${sourcePath}`)
    }
    
    // Validate file extension
    if (!sourcePath.toLowerCase().endsWith('.epub')) {
      throw new Error('Invalid file type. Only EPUB files are supported.')
    }
    
    // Get data directory
    const dataDir = getDataDirectory()
    const booksDir = path.join(dataDir, 'books')
    
    // Ensure books directory exists
    if (!fs.existsSync(booksDir)) {
      fs.mkdirSync(booksDir, { recursive: true })
    }
    
    // Generate unique ID and filename
    const bookId = randomUUID()
    const originalName = path.basename(sourcePath)
    const destFileName = `${bookId}-${originalName}`
    const destPath = path.join(booksDir, destFileName)
    
    // Copy file to data directory
    fs.copyFileSync(sourcePath, destPath)
    
    // Parse EPUB metadata
    const metadata = await epubService.parseEpub(destPath)
    
    // Create book record
    const book: Book = {
      id: bookId,
      title: metadata.title,
      author: metadata.author,
      coverPath: metadata.coverPath,
      filePath: destPath,
      importedAt: new Date().toISOString(),
      lastReadAt: null,
      lastChapterId: null,
      lastSentenceId: null
    }
    
    // Save to database
    bookService.saveBook(book)
    
    return book
  }
  
  // Delete a book and all associated data
  async deleteBook(bookId: string): Promise<void> {
    const book = bookService.getBook(bookId)
    
    if (!book) {
      throw new Error(`Book not found: ${bookId}`)
    }
    
    // Close the book if it's open
    epubService.closeBook(bookId)
    
    // Delete the EPUB file
    if (fs.existsSync(book.filePath)) {
      fs.unlinkSync(book.filePath)
    }
    
    // Delete the cover image
    if (book.coverPath && fs.existsSync(book.coverPath)) {
      fs.unlinkSync(book.coverPath)
    }
    
    // Delete all translations for this book
    translationCacheService.deleteBookTranslations(bookId)
    
    // Delete the book record
    bookService.deleteBook(bookId)
  }
  
  // Get the path to a book's EPUB file
  getBookPath(bookId: string): string | null {
    const book = bookService.getBook(bookId)
    return book?.filePath || null
  }
  
  // Get the data directory path
  getDataDirectory(): string {
    return getDataDirectory()
  }
  
  // Get books directory
  getBooksDirectory(): string {
    return path.join(getDataDirectory(), 'books')
  }
  
  // Get covers directory
  getCoversDirectory(): string {
    return path.join(getDataDirectory(), 'covers')
  }
  
  // Check if a book file exists
  bookFileExists(bookId: string): boolean {
    const bookPath = this.getBookPath(bookId)
    return bookPath ? fs.existsSync(bookPath) : false
  }
}

export const fileManager = new FileManager()
