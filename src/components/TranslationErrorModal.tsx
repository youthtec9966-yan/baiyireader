import { useStore } from '../store/useStore'

interface TranslationErrorModalProps {
  error: string
  engineType: string
  onClose: () => void
  onGoToSettings: () => void
  onRetry: () => void
}

export function TranslationErrorModal({
  error,
  engineType,
  onClose,
  onGoToSettings,
  onRetry
}: TranslationErrorModalProps) {
  const { t } = useStore()
  
  // 分析错误类型并给出建议
  const getErrorAnalysis = () => {
    const errorLower = error.toLowerCase()
    
    // 连接错误
    if (errorLower.includes('econnrefused') || errorLower.includes('无法连接') || errorLower.includes('cannot connect')) {
      if (engineType === 'ollama') {
        return {
          title: t.errorOllamaNotRunning,
          suggestions: [
            t.errorSuggestionStartOllama,
            t.errorSuggestionCheckOllamaUrl,
            t.errorSuggestionCheckFirewall
          ]
        }
      }
      return {
        title: t.errorConnectionFailed,
        suggestions: [
          t.errorSuggestionCheckNetwork,
          t.errorSuggestionCheckUrl
        ]
      }
    }
    
    // API Key 错误
    if (errorLower.includes('401') || errorLower.includes('unauthorized') || errorLower.includes('invalid api key') || errorLower.includes('authentication')) {
      return {
        title: t.errorInvalidApiKey,
        suggestions: [
          t.errorSuggestionCheckApiKey,
          t.errorSuggestionRegenerateKey
        ]
      }
    }
    
    // 配额/限制错误
    if (errorLower.includes('429') || errorLower.includes('rate limit') || errorLower.includes('quota') || errorLower.includes('exceeded') || errorLower.includes('insufficient')) {
      return {
        title: t.errorQuotaExceeded,
        suggestions: [
          t.errorSuggestionWaitRetry,
          t.errorSuggestionCheckQuota,
          t.errorSuggestionUpgradePlan
        ]
      }
    }
    
    // 模型不存在
    if (errorLower.includes('model') && (errorLower.includes('not found') || errorLower.includes('does not exist'))) {
      return {
        title: t.errorModelNotFound,
        suggestions: [
          t.errorSuggestionCheckModel,
          engineType === 'ollama' ? t.errorSuggestionPullModel : t.errorSuggestionSelectModel
        ]
      }
    }
    
    // 超时
    if (errorLower.includes('timeout') || errorLower.includes('timed out')) {
      return {
        title: t.errorTimeout,
        suggestions: [
          t.errorSuggestionRetryLater,
          t.errorSuggestionCheckNetwork
        ]
      }
    }
    
    // 服务器错误
    if (errorLower.includes('500') || errorLower.includes('502') || errorLower.includes('503') || errorLower.includes('server error')) {
      return {
        title: t.errorServerError,
        suggestions: [
          t.errorSuggestionRetryLater,
          t.errorSuggestionCheckStatus
        ]
      }
    }
    
    // 默认错误
    return {
      title: t.errorTranslationFailed,
      suggestions: [
        t.errorSuggestionCheckSettings,
        t.errorSuggestionRetryLater
      ]
    }
  }
  
  const analysis = getErrorAnalysis()
  
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 overflow-hidden">
        {/* 标题栏 */}
        <div className="bg-red-500 text-white px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="text-2xl">⚠️</span>
            <h3 className="text-lg font-semibold">{t.translationError}</h3>
          </div>
        </div>
        
        {/* 内容 */}
        <div className="p-6">
          {/* 错误分析 */}
          <div className="mb-4">
            <h4 className="font-medium text-gray-800 mb-2">{analysis.title}</h4>
            <div className="bg-gray-100 rounded p-3 text-sm text-gray-600 font-mono break-all">
              {error}
            </div>
          </div>
          
          {/* 建议 */}
          <div className="mb-6">
            <h4 className="font-medium text-gray-800 mb-2">{t.errorSuggestions}</h4>
            <ul className="space-y-2">
              {analysis.suggestions.map((suggestion, index) => (
                <li key={index} className="flex items-start gap-2 text-sm text-gray-600">
                  <span className="text-blue-500 mt-0.5">•</span>
                  <span>{suggestion}</span>
                </li>
              ))}
            </ul>
          </div>
          
          {/* 当前引擎信息 */}
          <div className="text-xs text-gray-400 mb-4">
            {t.currentEngine}: {engineType.toUpperCase()}
          </div>
        </div>
        
        {/* 按钮 */}
        <div className="bg-gray-50 px-6 py-4 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-600 hover:text-gray-800"
          >
            {t.close}
          </button>
          <button
            onClick={onGoToSettings}
            className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
          >
            {t.goToSettings}
          </button>
          <button
            onClick={onRetry}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            {t.retryTranslation}
          </button>
        </div>
      </div>
    </div>
  )
}
