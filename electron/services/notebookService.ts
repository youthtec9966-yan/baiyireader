import { getDatabase, commitChanges } from './database'
import { randomUUID } from 'crypto'

export interface NotebookEntry {
  id: string
  word: string
  sentence: string
  explanation: string
  bookId: string
  bookTitle: string
  chapterTitle?: string
  createdAt: string
}

export class NotebookService {
  // Save a notebook entry
  saveEntry(entry: Omit<NotebookEntry, 'id' | 'createdAt'>): NotebookEntry {
    const db = getDatabase()
    
    // Initialize notebook if not exists
    if (!db.notebook) {
      db.notebook = {}
    }
    
    const id = randomUUID()
    const fullEntry: NotebookEntry = {
      ...entry,
      id,
      createdAt: new Date().toISOString()
    }
    
    db.notebook[id] = fullEntry
    commitChanges()
    
    return fullEntry
  }
  
  // Get all notebook entries
  getAllEntries(): NotebookEntry[] {
    const db = getDatabase()
    if (!db.notebook) {
      return []
    }
    
    return Object.values(db.notebook as Record<string, NotebookEntry>)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }
  
  // Get entries for a specific book
  getEntriesByBook(bookId: string): NotebookEntry[] {
    return this.getAllEntries().filter(e => e.bookId === bookId)
  }
  
  // Delete an entry
  deleteEntry(id: string): void {
    const db = getDatabase()
    if (db.notebook && db.notebook[id]) {
      delete db.notebook[id]
      commitChanges()
    }
  }
  
  // Delete all entries for a book
  deleteEntriesByBook(bookId: string): void {
    const db = getDatabase()
    if (!db.notebook) return
    
    const entries = Object.values(db.notebook as Record<string, NotebookEntry>)
    entries.forEach(entry => {
      if (entry.bookId === bookId) {
        delete db.notebook[entry.id]
      }
    })
    
    commitChanges()
  }
}

export const notebookService = new NotebookService()
