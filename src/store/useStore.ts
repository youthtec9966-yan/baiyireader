import { create } from 'zustand'
import { Book, AppSettings, ChapterContent, TOCItem, DEFAULT_SETTINGS } from '../types'
import { UILanguage, getTranslations, detectSystemLanguage, Translations } from '../i18n'

type View = 'bookshelf' | 'reading' | 'settings' | 'notebook'

interface AppState {
  // View state
  currentView: View
  previousView: View | null  // 记住进入设置前的视图
  setCurrentView: (view: View) => void
  goBack: () => void  // 返回上一个视图
  
  // UI Language
  uiLanguage: UILanguage
  setUILanguage: (lang: UILanguage) => void
  t: Translations
  
  // Books state
  books: Book[]
  setBooks: (books: Book[]) => void
  addBook: (book: Book) => void
  removeBook: (bookId: string) => void
  
  // Current book state
  selectedBook: Book | null
  setSelectedBook: (book: Book | null) => void
  
  // Chapter state
  currentChapter: ChapterContent | null
  setCurrentChapter: (chapter: ChapterContent | null) => void
  
  // TOC state
  toc: TOCItem[]
  setToc: (toc: TOCItem[]) => void
  showToc: boolean
  setShowToc: (show: boolean) => void
  
  // Translations state
  translations: Record<string, string>
  translationVersion: number
  setTranslation: (paragraphId: string, text: string) => void
  clearTranslations: () => void
  retriggerTranslation: () => void
  translationTrigger: number
  
  // Settings state
  settings: AppSettings
  setSettings: (settings: AppSettings) => void
  
  // Loading state
  isLoading: boolean
  setIsLoading: (loading: boolean) => void
  loadingMessage: string
  setLoadingMessage: (message: string) => void
  
  // Error state
  error: string | null
  setError: (error: string | null) => void
}

export const useStore = create<AppState>((set, get) => ({
  // View state
  currentView: 'bookshelf',
  previousView: null,
  setCurrentView: (view) => set((state) => ({ 
    currentView: view,
    // 进入设置或笔记本时记住当前视图
    previousView: (view === 'settings' || view === 'notebook') ? state.currentView : state.previousView
  })),
  goBack: () => {
    const { previousView } = get()
    set({ currentView: previousView || 'bookshelf', previousView: null })
  },
  
  // UI Language - detect system language on init
  uiLanguage: detectSystemLanguage(),
  t: getTranslations(detectSystemLanguage()),
  setUILanguage: (lang) => set({ uiLanguage: lang, t: getTranslations(lang) }),
  
  // Books state
  books: [],
  setBooks: (books) => set({ books }),
  addBook: (book) => set((state) => ({ books: [book, ...state.books] })),
  removeBook: (bookId) => set((state) => ({ 
    books: state.books.filter(b => b.id !== bookId) 
  })),
  
  // Current book state
  selectedBook: null,
  setSelectedBook: (book) => set({ selectedBook: book }),
  
  // Chapter state
  currentChapter: null,
  setCurrentChapter: (chapter) => set({ currentChapter: chapter }),
  
  // TOC state
  toc: [],
  setToc: (toc) => set({ toc }),
  showToc: false,
  setShowToc: (show) => set({ showToc: show }),
  
  // Translations state
  translations: {} as Record<string, string>,
  translationVersion: 0,
  setTranslation: (paragraphId, text) => set((state) => ({
    translations: { ...state.translations, [paragraphId]: text },
    translationVersion: state.translationVersion + 1
  })),
  clearTranslations: () => set({ translations: {}, translationVersion: 0 }),
  translationTrigger: 0,
  retriggerTranslation: () => set((state) => ({ translationTrigger: state.translationTrigger + 1 })),
  
  // Settings state
  settings: DEFAULT_SETTINGS,
  setSettings: (settings) => set({ settings }),
  
  // Loading state
  isLoading: false,
  setIsLoading: (loading) => set({ isLoading: loading }),
  loadingMessage: '',
  setLoadingMessage: (message) => set({ loadingMessage: message }),
  
  // Error state
  error: null,
  setError: (error) => set({ error }),
}))
