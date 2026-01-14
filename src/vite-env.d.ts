/// <reference types="vite/client" />

import { Book, ChapterContent, TOCItem, AppSettings, TranslationRequest, TranslationResult, TranslationRecord } from './types'

interface ElectronAPI {
  // File operations
  importEpub: () => Promise<{ success: boolean; book?: Book; error?: string }>
  deleteBook: (bookId: string) => Promise<{ success: boolean; error?: string }>
  
  // Book operations
  getAllBooks: () => Promise<Book[]>
  getBook: (bookId: string) => Promise<Book | null>
  updateBook: (book: Partial<Book> & { id: string }) => Promise<{ success: boolean }>
  
  // EPUB operations
  getChapter: (bookId: string, chapterId: string) => Promise<ChapterContent | null>
  getToc: (bookId: string) => Promise<TOCItem[]>
  
  // Translation operations
  translate: (request: TranslationRequest) => Promise<TranslationResult>
  getCachedTranslation: (bookId: string, chapterId: string, paragraphId: string) => Promise<TranslationRecord | null>
  getChapterTranslations: (bookId: string, chapterId: string) => Promise<TranslationRecord[]>
  
  // Settings operations
  getSettings: () => Promise<AppSettings>
  saveSettings: (settings: AppSettings) => Promise<{ success: boolean }>
  testConnection: () => Promise<{ success: boolean; error?: string }>
  
  // Event listeners
  onTranslationProgress: (callback: (progress: unknown) => void) => void
  removeTranslationProgressListener: () => void
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
