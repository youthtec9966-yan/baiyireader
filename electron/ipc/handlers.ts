import { ipcMain, dialog, BrowserWindow } from 'electron'
import { IPC_CHANNELS } from './channels'
import { bookService } from '../services/bookService'
import { translationCacheService } from '../services/translationCacheService'
import { settingsService } from '../services/settingsService'
import { epubService } from '../services/epubService'
import { fileManager } from '../services/fileManager'
import { translationService } from '../services/translationService'
import { wordLookupService, WordLookupRequest } from '../services/wordLookupService'
import { notebookService, NotebookEntry } from '../services/notebookService'
import { bookmarkService, Bookmark } from '../services/bookmarkService'
import { chapterGuideService } from '../services/chapterGuideService'
import { speedReadingService } from '../services/speedReadingService'
import { OllamaEngine } from '../services/translation/ollamaEngine'
import { cloudService } from '../services/cloudService'
import { Book, AppSettings, TranslationRequest, ChapterContent, TOCItem, TranslationResult } from '../../shared/types/models'

// Type for IPC handler registration
type IPCHandler<T = unknown, R = unknown> = (event: Electron.IpcMainInvokeEvent, ...args: T[]) => Promise<R>

// Register all IPC handlers
export function registerIPCHandlers(): void {
  // File operations
  ipcMain.handle(IPC_CHANNELS.IMPORT_EPUB, handleImportEpub)
  ipcMain.handle(IPC_CHANNELS.DELETE_BOOK, handleDeleteBook)
  
  // Book operations
  ipcMain.handle(IPC_CHANNELS.GET_ALL_BOOKS, handleGetAllBooks)
  ipcMain.handle(IPC_CHANNELS.GET_BOOK, handleGetBook)
  ipcMain.handle(IPC_CHANNELS.UPDATE_BOOK, handleUpdateBook)
  
  // EPUB operations
  ipcMain.handle(IPC_CHANNELS.GET_CHAPTER, handleGetChapter)
  ipcMain.handle(IPC_CHANNELS.GET_TOC, handleGetToc)
  
  // Translation operations
  ipcMain.handle(IPC_CHANNELS.TRANSLATE, handleTranslate)
  ipcMain.handle(IPC_CHANNELS.GET_CACHED_TRANSLATION, handleGetCachedTranslation)
  ipcMain.handle(IPC_CHANNELS.GET_CHAPTER_TRANSLATIONS, handleGetChapterTranslations)
  ipcMain.handle(IPC_CHANNELS.DELETE_TRANSLATION_CACHE, handleDeleteTranslationCache)
  
  // Word lookup operations
  ipcMain.handle(IPC_CHANNELS.LOOKUP_WORD, handleLookupWord)
  
  // Notebook operations
  ipcMain.handle(IPC_CHANNELS.GET_NOTEBOOK_ENTRIES, handleGetNotebookEntries)
  ipcMain.handle(IPC_CHANNELS.SAVE_NOTEBOOK_ENTRY, handleSaveNotebookEntry)
  ipcMain.handle(IPC_CHANNELS.DELETE_NOTEBOOK_ENTRY, handleDeleteNotebookEntry)
  
  // Bookmark operations
  ipcMain.handle(IPC_CHANNELS.GET_BOOK_BOOKMARKS, handleGetBookBookmarks)
  ipcMain.handle(IPC_CHANNELS.ADD_BOOKMARK, handleAddBookmark)
  ipcMain.handle(IPC_CHANNELS.DELETE_BOOKMARK, handleDeleteBookmark)
  ipcMain.handle(IPC_CHANNELS.HAS_BOOKMARK, handleHasBookmark)
  
  // Chapter guide operations
  ipcMain.handle(IPC_CHANNELS.GENERATE_CHAPTER_GUIDE, handleGenerateChapterGuide)
  ipcMain.handle(IPC_CHANNELS.GET_CACHED_GUIDE, handleGetCachedGuide)
  
  // Speed reading operations
  ipcMain.handle(IPC_CHANNELS.GENERATE_SPEED_SUMMARY, handleGenerateSpeedSummary)
  ipcMain.handle(IPC_CHANNELS.GET_CACHED_SUMMARY, handleGetCachedSummary)
  
  // Settings operations
  ipcMain.handle(IPC_CHANNELS.GET_SETTINGS, handleGetSettings)
  ipcMain.handle(IPC_CHANNELS.SAVE_SETTINGS, handleSaveSettings)
  ipcMain.handle(IPC_CHANNELS.TEST_CONNECTION, handleTestConnection)
  ipcMain.handle(IPC_CHANNELS.GET_OLLAMA_MODELS, handleGetOllamaModels)
  
  // Cloud service operations
  ipcMain.handle(IPC_CHANNELS.GET_DEVICE_ID, handleGetDeviceId)
  ipcMain.handle(IPC_CHANNELS.GET_CLOUD_QUOTA, handleGetCloudQuota)
  ipcMain.handle(IPC_CHANNELS.CREATE_PAYMENT_ORDER, handleCreatePaymentOrder)
  ipcMain.handle(IPC_CHANNELS.CHECK_PAYMENT_STATUS, handleCheckPaymentStatus)
}

// File operation handlers
async function handleImportEpub(): Promise<{ success: boolean; book?: Book; error?: string }> {
  try {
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
  } catch (error) {
    console.error('Import EPUB error:', error)
    return { success: false, error: String(error) }
  }
}

async function handleDeleteBook(_event: Electron.IpcMainInvokeEvent, bookId: string): Promise<{ success: boolean; error?: string }> {
  try {
    await fileManager.deleteBook(bookId)
    return { success: true }
  } catch (error) {
    console.error('Delete book error:', error)
    return { success: false, error: String(error) }
  }
}

// Book operation handlers
async function handleGetAllBooks(): Promise<Book[]> {
  return bookService.getAllBooks()
}

async function handleGetBook(_event: Electron.IpcMainInvokeEvent, bookId: string): Promise<Book | null> {
  return bookService.getBook(bookId)
}

async function handleUpdateBook(_event: Electron.IpcMainInvokeEvent, book: Partial<Book> & { id: string }): Promise<{ success: boolean }> {
  try {
    bookService.updateBook(book)
    return { success: true }
  } catch (error) {
    console.error('Update book error:', error)
    return { success: false }
  }
}

// EPUB operation handlers
async function handleGetChapter(_event: Electron.IpcMainInvokeEvent, bookId: string, chapterId: string): Promise<ChapterContent | null> {
  try {
    const book = bookService.getBook(bookId)
    if (!book) {
      return null
    }
    return await epubService.getChapterContent(bookId, book.filePath, chapterId)
  } catch (error) {
    console.error('Get chapter error:', error)
    return null
  }
}

async function handleGetToc(_event: Electron.IpcMainInvokeEvent, bookId: string): Promise<TOCItem[]> {
  try {
    const book = bookService.getBook(bookId)
    if (!book) {
      return []
    }
    return await epubService.getTableOfContents(bookId, book.filePath)
  } catch (error) {
    console.error('Get TOC error:', error)
    return []
  }
}

// Translation operation handlers
async function handleTranslate(_event: Electron.IpcMainInvokeEvent, request: TranslationRequest): Promise<TranslationResult> {
  return translationService.translate(request)
}

async function handleGetCachedTranslation(
  _event: Electron.IpcMainInvokeEvent, 
  bookId: string, 
  chapterId: string, 
  paragraphId: string
): Promise<unknown | null> {
  return translationCacheService.getTranslation(bookId, chapterId, paragraphId)
}

async function handleGetChapterTranslations(
  _event: Electron.IpcMainInvokeEvent,
  bookId: string,
  chapterId: string
): Promise<unknown[]> {
  return translationCacheService.getChapterTranslations(bookId, chapterId)
}

async function handleDeleteTranslationCache(
  _event: Electron.IpcMainInvokeEvent,
  bookId: string,
  chapterId: string,
  paragraphId: string,
  targetLanguage?: string
): Promise<{ success: boolean }> {
  try {
    translationCacheService.deleteTranslation(bookId, chapterId, paragraphId, targetLanguage)
    return { success: true }
  } catch (error) {
    console.error('Delete translation cache error:', error)
    return { success: false }
  }
}

// Settings operation handlers
async function handleGetSettings(): Promise<AppSettings> {
  return settingsService.getSettings()
}

async function handleSaveSettings(_event: Electron.IpcMainInvokeEvent, settings: AppSettings): Promise<{ success: boolean }> {
  try {
    settingsService.saveSettings(settings)
    // 重新初始化翻译引擎以使用新配置
    translationService.setEngine(settings.translationEngine)
    return { success: true }
  } catch (error) {
    console.error('Save settings error:', error)
    return { success: false }
  }
}

async function handleTestConnection(): Promise<{ success: boolean; error?: string }> {
  try {
    // 确保使用最新的设置
    const settings = settingsService.getSettings()
    translationService.setEngine(settings.translationEngine)
    const success = await translationService.testConnection()
    return { success }
  } catch (error) {
    console.error('Test connection error:', error)
    return { success: false, error: String(error) }
  }
}

// Helper to send events to renderer
export function sendToRenderer(channel: string, ...args: unknown[]): void {
  const windows = BrowserWindow.getAllWindows()
  windows.forEach(window => {
    window.webContents.send(channel, ...args)
  })
}

// Word lookup handlers
async function handleLookupWord(
  _event: Electron.IpcMainInvokeEvent,
  request: WordLookupRequest
): Promise<{ success: boolean; explanation?: string; error?: string }> {
  return wordLookupService.lookup(request)
}

// Notebook handlers
async function handleGetNotebookEntries(): Promise<NotebookEntry[]> {
  return notebookService.getAllEntries()
}

async function handleSaveNotebookEntry(
  _event: Electron.IpcMainInvokeEvent,
  entry: Omit<NotebookEntry, 'id' | 'createdAt'>
): Promise<NotebookEntry> {
  return notebookService.saveEntry(entry)
}

async function handleDeleteNotebookEntry(
  _event: Electron.IpcMainInvokeEvent,
  id: string
): Promise<{ success: boolean }> {
  try {
    notebookService.deleteEntry(id)
    return { success: true }
  } catch (error) {
    console.error('Delete notebook entry error:', error)
    return { success: false }
  }
}

// Bookmark handlers
async function handleGetBookBookmarks(
  _event: Electron.IpcMainInvokeEvent,
  bookId: string
): Promise<Bookmark[]> {
  return bookmarkService.getBookBookmarks(bookId)
}

async function handleAddBookmark(
  _event: Electron.IpcMainInvokeEvent,
  bookmark: Omit<Bookmark, 'id' | 'createdAt'>
): Promise<Bookmark> {
  return bookmarkService.addBookmark(bookmark)
}

async function handleDeleteBookmark(
  _event: Electron.IpcMainInvokeEvent,
  bookId: string,
  bookmarkId: string
): Promise<{ success: boolean }> {
  try {
    bookmarkService.deleteBookmark(bookId, bookmarkId)
    return { success: true }
  } catch (error) {
    console.error('Delete bookmark error:', error)
    return { success: false }
  }
}

async function handleHasBookmark(
  _event: Electron.IpcMainInvokeEvent,
  bookId: string,
  chapterId: string,
  sentenceId: string
): Promise<boolean> {
  return bookmarkService.hasBookmark(bookId, chapterId, sentenceId)
}

// Chapter guide handlers
async function handleGenerateChapterGuide(
  _event: Electron.IpcMainInvokeEvent,
  bookId: string,
  chapterId: string,
  chapterTitle: string,
  content: string,
  targetLanguage: string,
  forceRegenerate = false
): Promise<{ success: boolean; guide?: string; error?: string }> {
  return chapterGuideService.generateGuide(bookId, chapterId, chapterTitle, content, targetLanguage, forceRegenerate)
}

async function handleGetCachedGuide(
  _event: Electron.IpcMainInvokeEvent,
  bookId: string,
  chapterId: string
): Promise<string | null> {
  return chapterGuideService.getCachedGuide(bookId, chapterId)
}

// Speed reading handlers
async function handleGenerateSpeedSummary(
  _event: Electron.IpcMainInvokeEvent,
  bookId: string,
  chapterId: string,
  chapterTitle: string,
  content: string,
  targetLanguage: string,
  forceRegenerate = false
): Promise<{ success: boolean; summary?: string; error?: string }> {
  return speedReadingService.generateSummary(bookId, chapterId, chapterTitle, content, targetLanguage, forceRegenerate)
}

async function handleGetCachedSummary(
  _event: Electron.IpcMainInvokeEvent,
  bookId: string,
  chapterId: string
): Promise<string | null> {
  return speedReadingService.getCachedSummary(bookId, chapterId)
}

// Ollama models handler
async function handleGetOllamaModels(
  _event: Electron.IpcMainInvokeEvent,
  baseUrl?: string
): Promise<{ name: string; size: number }[]> {
  return OllamaEngine.getModels(baseUrl || 'http://127.0.0.1:11434')
}

// Cloud service handlers
async function handleGetDeviceId(): Promise<string> {
  return cloudService.getDeviceId()
}

async function handleGetCloudQuota(): Promise<{ quota: number; totalUsed: number } | null> {
  return cloudService.getQuota()
}

async function handleCreatePaymentOrder(
  _event: Electron.IpcMainInvokeEvent,
  amount: number
): Promise<{ success: boolean; orderId?: string; qrcode?: string; error?: string }> {
  return cloudService.createPaymentOrder(amount)
}

async function handleCheckPaymentStatus(
  _event: Electron.IpcMainInvokeEvent,
  orderId: string
): Promise<{ status: 'pending' | 'paid' | 'expired' }> {
  const status = await cloudService.checkPaymentStatus(orderId)
  return { status }
}
