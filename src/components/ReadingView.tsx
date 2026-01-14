import { useEffect, useRef, useState, useCallback } from 'react'
import ReactMarkdown from 'react-markdown'
import { useStore } from '../store/useStore'
import { ChapterContent, TOCItem, TranslationRequest, Paragraph, Sentence, Bookmark } from '../types'
import { TOCSidebar } from './TOCSidebar'
import { WordLookupModal } from './WordLookupModal'
import { TranslationErrorModal } from './TranslationErrorModal'

// 检测文本语言（简单判断）
const detectLanguage = (text: string): string => {
  // 检测中文
  if (/[\u4e00-\u9fa5]/.test(text)) {
    return 'zh-CN'
  }
  // 检测日文
  if (/[\u3040-\u309f\u30a0-\u30ff]/.test(text)) {
    return 'ja-JP'
  }
  // 检测韩文
  if (/[\uac00-\ud7af]/.test(text)) {
    return 'ko-KR'
  }
  // 默认英文
  return 'en-US'
}

// 获取选中文本所在的句子
const getSelectedSentence = (): string => {
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0) return ''
  
  const range = selection.getRangeAt(0)
  let container = range.commonAncestorContainer
  
  // 向上查找到段落或句子容器
  while (container && container.nodeType !== Node.ELEMENT_NODE) {
    container = container.parentNode as Node
  }
  
  // 尝试获取整个段落的文本
  if (container) {
    const element = container as HTMLElement
    const paragraph = element.closest('p') || element.closest('span')
    if (paragraph) {
      return paragraph.textContent || ''
    }
  }
  
  return selection.toString()
}

export function ReadingView() {
  const {
    selectedBook,
    currentChapter,
    setCurrentChapter,
    toc,
    setToc,
    showToc,
    setShowToc,
    settings,
    setIsLoading,
    setLoadingMessage,
    setError,
    translationTrigger,
    t
  } = useStore()

  const leftColumnRef = useRef<HTMLDivElement>(null)
  const rightColumnRef = useRef<HTMLDivElement>(null)
  const [isScrolling, setIsScrolling] = useState(false)
  const [highlightedSentence, setHighlightedSentence] = useState<string | null>(null)
  const [speakingSentenceId, setSpeakingSentenceId] = useState<string | null>(null)
  const [isSpeechPaused, setIsSpeechPaused] = useState(false)
  const [currentSpeakingText, setCurrentSpeakingText] = useState<string>('')
  const [isTranslating, setIsTranslating] = useState(false)
  const abortControllerRef = useRef<AbortController | null>(null)
  
  // 用 useRef 存储翻译，用 useState 计数器强制刷新
  const translationsRef = useRef<Record<string, string>>({})
  const [, setUpdateCount] = useState(0)
  const [translatingSentenceId, setTranslatingSentenceId] = useState<string | null>(null)
  
  // 句子元素引用，用于锚点导航
  const sentenceRefsLeft = useRef<Map<string, HTMLSpanElement>>(new Map())
  const sentenceRefsRight = useRef<Map<string, HTMLSpanElement>>(new Map())
  
  // 划词查询状态
  const [contextMenu, setContextMenu] = useState<{ 
    x: number; 
    y: number; 
    word: string; 
    sentence: string;
    // 用于单句重新翻译
    sentenceId?: string;
    originalText?: string;
    isTranslationSide?: boolean;
  } | null>(null)
  const [lookupModal, setLookupModal] = useState<{ word: string; sentence: string; explanation: string; isLoading: boolean } | null>(null)
  const [retranslatingSentenceId, setRetranslatingSentenceId] = useState<string | null>(null)
  
  // 翻译错误状态
  const [translationError, setTranslationError] = useState<{ error: string; engineType: string } | null>(null)
  
  // 书签状态
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([])
  const [showBookmarks, setShowBookmarks] = useState(false)
  const [bookmarkToast, setBookmarkToast] = useState<string | null>(null)
  
  // AI 导读状态
  const [showGuide, setShowGuide] = useState(false)
  const [guideContent, setGuideContent] = useState<string | null>(null)
  const [isGeneratingGuide, setIsGeneratingGuide] = useState(false)
  const [guideError, setGuideError] = useState<string | null>(null)
  
  // 速读模式状态
  const [speedReadingMode, setSpeedReadingMode] = useState(false)
  const [speedSummary, setSpeedSummary] = useState<string | null>(null)
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false)
  const [summaryError, setSummaryError] = useState<string | null>(null)
  const [summaryProgress, setSummaryProgress] = useState<{ current: number; total: number } | null>(null)
  // 用于记录翻页时是否保持速读模式
  const keepSpeedReadingModeRef = useRef(false)
  
  // 强制更新函数
  const forceUpdate = useCallback(() => {
    setUpdateCount(c => c + 1)
  }, [])

  // Load TOC and first chapter on mount
  useEffect(() => {
    if (selectedBook) {
      loadToc()
      loadFirstChapter()
      loadBookmarks()
    }
    return () => {
      translationsRef.current = {}
      abortControllerRef.current?.abort()
    }
  }, [selectedBook])

  // 监听速读进度事件
  useEffect(() => {
    const handleSpeedProgress = (progress: { bookId: string; chapterId: string; current: number; total: number; partialSummary: string }) => {
      if (selectedBook?.id === progress.bookId && currentChapter?.id === progress.chapterId) {
        setSpeedSummary(progress.partialSummary)
        setSummaryProgress({ current: progress.current, total: progress.total })
      }
    }
    
    window.electronAPI.onSpeedProgress(handleSpeedProgress)
    
    return () => {
      window.electronAPI.removeSpeedProgressListener()
    }
  }, [selectedBook?.id, currentChapter?.id])

  // Translate sentences when chapter changes
  useEffect(() => {
    if (currentChapter) {
      translationsRef.current = {}
      sentenceRefsLeft.current.clear()
      sentenceRefsRight.current.clear()
      forceUpdate()
      
      // 清除速读相关状态
      setSpeedSummary(null)
      setSummaryError(null)
      setSummaryProgress(null)
      
      // 检查是否需要保持速读模式
      if (keepSpeedReadingModeRef.current) {
        // 保持速读模式，启动速读
        keepSpeedReadingModeRef.current = false
        generateSpeedSummary()
      } else {
        // 切换章节时重置为精读模式
        setSpeedReadingMode(false)
        translateChapterSentences()
      }
    }
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [currentChapter?.id])

  // 监听重新翻译触发器
  useEffect(() => {
    if (translationTrigger > 0 && currentChapter) {
      // 清除当前翻译
      translationsRef.current = {}
      forceUpdate()
      // 重新翻译
      translateChapterSentences(true) // 传入 true 表示强制重新翻译
    }
  }, [translationTrigger])

  // 右键菜单处理（通用，用于选中文本时的查词等）
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    // 如果事件已经被句子的右键菜单处理过，不再处理
    // 检查是否点击在句子元素上
    const target = e.target as HTMLElement
    const isSentenceElement = target.closest('span[class*="cursor-pointer"]')
    if (isSentenceElement) {
      // 句子元素有自己的右键菜单处理，不需要通用处理
      return
    }
    
    const selection = window.getSelection()
    const selectedText = selection?.toString().trim()
    
    if (selectedText && selectedText.length > 0) {
      e.preventDefault()
      const sentence = getSelectedSentence()
      setContextMenu({
        x: e.clientX,
        y: e.clientY,
        word: selectedText,
        sentence: sentence || selectedText
      })
    }
  }, [])

  // 点击其他地方关闭右键菜单
  useEffect(() => {
    const handleClick = () => setContextMenu(null)
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [])

  // 查词功能
  const handleLookupWord = async () => {
    if (!contextMenu) return
    
    setLookupModal({
      word: contextMenu.word,
      sentence: contextMenu.sentence,
      explanation: '',
      isLoading: true
    })
    setContextMenu(null)
    
    try {
      const result = await window.electronAPI.lookupWord({
        word: contextMenu.word,
        sentence: contextMenu.sentence
      }) as { success: boolean; explanation?: string; error?: string }
      
      if (result.success && result.explanation) {
        setLookupModal(prev => prev ? { ...prev, explanation: result.explanation!, isLoading: false } : null)
      } else {
        setLookupModal(prev => prev ? { ...prev, explanation: result.error || 'Lookup failed', isLoading: false } : null)
      }
    } catch (error) {
      setLookupModal(prev => prev ? { ...prev, explanation: String(error), isLoading: false } : null)
    }
  }

  // 摘抄到笔记本
  const [excerptSaved, setExcerptSaved] = useState(false)
  const handleExcerpt = async () => {
    if (!contextMenu || !selectedBook || !currentChapter) return
    
    try {
      // 构建来源信息
      const source = `📚 ${selectedBook.title}\n📖 ${currentChapter.title}`
      
      await window.electronAPI.saveNotebookEntry({
        word: t.excerpt,  // 标记为摘抄
        sentence: contextMenu.word,  // 选中的文本作为摘抄内容
        explanation: source,  // 来源信息
        bookId: selectedBook.id,
        bookTitle: selectedBook.title,
        chapterTitle: currentChapter.title
      })
      setExcerptSaved(true)
      setTimeout(() => {
        setExcerptSaved(false)
        setContextMenu(null)
      }, 1000)
    } catch (error) {
      console.error('Save excerpt error:', error)
      setContextMenu(null)
    }
  }

  // 保存到笔记本
  const handleSaveToNotebook = async () => {
    if (!lookupModal || !selectedBook || !currentChapter) return
    
    try {
      await window.electronAPI.saveNotebookEntry({
        word: lookupModal.word,
        sentence: lookupModal.sentence,
        explanation: lookupModal.explanation,
        bookId: selectedBook.id,
        bookTitle: selectedBook.title,
        chapterTitle: currentChapter.title
      })
    } catch (error) {
      console.error('Save to notebook error:', error)
    }
  }

  const loadToc = async () => {
    if (!selectedBook) return
    try {
      const tocData = await window.electronAPI.getToc(selectedBook.id) as TOCItem[]
      setToc(tocData)
    } catch (error) {
      console.error('Load TOC error:', error)
    }
  }

  // 加载书签
  const loadBookmarks = async () => {
    if (!selectedBook) return
    try {
      const bookmarkData = await window.electronAPI.getBookBookmarks(selectedBook.id) as Bookmark[]
      setBookmarks(bookmarkData)
    } catch (error) {
      console.error('Load bookmarks error:', error)
    }
  }

  // 添加书签
  const addBookmark = async (sentenceId: string, sentenceText: string) => {
    if (!selectedBook || !currentChapter) return
    
    try {
      const bookmark = await window.electronAPI.addBookmark({
        bookId: selectedBook.id,
        chapterId: currentChapter.id,
        chapterTitle: currentChapter.title,
        sentenceId,
        sentenceText: sentenceText.length > 100 ? sentenceText.substring(0, 100) + '...' : sentenceText
      }) as Bookmark
      
      setBookmarks(prev => [...prev, bookmark])
      setBookmarkToast(t.bookmarkAdded)
      setTimeout(() => setBookmarkToast(null), 2000)
    } catch (error) {
      console.error('Add bookmark error:', error)
    }
    setContextMenu(null)
  }

  // 删除书签
  const removeBookmark = async (bookmarkId: string) => {
    if (!selectedBook) return
    
    try {
      await window.electronAPI.deleteBookmark(selectedBook.id, bookmarkId)
      setBookmarks(prev => prev.filter(b => b.id !== bookmarkId))
      setBookmarkToast(t.bookmarkRemoved)
      setTimeout(() => setBookmarkToast(null), 2000)
    } catch (error) {
      console.error('Remove bookmark error:', error)
    }
  }

  // 跳转到书签
  const goToBookmark = async (bookmark: Bookmark) => {
    if (!selectedBook) return
    
    // 如果不在当前章节，先加载章节
    if (!currentChapter || currentChapter.id !== bookmark.chapterId) {
      await loadChapter(bookmark.chapterId)
      // 等待章节加载完成后再滚动
      setTimeout(() => scrollToSentence(bookmark.sentenceId), 500)
    } else {
      scrollToSentence(bookmark.sentenceId)
    }
    setShowBookmarks(false)
  }

  // 滚动到指定句子
  const scrollToSentence = (sentenceId: string) => {
    // 设置锚点导航标记
    isAnchorNavigatingRef.current = true
    
    // 高亮句子
    setHighlightedSentence(sentenceId)
    
    // 滚动左侧
    const leftElement = sentenceRefsLeft.current.get(sentenceId)
    if (leftElement && leftColumnRef.current) {
      const containerHeight = leftColumnRef.current.clientHeight
      const elementTop = leftElement.offsetTop
      const elementHeight = leftElement.clientHeight
      leftColumnRef.current.scrollTop = elementTop - containerHeight / 2 + elementHeight / 2
    }
    
    // 滚动右侧
    const rightElement = sentenceRefsRight.current.get(sentenceId)
    if (rightElement && rightColumnRef.current) {
      const containerHeight = rightColumnRef.current.clientHeight
      const elementTop = rightElement.offsetTop
      const elementHeight = rightElement.clientHeight
      rightColumnRef.current.scrollTop = elementTop - containerHeight / 2 + elementHeight / 2
    }
    
    setTimeout(() => {
      isAnchorNavigatingRef.current = false
    }, 100)
  }

  // 检查句子是否有书签
  const getSentenceBookmark = (sentenceId: string): Bookmark | undefined => {
    return bookmarks.find(b => b.chapterId === currentChapter?.id && b.sentenceId === sentenceId)
  }

  // AI 导读功能
  const generateGuide = async (forceRegenerate = false) => {
    if (!selectedBook || !currentChapter) return
    
    // 如果不是强制重新生成，先检查缓存
    if (!forceRegenerate) {
      const cached = await window.electronAPI.getCachedGuide(selectedBook.id, currentChapter.id)
      if (cached) {
        setGuideContent(cached)
        setShowGuide(true)
        return
      }
    }
    
    setIsGeneratingGuide(true)
    setGuideError(null)
    setGuideContent(null)  // 清除旧内容
    setShowGuide(true)
    
    // 收集章节内容
    const content = currentChapter.paragraphs
      .map(p => {
        if (p.type === 'text' && p.sentences) {
          return p.sentences.map(s => s.content).join(' ')
        }
        return p.content
      })
      .join('\n\n')
    
    try {
      const result = await window.electronAPI.generateChapterGuide(
        selectedBook.id,
        currentChapter.id,
        currentChapter.title,
        content,
        settings.targetLanguage,
        forceRegenerate  // 传递 forceRegenerate 参数
      )
      
      if (result.success && result.guide) {
        setGuideContent(result.guide)
      } else {
        setGuideError(result.error || t.guideError)
      }
    } catch (error) {
      setGuideError(String(error))
    } finally {
      setIsGeneratingGuide(false)
    }
  }

  // 速读模式：生成章节摘要
  const generateSpeedSummary = async (forceRegenerate = false) => {
    if (!selectedBook || !currentChapter) return
    
    // 如果不是强制重新生成，先检查缓存
    if (!forceRegenerate) {
      const cached = await window.electronAPI.getCachedSummary(selectedBook.id, currentChapter.id)
      if (cached) {
        setSpeedSummary(cached)
        setSummaryProgress(null)
        return
      }
    }
    
    setIsGeneratingSummary(true)
    setSummaryError(null)
    setSpeedSummary(null)
    setSummaryProgress(null)
    
    // 收集章节内容
    const content = currentChapter.paragraphs
      .map(p => {
        if (p.type === 'text' && p.sentences) {
          return p.sentences.map(s => s.content).join(' ')
        }
        return p.content
      })
      .join('\n\n')
    
    try {
      const result = await window.electronAPI.generateSpeedSummary(
        selectedBook.id,
        currentChapter.id,
        currentChapter.title,
        content,
        settings.targetLanguage,
        forceRegenerate
      )
      
      if (result.success && result.summary) {
        setSpeedSummary(result.summary)
        setSummaryProgress(null)
      } else {
        setSummaryError(result.error || t.summaryError)
      }
    } catch (error) {
      setSummaryError(String(error))
    } finally {
      setIsGeneratingSummary(false)
    }
  }

  // 切换速读模式
  const toggleSpeedReading = async () => {
    const newMode = !speedReadingMode
    setSpeedReadingMode(newMode)
    
    if (newMode && !speedSummary && !isGeneratingSummary) {
      // 开启速读模式时自动生成摘要
      await generateSpeedSummary()
    }
  }

  const loadFirstChapter = async () => {
    if (!selectedBook) return
    try {
      setIsLoading(true)
      setLoadingMessage('加载章节内容...')
      
      const chapterId = selectedBook.lastChapterId || '0'
      const chapter = await window.electronAPI.getChapter(selectedBook.id, chapterId) as ChapterContent
      
      if (chapter) {
        setCurrentChapter(chapter)
        // 恢复到上次阅读的位置
        if (selectedBook.lastSentenceId) {
          setTimeout(() => scrollToSentence(selectedBook.lastSentenceId!), 500)
        }
      }
    } catch (error) {
      setError('Failed to load chapter')
      console.error('Load chapter error:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const loadChapter = async (chapterId: string) => {
    if (!selectedBook) return
    
    abortControllerRef.current?.abort()
    
    // 如果当前是速读模式，标记需要保持速读模式
    if (speedReadingMode) {
      keepSpeedReadingModeRef.current = true
    }
    
    try {
      setIsLoading(true)
      setLoadingMessage('加载章节内容...')
      translationsRef.current = {}
      forceUpdate()
      
      const chapter = await window.electronAPI.getChapter(selectedBook.id, chapterId) as ChapterContent
      
      if (chapter) {
        setCurrentChapter(chapter)
        await window.electronAPI.updateBook({
          id: selectedBook.id,
          lastChapterId: chapterId,
          lastReadAt: new Date().toISOString()
        })
      }
    } catch (error) {
      setError('Failed to load chapter')
      console.error('Load chapter error:', error)
    } finally {
      setIsLoading(false)
      setShowToc(false)
    }
  }

  // 获取扁平化的章节列表（用于上一页/下一页导航）
  const getFlatChapterList = (items: TOCItem[]): TOCItem[] => {
    const result: TOCItem[] = []
    const traverse = (items: TOCItem[]) => {
      for (const item of items) {
        result.push(item)
        if (item.children) {
          traverse(item.children)
        }
      }
    }
    traverse(items)
    return result
  }

  // 上一章
  const goToPreviousChapter = () => {
    if (!currentChapter || toc.length === 0) return
    
    const flatChapters = getFlatChapterList(toc)
    const currentIndex = flatChapters.findIndex(ch => ch.id === currentChapter.id || ch.href === currentChapter.id)
    
    if (currentIndex > 0) {
      const prevChapter = flatChapters[currentIndex - 1]
      loadChapter(prevChapter.id || prevChapter.href)
    }
  }

  // 下一章
  const goToNextChapter = () => {
    if (!currentChapter || toc.length === 0) return
    
    const flatChapters = getFlatChapterList(toc)
    const currentIndex = flatChapters.findIndex(ch => ch.id === currentChapter.id || ch.href === currentChapter.id)
    
    if (currentIndex >= 0 && currentIndex < flatChapters.length - 1) {
      const nextChapter = flatChapters[currentIndex + 1]
      loadChapter(nextChapter.id || nextChapter.href)
    }
  }

  const translateChapterSentences = async (forceRetranslate = false) => {
    if (!selectedBook || !currentChapter) {
      return
    }

    abortControllerRef.current = new AbortController()
    const signal = abortControllerRef.current.signal

    // 加载缓存的翻译（除非强制重新翻译）
    if (!forceRetranslate) {
      try {
        const cached = await window.electronAPI.getChapterTranslations(
          selectedBook.id,
          currentChapter.id
        ) as Array<{ paragraphId: string; translatedText: string }>

        if (cached.length > 0) {
          cached.forEach((t) => {
            translationsRef.current[t.paragraphId] = t.translatedText
          })
          forceUpdate()
        }
      } catch (error) {
        console.error('Load cached translations error:', error)
      }
    }

    // 收集需要翻译的句子
    const sentencesToTranslate: Sentence[] = []
    
    for (const paragraph of currentChapter.paragraphs) {
      if (paragraph.type === 'text' && paragraph.sentences) {
        for (const sentence of paragraph.sentences) {
          sentencesToTranslate.push(sentence)
        }
      }
    }
    
    if (sentencesToTranslate.length === 0) {
      return
    }

    // 如果是强制重新翻译，先删除所有相关缓存
    if (forceRetranslate) {
      try {
        await Promise.all(sentencesToTranslate.map(sentence => 
          window.electronAPI.deleteTranslationCache(
            selectedBook.id,
            currentChapter.id,
            sentence.id,
            settings.targetLanguage
          )
        ))
      } catch (error) {
        console.error('Failed to clear translation cache:', error)
      }
    }

    setIsTranslating(true)
    setTranslationError(null) // 清除之前的错误

    // 逐句翻译
    for (let i = 0; i < sentencesToTranslate.length; i++) {
      const sentence = sentencesToTranslate[i]
      
      if (signal.aborted) {
        break
      }

      // 已有翻译则跳过（除非强制重新翻译）
      if (!forceRetranslate && translationsRef.current[sentence.id]) {
        continue
      }

      setTranslatingSentenceId(sentence.id)

      try {
        const request: TranslationRequest = {
          bookId: selectedBook.id,
          chapterId: currentChapter.id,
          paragraphId: sentence.id,
          text: sentence.content,
          targetLanguage: settings.targetLanguage
        }

        const result = await window.electronAPI.translate(request) as { success: boolean; translatedText?: string; error?: string }

        if (result.success && result.translatedText) {
          translationsRef.current[sentence.id] = result.translatedText
          forceUpdate()
        } else if (!result.success && result.error) {
          // 翻译失败，显示错误弹窗并暂停翻译
          console.error('Translation error:', result.error)
          setTranslationError({
            error: result.error,
            engineType: settings.translationEngine.type
          })
          setTranslatingSentenceId(null)
          setIsTranslating(false)
          return // 暂停翻译
        }
      } catch (error) {
        // 捕获异常，显示错误弹窗并暂停翻译
        console.error('Translation error:', error)
        setTranslationError({
          error: String(error),
          engineType: settings.translationEngine.type
        })
        setTranslatingSentenceId(null)
        setIsTranslating(false)
        return // 暂停翻译
      }

      setTranslatingSentenceId(null)
    }

    setIsTranslating(false)
  }

  // Synchronized scrolling
  const handleScroll = useCallback((source: 'left' | 'right') => {
    // 如果正在进行锚点导航，不触发同步滚动
    if (isScrolling || isAnchorNavigatingRef.current) return

    const sourceRef = source === 'left' ? leftColumnRef : rightColumnRef
    const targetRef = source === 'left' ? rightColumnRef : leftColumnRef

    if (!sourceRef.current || !targetRef.current) return

    setIsScrolling(true)

    const sourceEl = sourceRef.current
    const targetEl = targetRef.current

    const scrollPercentage = sourceEl.scrollTop / (sourceEl.scrollHeight - sourceEl.clientHeight)
    const targetScrollTop = scrollPercentage * (targetEl.scrollHeight - targetEl.clientHeight)

    targetEl.scrollTop = targetScrollTop

    setTimeout(() => setIsScrolling(false), 50)
  }, [isScrolling])

  // 双击计时器
  const lastClickRef = useRef<{ sentenceId: string; time: number } | null>(null)
  // 标记是否正在进行锚点导航（点击句子触发的滚动）
  const isAnchorNavigatingRef = useRef(false)

  const handleSentenceClick = (sentenceId: string, side: 'left' | 'right', text: string) => {
    const now = Date.now()
    const lastClick = lastClickRef.current
    
    // 检测双击（300ms 内点击同一句子）
    if (lastClick && lastClick.sentenceId === sentenceId && now - lastClick.time < 300) {
      // 双击 - 朗读
      speakText(sentenceId, text)
      lastClickRef.current = null
      return
    }
    
    // 单击 - 高亮和导航
    lastClickRef.current = { sentenceId, time: now }
    setHighlightedSentence(prev => prev === sentenceId ? null : sentenceId)
    
    // 保存阅读位置
    if (selectedBook && currentChapter) {
      window.electronAPI.updateBook({
        id: selectedBook.id,
        lastChapterId: currentChapter.id,
        lastSentenceId: sentenceId,
        lastReadAt: new Date().toISOString()
      })
    }
    
    // 设置锚点导航标记，防止触发同步滚动
    isAnchorNavigatingRef.current = true
    
    // 锚点导航到对应的句子（只滚动另一侧）
    if (side === 'left') {
      // 点击左侧，只滚动右侧到对应位置
      const rightElement = sentenceRefsRight.current.get(sentenceId)
      if (rightElement && rightColumnRef.current) {
        const containerHeight = rightColumnRef.current.clientHeight
        const elementTop = rightElement.offsetTop
        const elementHeight = rightElement.clientHeight
        
        // 滚动到元素居中位置
        rightColumnRef.current.scrollTop = elementTop - containerHeight / 2 + elementHeight / 2
      }
    } else {
      // 点击右侧，只滚动左侧到对应位置
      const leftElement = sentenceRefsLeft.current.get(sentenceId)
      if (leftElement && leftColumnRef.current) {
        const containerHeight = leftColumnRef.current.clientHeight
        const elementTop = leftElement.offsetTop
        const elementHeight = leftElement.clientHeight
        
        // 滚动到元素居中位置
        leftColumnRef.current.scrollTop = elementTop - containerHeight / 2 + elementHeight / 2
      }
    }
    
    // 延迟重置锚点导航标记
    setTimeout(() => {
      isAnchorNavigatingRef.current = false
    }, 100)
  }

  // 朗读文本
  const speakText = (sentenceId: string, text: string) => {
    const lang = detectLanguage(text)
    setSpeakingSentenceId(sentenceId)
    setCurrentSpeakingText(text)
    setIsSpeechPaused(false)
    
    // 停止之前的朗读
    window.speechSynthesis.cancel()
    
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = lang
    utterance.rate = 1.0
    utterance.pitch = 1.0
    
    utterance.onend = () => {
      setSpeakingSentenceId(null)
      setCurrentSpeakingText('')
      setIsSpeechPaused(false)
    }
    utterance.onerror = () => {
      setSpeakingSentenceId(null)
      setCurrentSpeakingText('')
      setIsSpeechPaused(false)
    }
    
    window.speechSynthesis.speak(utterance)
  }

  // 暂停朗读
  const pauseSpeech = () => {
    window.speechSynthesis.pause()
    setIsSpeechPaused(true)
  }

  // 继续朗读
  const resumeSpeech = () => {
    window.speechSynthesis.resume()
    setIsSpeechPaused(false)
  }

  // 停止朗读
  const stopSpeech = () => {
    window.speechSynthesis.cancel()
    setSpeakingSentenceId(null)
    setCurrentSpeakingText('')
    setIsSpeechPaused(false)
  }

  // 重新翻译单句
  const retranslateSentence = async (sentenceId: string, originalText: string) => {
    if (!selectedBook || !currentChapter) return
    
    setContextMenu(null)
    setRetranslatingSentenceId(sentenceId)
    
    try {
      // 先删除缓存
      await window.electronAPI.deleteTranslationCache(
        selectedBook.id,
        currentChapter.id,
        sentenceId,
        settings.targetLanguage
      )
      
      const request: TranslationRequest = {
        bookId: selectedBook.id,
        chapterId: currentChapter.id,
        paragraphId: sentenceId,
        text: originalText,
        targetLanguage: settings.targetLanguage
      }

      const result = await window.electronAPI.translate(request) as { success: boolean; translatedText?: string; error?: string }

      if (result.success && result.translatedText) {
        translationsRef.current[sentenceId] = result.translatedText
        forceUpdate()
      } else if (!result.success && result.error) {
        setTranslationError({
          error: result.error,
          engineType: settings.translationEngine.type
        })
      }
    } catch (error) {
      console.error('Retranslate error:', error)
      setTranslationError({
        error: String(error),
        engineType: settings.translationEngine.type
      })
    } finally {
      setRetranslatingSentenceId(null)
    }
  }

  // 获取当前翻译数据
  const translations = translationsRef.current

  const renderSentence = (sentence: Sentence, side: 'left' | 'right', fontSize: number) => {
    const isHighlighted = highlightedSentence === sentence.id
    const isSpeaking = speakingSentenceId === sentence.id
    const translatedText = translations[sentence.id]
    const isTranslatingThis = translatingSentenceId === sentence.id
    const isRetranslatingThis = retranslatingSentenceId === sentence.id
    
    // 右侧译文的右键菜单处理
    const handleRightContextMenu = (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      
      const selection = window.getSelection()
      const selectedText = selection?.toString().trim()
      
      setContextMenu({
        x: e.clientX,
        y: e.clientY,
        word: selectedText || translatedText || '',
        sentence: sentence.content,
        sentenceId: sentence.id,
        originalText: sentence.content,
        isTranslationSide: true
      })
    }
    
    if (side === 'left') {
      // 左侧原文的右键菜单处理
      const handleLeftContextMenu = (e: React.MouseEvent) => {
        e.preventDefault()
        e.stopPropagation()
        
        const selection = window.getSelection()
        const selectedText = selection?.toString().trim()
        
        setContextMenu({
          x: e.clientX,
          y: e.clientY,
          word: selectedText || sentence.content,
          sentence: sentence.content,
          sentenceId: sentence.id,
          originalText: sentence.content,
          isTranslationSide: false
        })
      }
      
      const hasBookmark = getSentenceBookmark(sentence.id)
      
      return (
        <span
          key={sentence.id}
          ref={(el) => {
            if (el) sentenceRefsLeft.current.set(sentence.id, el)
            else sentenceRefsLeft.current.delete(sentence.id)
          }}
          onClick={() => handleSentenceClick(sentence.id, 'left', sentence.content)}
          onContextMenu={handleLeftContextMenu}
          className={`cursor-pointer transition-colors rounded px-0.5 ${
            isSpeaking ? 'bg-blue-200 animate-pulse' : 
            hasBookmark ? 'bg-orange-100' :
            isHighlighted ? 'bg-yellow-200' : 'hover:bg-yellow-50'
          }`}
          style={{ fontSize }}
          title={hasBookmark ? `🔖 ${t.bookmarks}` : t.doubleClickToSpeak}
        >
          {hasBookmark && <span className="text-orange-500 mr-0.5">🔖</span>}
          {sentence.content}{' '}
        </span>
      )
    }

    // 右侧译文
    const textToSpeak = translatedText || ''
    return (
      <span
        key={sentence.id}
        ref={(el) => {
          if (el) sentenceRefsRight.current.set(sentence.id, el)
          else sentenceRefsRight.current.delete(sentence.id)
        }}
        onClick={() => handleSentenceClick(sentence.id, 'right', textToSpeak)}
        onContextMenu={handleRightContextMenu}
        className={`cursor-pointer transition-colors rounded px-0.5 ${
          isSpeaking ? 'bg-blue-200 animate-pulse' : 
          isRetranslatingThis ? 'bg-orange-100' :
          isHighlighted ? 'bg-yellow-200' : 'hover:bg-yellow-50'
        }`}
        style={{ fontSize }}
        title={t.doubleClickToSpeak}
      >
        {isTranslatingThis || isRetranslatingThis ? (
          <span className="text-blue-500 animate-pulse">{isRetranslatingThis ? t.retranslating : t.translating}</span>
        ) : translatedText ? (
          translatedText
        ) : (
          <span className="text-gray-300">•••</span>
        )}{' '}
      </span>
    )
  }

  const renderParagraph = (paragraph: Paragraph, side: 'left' | 'right') => {
    if (!currentChapter) return null
    
    const fontSize = side === 'left' ? settings.fontSize.original : settings.fontSize.translated
    const baseClasses = 'mb-6'

    if (paragraph.type === 'heading') {
      const HeadingTag = `h${paragraph.level || 2}` as keyof JSX.IntrinsicElements
      const isHighlighted = highlightedSentence === paragraph.id
      const isSpeaking = speakingSentenceId === paragraph.id
      const headingText = side === 'left' ? paragraph.content : (translations[paragraph.id] || paragraph.content)
      return (
        <HeadingTag
          key={paragraph.id}
          className={`${baseClasses} font-bold mt-8 first:mt-0 cursor-pointer rounded px-1 ${
            isSpeaking ? 'bg-blue-200 animate-pulse' : isHighlighted ? 'bg-yellow-200' : 'hover:bg-yellow-50'
          }`}
          style={{ fontSize: fontSize + (6 - (paragraph.level || 2)) * 2 }}
          onClick={() => handleSentenceClick(paragraph.id, side, headingText)}
          title={t.doubleClickToSpeak}
        >
          {headingText}
        </HeadingTag>
      )
    }

    if (paragraph.type === 'image') {
      return (
        <div key={paragraph.id} className={`${baseClasses} text-center my-8`}>
          <img
            src={paragraph.imageSrc}
            alt={paragraph.content}
            className="max-w-full h-auto mx-auto rounded shadow"
          />
        </div>
      )
    }

    // Text paragraph with sentences
    if (paragraph.sentences && paragraph.sentences.length > 0) {
      return (
        <p
          key={paragraph.id}
          className={`${baseClasses} leading-loose text-justify`}
          style={{ lineHeight: '2', textIndent: '2em' }}
        >
          {paragraph.sentences.map(sentence => renderSentence(sentence, side, fontSize))}
        </p>
      )
    }

    return (
      <p
        key={paragraph.id}
        className={`${baseClasses} leading-loose text-justify`}
        style={{ fontSize, lineHeight: '2', textIndent: '2em' }}
      >
        {side === 'left' ? paragraph.content : translations[paragraph.id] || paragraph.content}
      </p>
    )
  }

  if (!selectedBook) {
    return <div className="h-full flex items-center justify-center text-gray-400">{t.selectBook}</div>
  }

  const translatedCount = Object.keys(translations).length
  const flatChapters = getFlatChapterList(toc)
  const currentIndex = currentChapter ? flatChapters.findIndex(ch => ch.id === currentChapter.id || ch.href === currentChapter.id) : -1
  const hasPrevious = currentIndex > 0
  const hasNext = currentIndex >= 0 && currentIndex < flatChapters.length - 1

  return (
    <div className="h-full flex" onContextMenu={handleContextMenu}>
      {/* 右键菜单 */}
      {contextMenu && (
        <div
          className="fixed bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50 min-w-[200px]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          {/* 重新翻译此句 - 只在译文区域显示 */}
          {contextMenu.isTranslationSide && contextMenu.sentenceId && contextMenu.originalText && (
            <button
              onClick={() => retranslateSentence(contextMenu.sentenceId!, contextMenu.originalText!)}
              className="w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center gap-2"
            >
              🔄 {t.retranslateSentence}
            </button>
          )}
          {/* 查词选项 - 只对短文本显示 */}
          {contextMenu.word.length > 0 && contextMenu.word.length <= 50 && (
            <button
              onClick={handleLookupWord}
              className="w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center gap-2"
            >
              📖 {t.wordLookup}
            </button>
          )}
          {/* 摘抄选项 */}
          {contextMenu.word.length > 0 && (
            <button
              onClick={handleExcerpt}
              className="w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center gap-2"
            >
              {excerptSaved ? (
                <span className="text-green-600">✓ {t.savedToNotebook}</span>
              ) : (
                <>✏️ {t.excerptToNotebook}</>
              )}
            </button>
          )}
          {/* 书签选项 */}
          {contextMenu.sentenceId && contextMenu.originalText && (
            (() => {
              const existingBookmark = getSentenceBookmark(contextMenu.sentenceId!)
              return existingBookmark ? (
                <button
                  onClick={() => removeBookmark(existingBookmark.id)}
                  className="w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center gap-2"
                >
                  🔖 {t.removeBookmark}
                </button>
              ) : (
                <button
                  onClick={() => addBookmark(contextMenu.sentenceId!, contextMenu.originalText!)}
                  className="w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center gap-2"
                >
                  🔖 {t.addBookmark}
                </button>
              )
            })()
          )}
        </div>
      )}

      {/* 查词弹窗 */}
      {lookupModal && (
        <WordLookupModal
          word={lookupModal.word}
          sentence={lookupModal.sentence}
          explanation={lookupModal.explanation}
          isLoading={lookupModal.isLoading}
          onClose={() => setLookupModal(null)}
          onSaveToNotebook={handleSaveToNotebook}
        />
      )}

      {/* 翻译错误弹窗 */}
      {translationError && (
        <TranslationErrorModal
          error={translationError.error}
          engineType={translationError.engineType}
          onClose={() => setTranslationError(null)}
          onGoToSettings={() => {
            setTranslationError(null)
            // 触发设置页面打开
            useStore.getState().setCurrentView('settings')
          }}
          onRetry={() => {
            setTranslationError(null)
            translateChapterSentences()
          }}
        />
      )}

      {/* 朗读控制栏 */}
      {speakingSentenceId && (
        <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 bg-white rounded-full shadow-lg border border-gray-200 px-4 py-2 flex items-center gap-3 z-50">
          <span className="text-blue-500 animate-pulse">🔊</span>
          <span className="text-sm text-gray-600 max-w-xs truncate">
            {currentSpeakingText.length > 30 ? currentSpeakingText.substring(0, 30) + '...' : currentSpeakingText}
          </span>
          <div className="flex items-center gap-1 border-l border-gray-200 pl-3">
            {isSpeechPaused ? (
              <button
                onClick={resumeSpeech}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                title={t.resumeSpeech}
              >
                ▶️
              </button>
            ) : (
              <button
                onClick={pauseSpeech}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                title={t.pauseSpeech}
              >
                ⏸️
              </button>
            )}
            <button
              onClick={stopSpeech}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              title={t.stopSpeech}
            >
              ⏹️
            </button>
          </div>
        </div>
      )}

      {/* 书签提示 toast */}
      {bookmarkToast && (
        <div className="fixed top-4 left-1/2 transform -translate-x-1/2 bg-orange-500 text-white px-4 py-2 rounded-lg shadow-lg z-50">
          {bookmarkToast}
        </div>
      )}

      {showToc && (
        <TOCSidebar
          toc={toc}
          currentChapterId={currentChapter?.id}
          onChapterSelect={loadChapter}
          onClose={() => setShowToc(false)}
        />
      )}

      {/* AI 导读弹窗 */}
      {showGuide && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center" onClick={() => setShowGuide(false)}>
          <div 
            className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[80vh] overflow-hidden flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                ✨ {t.aiGuide}
                {currentChapter && <span className="text-sm font-normal text-gray-500">- {currentChapter.title}</span>}
              </h3>
              <button
                onClick={() => setShowGuide(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-auto p-6">
              {isGeneratingGuide ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-12 w-12 border-4 border-purple-500 border-t-transparent mb-4"></div>
                  <p className="text-gray-500">{t.generatingGuide}</p>
                </div>
              ) : guideError ? (
                <div className="text-center py-8">
                  <p className="text-red-500 mb-4">{guideError}</p>
                  <button
                    onClick={() => generateGuide(true)}
                    className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600"
                  >
                    {t.regenerateGuide}
                  </button>
                </div>
              ) : guideContent ? (
                <div className="prose prose-sm max-w-none prose-headings:text-purple-700 prose-h2:text-lg prose-h3:text-base prose-p:text-gray-700 prose-p:leading-relaxed prose-li:text-gray-700 prose-strong:text-gray-900">
                  <ReactMarkdown>{guideContent}</ReactMarkdown>
                </div>
              ) : null}
            </div>
            <div className="p-4 border-t border-gray-200 flex justify-end gap-2">
              <button
                onClick={() => generateGuide(true)}
                disabled={isGeneratingGuide}
                className="px-4 py-2 text-purple-600 hover:bg-purple-50 rounded disabled:opacity-50"
              >
                🔄 {t.regenerateGuide}
              </button>
              <button
                onClick={() => setShowGuide(false)}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
              >
                {t.closeGuide}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 书签列表面板 */}
      {showBookmarks && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-40" onClick={() => setShowBookmarks(false)}>
          <div 
            className="absolute left-0 top-0 h-full w-80 bg-white shadow-lg overflow-hidden flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-lg font-semibold">🔖 {t.bookmarks}</h3>
              <button
                onClick={() => setShowBookmarks(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-auto p-4">
              {bookmarks.length === 0 ? (
                <div className="text-center text-gray-400 py-8">
                  <p>{t.noBookmarks}</p>
                  <p className="text-sm mt-2">{t.noBookmarksHint}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {/* 按章节分组显示书签 */}
                  {(() => {
                    const groupedBookmarks: Record<string, Bookmark[]> = {}
                    bookmarks.forEach(b => {
                      if (!groupedBookmarks[b.chapterId]) {
                        groupedBookmarks[b.chapterId] = []
                      }
                      groupedBookmarks[b.chapterId].push(b)
                    })
                    
                    return Object.entries(groupedBookmarks).map(([chapterId, chapterBookmarks]) => (
                      <div key={chapterId} className="mb-4">
                        <h4 className="text-sm font-medium text-gray-600 mb-2 truncate">
                          📖 {chapterBookmarks[0].chapterTitle}
                        </h4>
                        <div className="space-y-1">
                          {chapterBookmarks.map(bookmark => (
                            <div
                              key={bookmark.id}
                              className="group flex items-start gap-2 p-2 rounded hover:bg-gray-100 cursor-pointer"
                              onClick={() => goToBookmark(bookmark)}
                            >
                              <span className="text-orange-500 mt-0.5">🔖</span>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm text-gray-700 line-clamp-2">
                                  {bookmark.sentenceText}
                                </p>
                                <p className="text-xs text-gray-400 mt-1">
                                  {new Date(bookmark.createdAt).toLocaleDateString()}
                                </p>
                              </div>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  removeBookmark(bookmark.id)
                                }}
                                className="opacity-0 group-hover:opacity-100 text-red-500 hover:text-red-700 p-1"
                                title={t.removeBookmark}
                              >
                                🗑️
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))
                  })()}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex">
        {/* 左侧原文 */}
        <div
          ref={leftColumnRef}
          className="flex-1 p-6 overflow-auto border-r border-gray-200"
          onScroll={() => handleScroll('left')}
        >
          <div className="max-w-2xl mx-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-600">{t.original}</h3>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => generateGuide()}
                  className="px-2 py-1 text-sm text-purple-600 hover:text-purple-800 hover:bg-purple-50 rounded transition-colors"
                >
                  ✨ {t.aiGuide}
                </button>
                <span className="text-gray-300">|</span>
                <button
                  onClick={() => setShowBookmarks(!showBookmarks)}
                  className="px-2 py-1 text-sm text-orange-600 hover:text-orange-800 hover:bg-orange-50 rounded transition-colors"
                >
                  🔖 {t.bookmarks}
                </button>
                <span className="text-gray-300">|</span>
                <button
                  onClick={() => setShowToc(!showToc)}
                  className="px-2 py-1 text-sm text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded transition-colors"
                >
                  {t.toc}
                </button>
              </div>
            </div>
            {currentChapter ? (
              <>
                <h2 className="text-xl font-bold mb-6">{currentChapter.title}</h2>
                {currentChapter.paragraphs.map(p => renderParagraph(p, 'left'))}
                
                {/* 翻页按钮 */}
                <div className="flex justify-between items-center mt-8 pt-4 border-t border-gray-200">
                  <button
                    onClick={goToPreviousChapter}
                    disabled={!hasPrevious}
                    className={`px-4 py-2 rounded ${
                      hasPrevious
                        ? 'bg-blue-500 text-white hover:bg-blue-600'
                        : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                    }`}
                  >
                    {t.prevChapter}
                  </button>
                  <button
                    onClick={goToNextChapter}
                    disabled={!hasNext}
                    className={`px-4 py-2 rounded ${
                      hasNext
                        ? 'bg-blue-500 text-white hover:bg-blue-600'
                        : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                    }`}
                  >
                    {t.nextChapter}
                  </button>
                </div>
              </>
            ) : (
              <p className="text-gray-400">{t.loading}</p>
            )}
          </div>
        </div>

        {/* 右侧译文 */}
        <div
          ref={rightColumnRef}
          className="flex-1 p-6 overflow-auto bg-gray-50"
          onScroll={() => handleScroll('right')}
        >
          <div className="max-w-2xl mx-auto">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <h3 className="text-lg font-semibold text-gray-600">{t.translation}</h3>
                {/* 速读模式开关 */}
                <button
                  onClick={toggleSpeedReading}
                  className={`px-3 py-1 text-sm rounded-full transition-colors ${
                    speedReadingMode 
                      ? 'bg-green-500 text-white' 
                      : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
                  }`}
                >
                  ⚡ {speedReadingMode ? t.speedReadingOn : t.speedReadingOff}
                </button>
              </div>
              <span className="text-sm text-gray-500">
                {speedReadingMode ? (
                  isGeneratingSummary ? (
                    <span className="text-green-500 animate-pulse">{t.generatingSummary}</span>
                  ) : (
                    <span className="text-green-600">⚡ {t.speedReading}</span>
                  )
                ) : isTranslating ? (
                  <span className="text-blue-500 animate-pulse">{t.translating} ({translatedCount})</span>
                ) : (
                  <span>{t.translated} {translatedCount} {t.sentences}</span>
                )}
              </span>
            </div>
            {currentChapter ? (
              <>
                <h2 className="text-xl font-bold mb-6">{currentChapter.title}</h2>
                {speedReadingMode ? (
                  // 速读模式：显示摘要
                  <div className="prose prose-sm max-w-none">
                    {isGeneratingSummary && !speedSummary ? (
                      <div className="flex flex-col items-center justify-center py-12">
                        <div className="animate-spin rounded-full h-12 w-12 border-4 border-green-500 border-t-transparent mb-4"></div>
                        <p className="text-gray-500">{t.generatingSummary}</p>
                        {summaryProgress && (
                          <p className="text-sm text-green-600 mt-2">
                            {t.processingChunk} {summaryProgress.current}/{summaryProgress.total}
                          </p>
                        )}
                      </div>
                    ) : summaryError ? (
                      <div className="text-center py-8">
                        <p className="text-red-500 mb-4">{summaryError}</p>
                        <button
                          onClick={() => generateSpeedSummary(true)}
                          className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600"
                        >
                          🔄 {t.regenerateGuide}
                        </button>
                      </div>
                    ) : speedSummary ? (
                      <div className="bg-green-50 border border-green-200 rounded-lg p-6">
                        <div className="flex items-center gap-2 mb-4 text-green-700">
                          <span>⚡</span>
                          <span className="font-semibold">{t.speedReading}</span>
                          {isGeneratingSummary && summaryProgress && (
                            <span className="text-sm text-green-600 animate-pulse ml-2">
                              ({t.processingChunk} {summaryProgress.current}/{summaryProgress.total})
                            </span>
                          )}
                          <button
                            onClick={() => generateSpeedSummary(true)}
                            disabled={isGeneratingSummary}
                            className="ml-auto text-sm text-green-600 hover:text-green-800 disabled:opacity-50"
                          >
                            🔄 {t.regenerateGuide}
                          </button>
                        </div>
                        <div className="prose prose-sm max-w-none prose-headings:text-green-700 prose-p:text-gray-700 prose-p:leading-relaxed prose-li:text-gray-700 prose-strong:text-gray-900 [&_p]:indent-8 [&_p]:text-justify [&_p]:leading-loose">
                          <ReactMarkdown>{speedSummary}</ReactMarkdown>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-8 text-gray-400">
                        <p>{t.generatingSummary}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  // 精读模式：显示逐句翻译
                  currentChapter.paragraphs.map(p => renderParagraph(p, 'right'))
                )}
                
                {/* 翻页按钮 */}
                <div className="flex justify-between items-center mt-8 pt-4 border-t border-gray-200">
                  <button
                    onClick={goToPreviousChapter}
                    disabled={!hasPrevious}
                    className={`px-4 py-2 rounded ${
                      hasPrevious
                        ? 'bg-blue-500 text-white hover:bg-blue-600'
                        : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                    }`}
                  >
                    {t.prevChapter}
                  </button>
                  <button
                    onClick={goToNextChapter}
                    disabled={!hasNext}
                    className={`px-4 py-2 rounded ${
                      hasNext
                        ? 'bg-blue-500 text-white hover:bg-blue-600'
                        : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                    }`}
                  >
                    {t.nextChapter}
                  </button>
                </div>
              </>
            ) : (
              <p className="text-gray-400">{t.loading}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
