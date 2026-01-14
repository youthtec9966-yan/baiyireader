// IPC Channel constants - shared between main and renderer
export const IPC_CHANNELS = {
  // File operations
  IMPORT_EPUB: 'file:import-epub',
  DELETE_BOOK: 'file:delete-book',
  
  // Book operations
  GET_ALL_BOOKS: 'book:get-all',
  GET_BOOK: 'book:get',
  UPDATE_BOOK: 'book:update',
  
  // EPUB operations
  GET_CHAPTER: 'epub:get-chapter',
  GET_TOC: 'epub:get-toc',
  GET_BOOK_CONTENT: 'epub:get-content',
  
  // Translation operations
  TRANSLATE: 'translation:translate',
  GET_CACHED_TRANSLATION: 'translation:get-cached',
  GET_CHAPTER_TRANSLATIONS: 'translation:get-chapter',
  DELETE_TRANSLATION_CACHE: 'translation:delete-cache',
  
  // Word lookup operations
  LOOKUP_WORD: 'lookup:word',
  
  // Notebook operations
  GET_NOTEBOOK_ENTRIES: 'notebook:get-all',
  SAVE_NOTEBOOK_ENTRY: 'notebook:save',
  DELETE_NOTEBOOK_ENTRY: 'notebook:delete',
  
  // Bookmark operations
  GET_BOOK_BOOKMARKS: 'bookmark:get-book',
  ADD_BOOKMARK: 'bookmark:add',
  DELETE_BOOKMARK: 'bookmark:delete',
  HAS_BOOKMARK: 'bookmark:has',
  
  // Chapter guide operations
  GENERATE_CHAPTER_GUIDE: 'guide:generate',
  GET_CACHED_GUIDE: 'guide:get-cached',
  
  // Speed reading operations
  GENERATE_SPEED_SUMMARY: 'speed:generate',
  GET_CACHED_SUMMARY: 'speed:get-cached',
  SPEED_PROGRESS: 'speed:progress',
  
  // Settings operations
  GET_SETTINGS: 'settings:get',
  SAVE_SETTINGS: 'settings:save',
  TEST_CONNECTION: 'settings:test-connection',
  GET_OLLAMA_MODELS: 'settings:get-ollama-models',
  
  // Cloud service operations
  GET_DEVICE_ID: 'cloud:get-device-id',
  GET_CLOUD_QUOTA: 'cloud:get-quota',
  CREATE_PAYMENT_ORDER: 'cloud:create-payment',
  CHECK_PAYMENT_STATUS: 'cloud:check-payment',
  
  // Events (main -> renderer)
  TRANSLATION_PROGRESS: 'translation:progress',
} as const

export type IPCChannel = typeof IPC_CHANNELS[keyof typeof IPC_CHANNELS]
