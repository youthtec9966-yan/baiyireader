import { getDatabase, commitChanges } from './database'
import crypto from 'crypto'

// 生成 UUID
function generateUUID(): string {
  return crypto.randomUUID()
}

export interface Bookmark {
  id: string
  bookId: string
  chapterId: string
  chapterTitle: string
  sentenceId: string
  sentenceText: string  // 书签所在句子的原文（用于显示）
  createdAt: string
  note?: string  // 可选的备注
}

interface BookmarkData {
  [bookId: string]: Bookmark[]
}

class BookmarkService {
  private getBookmarks(): BookmarkData {
    const db = getDatabase()
    if (!db.bookmarks) {
      db.bookmarks = {}
    }
    return db.bookmarks as BookmarkData
  }

  // 获取某本书的所有书签
  getBookBookmarks(bookId: string): Bookmark[] {
    const bookmarks = this.getBookmarks()
    return bookmarks[bookId] || []
  }

  // 获取所有书签（按书籍分组）
  getAllBookmarks(): BookmarkData {
    return this.getBookmarks()
  }

  // 添加书签
  addBookmark(bookmark: Omit<Bookmark, 'id' | 'createdAt'>): Bookmark {
    const bookmarks = this.getBookmarks()
    
    if (!bookmarks[bookmark.bookId]) {
      bookmarks[bookmark.bookId] = []
    }

    // 检查是否已存在相同位置的书签
    const existing = bookmarks[bookmark.bookId].find(
      b => b.chapterId === bookmark.chapterId && b.sentenceId === bookmark.sentenceId
    )
    if (existing) {
      return existing  // 已存在则返回现有书签
    }

    const newBookmark: Bookmark = {
      ...bookmark,
      id: generateUUID(),
      createdAt: new Date().toISOString()
    }

    bookmarks[bookmark.bookId].push(newBookmark)
    commitChanges()

    return newBookmark
  }

  // 删除书签
  deleteBookmark(bookId: string, bookmarkId: string): boolean {
    const bookmarks = this.getBookmarks()
    
    if (!bookmarks[bookId]) {
      return false
    }

    const index = bookmarks[bookId].findIndex(b => b.id === bookmarkId)
    if (index === -1) {
      return false
    }

    bookmarks[bookId].splice(index, 1)
    commitChanges()

    return true
  }

  // 检查某个位置是否有书签
  hasBookmark(bookId: string, chapterId: string, sentenceId: string): boolean {
    const bookmarks = this.getBookmarks()
    if (!bookmarks[bookId]) {
      return false
    }
    return bookmarks[bookId].some(
      b => b.chapterId === chapterId && b.sentenceId === sentenceId
    )
  }

  // 删除某本书的所有书签
  deleteBookBookmarks(bookId: string): void {
    const bookmarks = this.getBookmarks()
    delete bookmarks[bookId]
    commitChanges()
  }
}

export const bookmarkService = new BookmarkService()
