// IPC Channel constants
export const IPC_CHANNELS = {
  // File operations
  IMPORT_EPUB: 'file:import-epub',
  DELETE_BOOK: 'file:delete-book',
  
  // Book operations
  GET_ALL_BOOKS: 'book:get-all',
  GET_BOOK: 'book:get',
  
  // EPUB operations
  GET_CHAPTER: 'epub:get-chapter',
  GET_TOC: 'epub:get-toc',
  
  // Translation operations
  TRANSLATE: 'translation:translate',
  GET_CACHED_TRANSLATION: 'translation:get-cached',
  GET_CHAPTER_TRANSLATIONS: 'translation:get-chapter',
  
  // Settings operations
  GET_SETTINGS: 'settings:get',
  SAVE_SETTINGS: 'settings:save',
  TEST_CONNECTION: 'settings:test-connection',
  
  // Events
  TRANSLATION_PROGRESS: 'translation:progress',
} as const

export type IPCChannel = typeof IPC_CHANNELS[keyof typeof IPC_CHANNELS]

// Re-export models
export * from './models'
