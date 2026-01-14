// Re-export shared types for renderer process
export interface Book {
  id: string
  title: string
  author: string
  coverPath: string | null
  filePath: string
  importedAt: string
  lastReadAt: string | null
  lastChapterId: string | null
  lastSentenceId: string | null  // 上次阅读的句子位置
}

export interface ChapterContent {
  id: string
  title: string
  paragraphs: Paragraph[]
}

export interface Sentence {
  id: string
  content: string
}

export interface Paragraph {
  id: string
  type: 'text' | 'heading' | 'image'
  content: string
  sentences?: Sentence[]
  level?: number
  imageSrc?: string
}

export interface TranslationRecord {
  id: string
  bookId: string
  chapterId: string
  paragraphId: string
  originalText: string
  translatedText: string
  targetLanguage: string
  translatedAt: string
  engineType: TranslationEngineType
}

export type TranslationEngineType = 'cloud' | 'deepseek' | 'qwen' | 'openai' | 'ollama'

export interface TranslationEngineConfig {
  type: TranslationEngineType
  apiKey?: string
  baseUrl?: string
  model?: string
}

// 云服务账户信息
export interface CloudServiceAccount {
  deviceId: string
  quota: number  // 剩余额度（字符数）
  totalUsed: number  // 累计使用
  lastSyncAt: string  // 最后同步时间
}

export interface AppSettings {
  translationEngine: TranslationEngineConfig
  targetLanguage: string
  fontSize: {
    original: number
    translated: number
  }
  theme: 'light' | 'dark'
  cloudService?: CloudServiceAccount
  useAdvancedMode?: boolean
}

export interface TOCItem {
  id: string
  title: string
  href: string
  children?: TOCItem[]
}

export interface TranslationRequest {
  bookId: string
  chapterId: string
  paragraphId: string
  text: string
  targetLanguage: string
}

export interface TranslationResult {
  success: boolean
  translatedText?: string
  error?: string
}

export const SUPPORTED_LANGUAGES = [
  { code: 'zh-CN', name: '简体中文' },
  { code: 'zh-TW', name: '繁體中文' },
  { code: 'en', name: 'English' },
  { code: 'ja', name: '日本語' },
  { code: 'ko', name: '한국어' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
  { code: 'es', name: 'Español' },
  { code: 'ru', name: 'Русский' },
] as const

export const DEFAULT_SETTINGS: AppSettings = {
  translationEngine: {
    type: 'deepseek',  // 默认使用 DeepSeek（用户自己配置）
    apiKey: '',
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-chat'
  },
  targetLanguage: 'zh-CN',
  fontSize: {
    original: 16,
    translated: 16
  },
  theme: 'light',
  useAdvancedMode: true  // 默认高级模式（AI接口设置）
}

export interface WordLookupRequest {
  word: string
  sentence: string
  sourceLanguage?: string
}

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

// Electron API type definitions
declare global {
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
    deleteTranslationCache: (bookId: string, chapterId: string, paragraphId: string, targetLanguage?: string) => Promise<{ success: boolean }>
    
    // Word lookup operations
    lookupWord: (request: WordLookupRequest) => Promise<{ success: boolean; explanation?: string; error?: string }>
    
    // Notebook operations
    getNotebookEntries: () => Promise<NotebookEntry[]>
    saveNotebookEntry: (entry: Omit<NotebookEntry, 'id' | 'createdAt'>) => Promise<NotebookEntry>
    deleteNotebookEntry: (id: string) => Promise<{ success: boolean }>
    
    // Bookmark operations
    getBookBookmarks: (bookId: string) => Promise<Bookmark[]>
    addBookmark: (bookmark: Omit<Bookmark, 'id' | 'createdAt'>) => Promise<Bookmark>
    deleteBookmark: (bookId: string, bookmarkId: string) => Promise<{ success: boolean }>
    hasBookmark: (bookId: string, chapterId: string, sentenceId: string) => Promise<boolean>
    
    // Chapter guide operations
    generateChapterGuide: (bookId: string, chapterId: string, chapterTitle: string, content: string, targetLanguage: string, forceRegenerate?: boolean) => Promise<{ success: boolean; guide?: string; error?: string }>
    getCachedGuide: (bookId: string, chapterId: string) => Promise<string | null>
    
    // Speed reading operations
    generateSpeedSummary: (bookId: string, chapterId: string, chapterTitle: string, content: string, targetLanguage: string, forceRegenerate?: boolean) => Promise<{ success: boolean; summary?: string; error?: string }>
    getCachedSummary: (bookId: string, chapterId: string) => Promise<string | null>
    
    // Settings operations
    getSettings: () => Promise<AppSettings>
    saveSettings: (settings: AppSettings) => Promise<{ success: boolean }>
    testConnection: () => Promise<{ success: boolean; error?: string }>
    getOllamaModels: (baseUrl?: string) => Promise<{ name: string; size: number }[]>
    
    // Cloud service operations
    getDeviceId: () => Promise<string>
    getCloudQuota: () => Promise<{ quota: number; totalUsed: number } | null>
    createPaymentOrder: (amount: number) => Promise<{ success: boolean; orderId?: string; qrcode?: string; error?: string }>
    checkPaymentStatus: (orderId: string) => Promise<{ status: 'pending' | 'paid' | 'expired' }>
    
    // Event listeners
    onTranslationProgress: (callback: (progress: unknown) => void) => void
    removeTranslationProgressListener: () => void
    onSpeedProgress: (callback: (progress: SpeedProgressEvent) => void) => void
    removeSpeedProgressListener: () => void
  }

  // 速读进度事件
  interface SpeedProgressEvent {
    bookId: string
    chapterId: string
    current: number
    total: number
    partialSummary: string
  }
  
  interface Window {
    electronAPI: ElectronAPI
  }
}
