import { contextBridge, ipcRenderer } from 'electron'

// IPC Channel constants
const IPC_CHANNELS = {
  IMPORT_EPUB: 'file:import-epub',
  DELETE_BOOK: 'file:delete-book',
  GET_ALL_BOOKS: 'book:get-all',
  GET_BOOK: 'book:get',
  UPDATE_BOOK: 'book:update',
  GET_CHAPTER: 'epub:get-chapter',
  GET_TOC: 'epub:get-toc',
  TRANSLATE: 'translation:translate',
  GET_CACHED_TRANSLATION: 'translation:get-cached',
  GET_CHAPTER_TRANSLATIONS: 'translation:get-chapter',
  DELETE_TRANSLATION_CACHE: 'translation:delete-cache',
  LOOKUP_WORD: 'lookup:word',
  GET_NOTEBOOK_ENTRIES: 'notebook:get-all',
  SAVE_NOTEBOOK_ENTRY: 'notebook:save',
  DELETE_NOTEBOOK_ENTRY: 'notebook:delete',
  GET_BOOK_BOOKMARKS: 'bookmark:get-book',
  ADD_BOOKMARK: 'bookmark:add',
  DELETE_BOOKMARK: 'bookmark:delete',
  HAS_BOOKMARK: 'bookmark:has',
  GENERATE_CHAPTER_GUIDE: 'guide:generate',
  GET_CACHED_GUIDE: 'guide:get-cached',
  GENERATE_SPEED_SUMMARY: 'speed:generate',
  GET_CACHED_SUMMARY: 'speed:get-cached',
  SPEED_PROGRESS: 'speed:progress',
  GET_SETTINGS: 'settings:get',
  SAVE_SETTINGS: 'settings:save',
  TEST_CONNECTION: 'settings:test-connection',
  GET_OLLAMA_MODELS: 'settings:get-ollama-models',
  GET_DEVICE_ID: 'cloud:get-device-id',
  GET_CLOUD_QUOTA: 'cloud:get-quota',
  CREATE_PAYMENT_ORDER: 'cloud:create-payment',
  CHECK_PAYMENT_STATUS: 'cloud:check-payment',
  TRANSLATION_PROGRESS: 'translation:progress',
} as const

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // File operations
  importEpub: () => ipcRenderer.invoke(IPC_CHANNELS.IMPORT_EPUB),
  deleteBook: (bookId: string) => ipcRenderer.invoke(IPC_CHANNELS.DELETE_BOOK, bookId),
  
  // Book operations
  getAllBooks: () => ipcRenderer.invoke(IPC_CHANNELS.GET_ALL_BOOKS),
  getBook: (bookId: string) => ipcRenderer.invoke(IPC_CHANNELS.GET_BOOK, bookId),
  updateBook: (book: unknown) => ipcRenderer.invoke(IPC_CHANNELS.UPDATE_BOOK, book),
  
  // EPUB operations
  getChapter: (bookId: string, chapterId: string) => 
    ipcRenderer.invoke(IPC_CHANNELS.GET_CHAPTER, bookId, chapterId),
  getToc: (bookId: string) => ipcRenderer.invoke(IPC_CHANNELS.GET_TOC, bookId),
  
  // Translation operations
  translate: (request: unknown) => ipcRenderer.invoke(IPC_CHANNELS.TRANSLATE, request),
  getCachedTranslation: (bookId: string, chapterId: string, paragraphId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.GET_CACHED_TRANSLATION, bookId, chapterId, paragraphId),
  getChapterTranslations: (bookId: string, chapterId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.GET_CHAPTER_TRANSLATIONS, bookId, chapterId),
  deleteTranslationCache: (bookId: string, chapterId: string, paragraphId: string, targetLanguage?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.DELETE_TRANSLATION_CACHE, bookId, chapterId, paragraphId, targetLanguage),
  
  // Word lookup operations
  lookupWord: (request: unknown) => ipcRenderer.invoke(IPC_CHANNELS.LOOKUP_WORD, request),
  
  // Notebook operations
  getNotebookEntries: () => ipcRenderer.invoke(IPC_CHANNELS.GET_NOTEBOOK_ENTRIES),
  saveNotebookEntry: (entry: unknown) => ipcRenderer.invoke(IPC_CHANNELS.SAVE_NOTEBOOK_ENTRY, entry),
  deleteNotebookEntry: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.DELETE_NOTEBOOK_ENTRY, id),
  
  // Bookmark operations
  getBookBookmarks: (bookId: string) => ipcRenderer.invoke(IPC_CHANNELS.GET_BOOK_BOOKMARKS, bookId),
  addBookmark: (bookmark: unknown) => ipcRenderer.invoke(IPC_CHANNELS.ADD_BOOKMARK, bookmark),
  deleteBookmark: (bookId: string, bookmarkId: string) => ipcRenderer.invoke(IPC_CHANNELS.DELETE_BOOKMARK, bookId, bookmarkId),
  hasBookmark: (bookId: string, chapterId: string, sentenceId: string) => ipcRenderer.invoke(IPC_CHANNELS.HAS_BOOKMARK, bookId, chapterId, sentenceId),
  
  // Chapter guide operations
  generateChapterGuide: (bookId: string, chapterId: string, chapterTitle: string, content: string, targetLanguage: string, forceRegenerate?: boolean) => 
    ipcRenderer.invoke(IPC_CHANNELS.GENERATE_CHAPTER_GUIDE, bookId, chapterId, chapterTitle, content, targetLanguage, forceRegenerate || false),
  getCachedGuide: (bookId: string, chapterId: string) => 
    ipcRenderer.invoke(IPC_CHANNELS.GET_CACHED_GUIDE, bookId, chapterId),
  
  // Speed reading operations
  generateSpeedSummary: (bookId: string, chapterId: string, chapterTitle: string, content: string, targetLanguage: string, forceRegenerate?: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.GENERATE_SPEED_SUMMARY, bookId, chapterId, chapterTitle, content, targetLanguage, forceRegenerate || false),
  getCachedSummary: (bookId: string, chapterId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.GET_CACHED_SUMMARY, bookId, chapterId),
  
  // Settings operations
  getSettings: () => ipcRenderer.invoke(IPC_CHANNELS.GET_SETTINGS),
  saveSettings: (settings: unknown) => ipcRenderer.invoke(IPC_CHANNELS.SAVE_SETTINGS, settings),
  testConnection: () => ipcRenderer.invoke(IPC_CHANNELS.TEST_CONNECTION),
  getOllamaModels: (baseUrl?: string) => ipcRenderer.invoke(IPC_CHANNELS.GET_OLLAMA_MODELS, baseUrl),
  
  // Cloud service operations
  getDeviceId: () => ipcRenderer.invoke(IPC_CHANNELS.GET_DEVICE_ID),
  getCloudQuota: () => ipcRenderer.invoke(IPC_CHANNELS.GET_CLOUD_QUOTA),
  createPaymentOrder: (amount: number) => ipcRenderer.invoke(IPC_CHANNELS.CREATE_PAYMENT_ORDER, amount),
  checkPaymentStatus: (orderId: string) => ipcRenderer.invoke(IPC_CHANNELS.CHECK_PAYMENT_STATUS, orderId),
  
  // Event listeners
  onTranslationProgress: (callback: (progress: unknown) => void) => {
    ipcRenderer.on(IPC_CHANNELS.TRANSLATION_PROGRESS, (_event, progress) => callback(progress))
  },
  removeTranslationProgressListener: () => {
    ipcRenderer.removeAllListeners(IPC_CHANNELS.TRANSLATION_PROGRESS)
  },
  onSpeedProgress: (callback: (progress: unknown) => void) => {
    ipcRenderer.on(IPC_CHANNELS.SPEED_PROGRESS, (_event, progress) => callback(progress))
  },
  removeSpeedProgressListener: () => {
    ipcRenderer.removeAllListeners(IPC_CHANNELS.SPEED_PROGRESS)
  }
})
