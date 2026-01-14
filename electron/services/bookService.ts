import { getDatabase, commitChanges } from './database'
import { Book } from '../../shared/types/models'
import { randomUUID } from 'crypto'

export class BookService {
  // Save a new book
  saveBook(book: Omit<Book, 'id'> & { id?: string }): Book {
    const db = getDatabase()
    const id = book.id || randomUUID()
    
    const fullBook: Book = {
      id,
      title: book.title,
      author: book.author,
      coverPath: book.coverPath,
      filePath: book.filePath,
      importedAt: book.importedAt,
      lastReadAt: book.lastReadAt,
      lastChapterId: book.lastChapterId,
      lastSentenceId: book.lastSentenceId || null
    }
    
    db.books[id] = fullBook
    commitChanges()
    
    return fullBook
  }
  
  // Get a book by ID
  getBook(bookId: string): Book | null {
    const db = getDatabase()
    return (db.books[bookId] as Book) || null
  }
  
  // Get all books
  getAllBooks(): Book[] {
    const db = getDatabase()
    return Object.values(db.books) as Book[]
  }
  
  // Update a book
  updateBook(book: Partial<Book> & { id: string }): void {
    const db = getDatabase()
    const existing = this.getBook(book.id)
    
    if (!existing) {
      throw new Error(`Book not found: ${book.id}`)
    }
    
    db.books[book.id] = { ...existing, ...book }
    commitChanges()
  }
  
  // Delete a book
  deleteBook(bookId: string): void {
    const db = getDatabase()
    delete db.books[bookId]
    commitChanges()
  }
}

export const bookService = new BookService()
