// UI Language definitions
export type UILanguage = 'en' | 'zh-CN' | 'zh-TW' | 'ja' | 'ko' | 'fr' | 'de' | 'es' | 'ru'

export const UI_LANGUAGES: { code: UILanguage; name: string; nativeName: string }[] = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'zh-CN', name: 'Simplified Chinese', nativeName: '简体中文' },
  { code: 'zh-TW', name: 'Traditional Chinese', nativeName: '繁體中文' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語' },
  { code: 'ko', name: 'Korean', nativeName: '한국어' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'de', name: 'German', nativeName: 'Deutsch' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский' },
]

export interface Translations {
  // App
  appName: string
  backToBookshelf: string
  back: string
  retranslate: string
  settings: string

  // Bookshelf
  myBookshelf: string
  importBook: string
  emptyBookshelf: string
  emptyBookshelfHint: string
  deleteBook: string
  confirmDelete: string
  cancel: string
  delete: string
  
  // Reading
  original: string
  translation: string
  translating: string
  retranslating: string
  retranslateSentence: string
  translated: string
  sentences: string
  toc: string
  tocTitle: string
  noToc: string
  prevChapter: string
  nextChapter: string
  loading: string
  selectBook: string
  doubleClickToSpeak: string
  
  // Settings
  settingsTitle: string
  translationEngine: string
  selectEngine: string
  apiKey: string
  apiKeyPlaceholder: string
  apiUrl: string
  modelName: string
  testConnection: string
  testing: string
  connectionSuccess: string
  connectionFailed: string
  targetLanguage: string
  uiLanguage: string
  fontSize: string
  originalFont: string
  translatedFont: string
  saveSettings: string
  
  // Word lookup
  wordLookup: string
  contextSentence: string
  lookingUp: string
  saveToNotebook: string
  savedToNotebook: string
  close: string
  excerpt: string
  excerptToNotebook: string
  pronounce: string
  
  // Notebook
  notebook: string
  emptyNotebook: string
  emptyNotebookHint: string
  books: string
  notesCount: string
  export: string
  exportAll: string
  exportSuccess: string
  allNotes: string
  unknownChapter: string
  excerptLabel: string
  contextLabel: string
  explanationLabel: string
  exportTime: string
  
  // Engine descriptions
  deepseekDesc: string
  qwenDesc: string
  openaiDesc: string
  ollamaDesc: string
  
  // Ollama
  refreshModels: string
  noModelsFound: string
  loadingModels: string
  modelNamePlaceholder: string
  
  // Translation errors
  translationError: string
  errorSuggestions: string
  currentEngine: string
  goToSettings: string
  retryTranslation: string
  errorOllamaNotRunning: string
  errorConnectionFailed: string
  errorInvalidApiKey: string
  errorQuotaExceeded: string
  errorModelNotFound: string
  errorTimeout: string
  errorServerError: string
  errorTranslationFailed: string
  errorSuggestionStartOllama: string
  errorSuggestionCheckOllamaUrl: string
  errorSuggestionCheckFirewall: string
  errorSuggestionCheckNetwork: string
  errorSuggestionCheckUrl: string
  errorSuggestionCheckApiKey: string
  errorSuggestionRegenerateKey: string
  errorSuggestionWaitRetry: string
  errorSuggestionCheckQuota: string
  errorSuggestionUpgradePlan: string
  errorSuggestionCheckModel: string
  errorSuggestionPullModel: string
  errorSuggestionSelectModel: string
  errorSuggestionRetryLater: string
  errorSuggestionCheckStatus: string
  errorSuggestionCheckSettings: string
  
  // TTS
  ttsVoice: string
  ttsAutoDetect: string
  ttsTestVoice: string
  ttsTestText: string
  pauseSpeech: string
  resumeSpeech: string
  stopSpeech: string
  
  // Bookmarks
  bookmarks: string
  addBookmark: string
  removeBookmark: string
  noBookmarks: string
  noBookmarksHint: string
  bookmarkAdded: string
  bookmarkRemoved: string
  goToBookmark: string
  
  // AI Guide
  aiGuide: string
  generatingGuide: string
  guideError: string
  closeGuide: string
  regenerateGuide: string
  
  // Speed Reading
  speedReading: string
  speedReadingOn: string
  speedReadingOff: string
  generatingSummary: string
  summaryError: string
  processingChunk: string
  
  // Cloud service
  cloudService: string
  cloudServiceDesc: string
  normalMode: string
  advancedMode: string
  advancedModeDesc: string
  remainingQuota: string
  totalUsed: string
  characters: string
  recharge: string
  rechargeTip: string
  quotaLow: string
  quotaExhausted: string
  connectingCloud: string
  cloudConnected: string
  cloudDisconnected: string
  switchToAdvanced: string
  switchToNormal: string
  
  // Support & Contact
  supportDeveloper: string
  supportDesc: string
  wechatPay: string
  alipay: string
  contactInfo: string
  qqContact: string
  apiSettings: string
}
