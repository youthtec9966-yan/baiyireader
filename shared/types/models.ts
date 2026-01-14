// Book model
export interface Book {
  id: string
  title: string
  author: string
  coverPath: string | null
  filePath: string
  importedAt: string // ISO date string
  lastReadAt: string | null
  lastChapterId: string | null
}

// Chapter content
export interface ChapterContent {
  id: string
  title: string
  paragraphs: Paragraph[]
}

// A sentence within a paragraph
export interface Sentence {
  id: string
  content: string
}

export interface Paragraph {
  id: string
  type: 'text' | 'heading' | 'image'
  content: string
  sentences?: Sentence[] // Split sentences for text paragraphs
  level?: number // for headings (1-6)
  imageSrc?: string // for images
}

// Translation record
export interface TranslationRecord {
  id: string
  bookId: string
  chapterId: string
  paragraphId: string
  originalText: string
  translatedText: string
  targetLanguage: string
  translatedAt: string // ISO date string
  engineType: TranslationEngineType
}

// Translation engine types
export type TranslationEngineType = 'deepseek' | 'qwen' | 'openai' | 'ollama'

// Translation engine configuration
export interface TranslationEngineConfig {
  type: TranslationEngineType
  apiKey?: string
  baseUrl?: string
  model?: string
}

// App settings
export interface AppSettings {
  translationEngine: TranslationEngineConfig
  targetLanguage: string
  fontSize: {
    original: number
    translated: number
  }
  theme: 'light' | 'dark'
}

// Table of contents
export interface TOCItem {
  id: string
  title: string
  href: string
  children?: TOCItem[]
}

// Paragraph mapping for synchronized highlighting
export interface ParagraphMapping {
  id: string
  bookId: string
  chapterId: string
  originalParagraphId: string
  translatedParagraphId: string
  sentenceMappings?: SentenceMapping[]
}

export interface SentenceMapping {
  originalStart: number
  originalEnd: number
  translatedStart: number
  translatedEnd: number
}

// Translation request/response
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

// Text selection for highlighting
export interface TextSelection {
  paragraphId: string
  startOffset: number
  endOffset: number
  side: 'original' | 'translated'
}

// Default settings
export const DEFAULT_SETTINGS: AppSettings = {
  translationEngine: {
    type: 'deepseek',
    apiKey: '',
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-chat'
  },
  targetLanguage: 'zh-CN',
  fontSize: {
    original: 16,
    translated: 16
  },
  theme: 'light'
}

// Supported languages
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

export type SupportedLanguage = typeof SUPPORTED_LANGUAGES[number]['code']
