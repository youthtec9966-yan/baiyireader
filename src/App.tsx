import { useStore } from './store/useStore'
import { BookshelfView, ReadingView, SettingsView } from './components'
import { NotebookView } from './components/NotebookView'

function App() {
  const { 
    currentView, 
    setCurrentView,
    goBack,
    setSelectedBook, 
    setCurrentChapter,
    clearTranslations,
    isLoading,
    loadingMessage,
    error,
    setError,
    selectedBook,
    retriggerTranslation,
    t
  } = useStore()

  const handleBackToBookshelf = () => {
    setCurrentView('bookshelf')
    setSelectedBook(null)
    setCurrentChapter(null)
    clearTranslations()
  }

  // 处理返回按钮点击
  const handleBack = () => {
    if (currentView === 'settings' || currentView === 'notebook') {
      // 从设置或笔记本返回到之前的视图
      goBack()
    } else {
      // 从阅读页面返回书架
      handleBackToBookshelf()
    }
  }

  // 处理设置/笔记本按钮点击 - 切换或返回
  const handleToggleView = (targetView: 'settings' | 'notebook') => {
    if (currentView === targetView) {
      // 如果当前在目标视图，返回上一个视图
      goBack()
    } else {
      // 否则进入目标视图
      setCurrentView(targetView)
    }
  }

  // 获取返回按钮文字
  const getBackButtonText = () => {
    if (currentView === 'settings' || currentView === 'notebook') {
      return t.back || '返回'
    }
    return t.backToBookshelf
  }

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <header className="h-12 bg-white border-b border-gray-200 flex items-center px-4 drag-region">
        <div className="flex items-center gap-4">
          {currentView !== 'bookshelf' && (
            <button
              onClick={handleBack}
              className="text-gray-600 hover:text-gray-900 no-drag"
            >
              {getBackButtonText()}
            </button>
          )}
          <h1 className="text-lg font-semibold text-gray-800">{t.appName}</h1>
        </div>
        <div className="ml-auto flex items-center gap-2 no-drag">
          {currentView === 'reading' && selectedBook && (
            <button
              onClick={retriggerTranslation}
              className="px-3 py-2 rounded transition-colors text-gray-600 hover:text-gray-900 hover:bg-gray-100 flex items-center gap-1"
              title={t.retranslate}
            >
              {t.retranslate}
            </button>
          )}
          <button
            onClick={() => handleToggleView('notebook')}
            className={`p-2 rounded transition-colors ${
              currentView === 'notebook' 
                ? 'text-blue-600 bg-blue-50' 
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
            }`}
            title={t.notebook}
          >
            📝
          </button>
          <button
            onClick={() => handleToggleView('settings')}
            className={`p-2 rounded transition-colors ${
              currentView === 'settings' 
                ? 'text-blue-600 bg-blue-50' 
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
            }`}
          >
            {t.settings}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden">
        {currentView === 'bookshelf' && <BookshelfView />}
        {currentView === 'reading' && <ReadingView />}
        {currentView === 'settings' && <SettingsView />}
        {currentView === 'notebook' && <NotebookView />}
      </main>

      {/* Loading Overlay */}
      {isLoading && (
        <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg flex items-center gap-4">
            <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-gray-700">{loadingMessage || t.loading}</span>
          </div>
        </div>
      )}

      {/* Error Toast */}
      {error && (
        <div className="fixed bottom-4 right-4 bg-red-500 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 z-50">
          <span>{error}</span>
          <button
            onClick={() => setError(null)}
            className="text-white hover:text-red-100"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  )
}

export default App
