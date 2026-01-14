import { useState, useEffect } from 'react'
import { useStore } from '../store/useStore'
import { AppSettings, TranslationEngineType, SUPPORTED_LANGUAGES } from '../types'
import { UI_LANGUAGES } from '../i18n'

// 高级模式的引擎类型（不包含 cloud）
type AdvancedEngineType = Exclude<TranslationEngineType, 'cloud'>

const DEFAULT_URLS: Record<AdvancedEngineType, string> = {
  deepseek: 'https://api.deepseek.com',
  qwen: 'https://dashscope.aliyuncs.com/compatible-mode',
  openai: 'https://api.openai.com',
  ollama: 'http://127.0.0.1:11434',
}

const DEFAULT_MODELS: Record<AdvancedEngineType, string> = {
  deepseek: 'deepseek-chat',
  qwen: 'qwen-turbo',
  openai: 'gpt-3.5-turbo',
  ollama: '', // Ollama 不设置默认模型，自动选择第一个可用的
}

// 格式化模型大小
function formatModelSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) {
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB'
  } else if (bytes >= 1024 * 1024) {
    return (bytes / (1024 * 1024)).toFixed(0) + ' MB'
  }
  return (bytes / 1024).toFixed(0) + ' KB'
}

// 格式化字符数
function formatCharacters(num: number): string {
  if (num >= 10000) {
    return (num / 10000).toFixed(1) + '万'
  }
  return num.toLocaleString()
}

export function SettingsView() {
  const { settings, setSettings, setError, t, uiLanguage, setUILanguage } = useStore()
  const [localSettings, setLocalSettings] = useState<AppSettings>(settings)
  const [isTesting, setIsTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)
  const [hasChanges, setHasChanges] = useState(false)
  const [ollamaModels, setOllamaModels] = useState<{ name: string; size: number }[]>([])
  const [isLoadingModels, setIsLoadingModels] = useState(false)

  // 云服务状态
  const [cloudQuota, setCloudQuota] = useState<{ quota: number; totalUsed: number } | null>(null)
  const [isLoadingQuota, setIsLoadingQuota] = useState(false)
  const [cloudConnected, setCloudConnected] = useState<boolean | null>(null)

  // 是否使用高级模式（云服务功能暂时隐藏）
  const isAdvancedMode = true // 强制使用高级模式（AI接口设置）
  // const isAdvancedMode = localSettings.useAdvancedMode ?? false

  const ENGINE_OPTIONS: { value: AdvancedEngineType; label: string; description: string }[] = [
    { value: 'deepseek', label: 'DeepSeek', description: t.deepseekDesc },
    { value: 'qwen', label: 'Qwen', description: t.qwenDesc },
    { value: 'openai', label: 'OpenAI', description: t.openaiDesc },
    { value: 'ollama', label: 'Ollama', description: t.ollamaDesc },
  ]

  useEffect(() => {
    loadSettings()
  }, [])

  useEffect(() => {
    setHasChanges(JSON.stringify(localSettings) !== JSON.stringify(settings))
  }, [localSettings, settings])

  // 当选择 Ollama 时自动加载模型列表
  useEffect(() => {
    if (isAdvancedMode && localSettings.translationEngine.type === 'ollama') {
      loadOllamaModels()
    }
  }, [isAdvancedMode, localSettings.translationEngine.type, localSettings.translationEngine.baseUrl])

  // 当 Ollama 模型加载完成后，检查当前模型是否存在
  useEffect(() => {
    if (localSettings.translationEngine.type === 'ollama' && ollamaModels.length > 0) {
      const currentModel = localSettings.translationEngine.model
      const modelExists = ollamaModels.some(m => m.name === currentModel)
      
      // 如果当前模型不存在，自动选择第一个可用模型
      if (!modelExists) {
        console.log(`[SettingsView] 当前模型 ${currentModel} 不存在，自动选择第一个模型: ${ollamaModels[0].name}`)
        setLocalSettings(prev => ({
          ...prev,
          translationEngine: {
            ...prev.translationEngine,
            model: ollamaModels[0].name
          }
        }))
      }
    }
  }, [ollamaModels, localSettings.translationEngine.type])

  // 普通模式下加载云服务额度
  useEffect(() => {
    if (!isAdvancedMode) {
      loadCloudQuota()
    }
  }, [isAdvancedMode])

  const loadSettings = async () => {
    try {
      const loaded = await window.electronAPI.getSettings() as AppSettings
      setLocalSettings(loaded)
      setSettings(loaded)
    } catch (error) {
      console.error('Load settings error:', error)
    }
  }

  const loadCloudQuota = async () => {
    setIsLoadingQuota(true)
    try {
      const quota = await window.electronAPI.getCloudQuota()
      setCloudQuota(quota)
      setCloudConnected(quota !== null)
    } catch (error) {
      console.error('Load cloud quota error:', error)
      setCloudConnected(false)
    } finally {
      setIsLoadingQuota(false)
    }
  }

  const loadOllamaModels = async () => {
    setIsLoadingModels(true)
    try {
      const models = await window.electronAPI.getOllamaModels(localSettings.translationEngine.baseUrl)
      setOllamaModels(models)
    } catch (error) {
      console.error('Load Ollama models error:', error)
      setOllamaModels([])
    } finally {
      setIsLoadingModels(false)
    }
  }

  const handleModeToggle = () => {
    const newAdvancedMode = !isAdvancedMode
    setLocalSettings(prev => ({
      ...prev,
      useAdvancedMode: newAdvancedMode,
      translationEngine: newAdvancedMode 
        ? { type: 'deepseek', baseUrl: DEFAULT_URLS.deepseek, model: DEFAULT_MODELS.deepseek }
        : { type: 'cloud' }
    }))
    setTestResult(null)
  }

  const handleEngineChange = (type: AdvancedEngineType) => {
    const newConfig: any = {
      type,
      baseUrl: DEFAULT_URLS[type],
      model: DEFAULT_MODELS[type],
    }
    
    // 如果切换到 Ollama，尝试使用第一个可用模型
    if (type === 'ollama' && ollamaModels.length > 0) {
      newConfig.model = ollamaModels[0].name
    }
    
    setLocalSettings(prev => ({
      ...prev,
      translationEngine: {
        ...prev.translationEngine,
        ...newConfig
      }
    }))
    setTestResult(null)
  }

  const handleSave = async () => {
    try {
      await window.electronAPI.saveSettings(localSettings)
      setSettings(localSettings)
      setHasChanges(false)
    } catch (error) {
      setError('Failed to save settings')
      console.error('Save settings error:', error)
    }
  }

  const handleTestConnection = async () => {
    setIsTesting(true)
    setTestResult(null)

    try {
      // Save settings first
      await window.electronAPI.saveSettings(localSettings)
      setSettings(localSettings)

      const result = await window.electronAPI.testConnection() as { success: boolean; error?: string }
      
      setTestResult({
        success: result.success,
        message: result.success ? t.connectionSuccess : (result.error || t.connectionFailed)
      })
    } catch (error) {
      setTestResult({
        success: false,
        message: t.connectionFailed + ': ' + String(error)
      })
    } finally {
      setIsTesting(false)
    }
  }

  const handleRecharge = () => {
    // TODO: 打开充值弹窗
    alert('充值功能开发中...')
  }

  // 渲染云服务面板（普通模式）
  const renderCloudServicePanel = () => (
    <div className="bg-white p-6 rounded-lg shadow-sm mb-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-lg">{t.cloudService}</h3>
          <p className="text-sm text-gray-500">{t.cloudServiceDesc}</p>
        </div>
        <div className="flex items-center gap-2">
          {cloudConnected === null ? (
            <span className="text-gray-400">⏳</span>
          ) : cloudConnected ? (
            <span className="text-green-500" title={t.cloudConnected}>✓</span>
          ) : (
            <span className="text-red-500" title={t.cloudDisconnected}>✗</span>
          )}
        </div>
      </div>

      {isLoadingQuota ? (
        <div className="text-center py-4 text-gray-500">{t.connectingCloud}</div>
      ) : cloudQuota ? (
        <div className="space-y-4">
          {/* 额度显示 */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="flex justify-between items-center mb-2">
              <span className="text-gray-600">{t.remainingQuota}</span>
              <span className={`font-bold text-lg ${cloudQuota.quota < 10000 ? 'text-orange-500' : 'text-green-600'}`}>
                {formatCharacters(cloudQuota.quota)} {t.characters}
              </span>
            </div>
            <div className="flex justify-between items-center text-sm text-gray-500">
              <span>{t.totalUsed}</span>
              <span>{formatCharacters(cloudQuota.totalUsed)} {t.characters}</span>
            </div>
            {/* 进度条 */}
            <div className="mt-3 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div 
                className={`h-full transition-all ${cloudQuota.quota < 10000 ? 'bg-orange-500' : 'bg-green-500'}`}
                style={{ width: `${Math.min(100, (cloudQuota.quota / (cloudQuota.quota + cloudQuota.totalUsed)) * 100)}%` }}
              />
            </div>
          </div>

          {/* 充值按钮 */}
          <button
            onClick={handleRecharge}
            className="w-full py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            💳 {t.recharge}
          </button>

          {cloudQuota.quota < 10000 && (
            <p className="text-sm text-orange-500 text-center">
              ⚠️ {cloudQuota.quota === 0 ? t.quotaExhausted : t.quotaLow}
            </p>
          )}
        </div>
      ) : (
        <div className="text-center py-4 text-red-500">{t.cloudDisconnected}</div>
      )}

      {/* 切换到高级模式 */}
      <div className="mt-6 pt-4 border-t border-gray-200">
        <button
          onClick={handleModeToggle}
          className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1"
        >
          🔧 {t.switchToAdvanced}
        </button>
      </div>
    </div>
  )

  // 渲染高级模式面板（改名为AI接口设置）
  const renderAdvancedPanel = () => {
    const currentType = localSettings.translationEngine.type as AdvancedEngineType
    
    return (
      <div className="bg-white p-6 rounded-lg shadow-sm mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-semibold text-lg">{t.apiSettings}</h3>
            <p className="text-sm text-gray-500">{t.advancedModeDesc}</p>
          </div>
          {/* 暂时隐藏切换按钮，保留代码以备后用 */}
          {/* <button
            onClick={handleModeToggle}
            className="text-sm text-blue-600 hover:text-blue-700"
          >
            ← {t.switchToNormal}
          </button> */}
        </div>
        
        <div className="space-y-4">
          {/* Engine Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t.selectEngine}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {ENGINE_OPTIONS.map(option => (
                <button
                  key={option.value}
                  onClick={() => handleEngineChange(option.value)}
                  className={`p-3 rounded-lg border text-left transition-colors ${
                    currentType === option.value
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="font-medium">{option.label}</div>
                  <div className="text-xs text-gray-500">{option.description}</div>
                </button>
              ))}
            </div>
          </div>

          {/* API Key */}
          {currentType !== 'ollama' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t.apiKey}
              </label>
              <input
                type="password"
                value={localSettings.translationEngine.apiKey || ''}
                onChange={(e) => setLocalSettings(prev => ({
                  ...prev,
                  translationEngine: {
                    ...prev.translationEngine,
                    apiKey: e.target.value
                  }
                }))}
                className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder={t.apiKeyPlaceholder}
              />
            </div>
          )}

          {/* Base URL */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t.apiUrl}
            </label>
            <input
              type="text"
              value={localSettings.translationEngine.baseUrl || ''}
              onChange={(e) => setLocalSettings(prev => ({
                ...prev,
                translationEngine: {
                  ...prev.translationEngine,
                  baseUrl: e.target.value
                }
              }))}
              className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="API 基础地址"
            />
          </div>

          {/* Model */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t.modelName}
            </label>
            {currentType === 'ollama' ? (
              <div className="flex gap-2">
                <select
                  value={localSettings.translationEngine.model || ''}
                  onChange={(e) => setLocalSettings(prev => ({
                    ...prev,
                    translationEngine: {
                      ...prev.translationEngine,
                      model: e.target.value
                    }
                  }))}
                  className="flex-1 p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  disabled={isLoadingModels}
                >
                  {!localSettings.translationEngine.model && ollamaModels.length === 0 && (
                    <option value="">{isLoadingModels ? t.loadingModels : t.noModelsFound}</option>
                  )}
                  {ollamaModels.map(model => (
                    <option key={model.name} value={model.name}>
                      {model.name} ({formatModelSize(model.size)})
                    </option>
                  ))}
                </select>
                <button
                  onClick={loadOllamaModels}
                  disabled={isLoadingModels}
                  className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 disabled:opacity-50"
                  title={t.refreshModels}
                >
                  {isLoadingModels ? '⏳' : '🔄'}
                </button>
              </div>
            ) : (
              <input
                type="text"
                value={localSettings.translationEngine.model || ''}
                onChange={(e) => setLocalSettings(prev => ({
                  ...prev,
                  translationEngine: {
                    ...prev.translationEngine,
                    model: e.target.value
                  }
                }))}
                className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder={t.modelNamePlaceholder}
              />
            )}
          </div>

          {/* Test Connection */}
          <div className="flex items-center gap-4">
            <button
              onClick={handleTestConnection}
              disabled={isTesting}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 disabled:opacity-50"
            >
              {isTesting ? t.testing : t.testConnection}
            </button>
            {testResult && (
              <span className={testResult.success ? 'text-green-600' : 'text-red-600'}>
                {testResult.message}
              </span>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full p-6 overflow-auto">
      <div className="max-w-2xl mx-auto">
        <h2 className="text-2xl font-bold text-gray-800 mb-6">{t.settingsTitle}</h2>

        {/* UI Language */}
        <div className="bg-white p-6 rounded-lg shadow-sm mb-6">
          <h3 className="font-semibold text-lg mb-4">{t.uiLanguage}</h3>
          <select
            value={uiLanguage}
            onChange={(e) => setUILanguage(e.target.value as any)}
            className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            {UI_LANGUAGES.map(lang => (
              <option key={lang.code} value={lang.code}>
                {lang.nativeName} ({lang.name})
              </option>
            ))}
          </select>
        </div>

        {/* Translation Engine - 根据模式显示不同面板 */}
        {isAdvancedMode ? renderAdvancedPanel() : renderCloudServicePanel()}

        {/* Support & Contact - 打赏和联系方式 */}
        <div className="bg-white p-6 rounded-lg shadow-sm mb-6">
          <h3 className="font-semibold text-lg mb-4">💖 {t.supportDeveloper}</h3>
          <p className="text-sm text-gray-600 mb-4">{t.supportDesc}</p>
          
          {/* 收款码区域 */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            {/* 微信收款码 */}
            <div className="text-center">
              <div className="bg-gray-100 rounded-lg p-4 mb-2 flex items-center justify-center" style={{ width: '100%', height: '240px' }}>
                <img 
                  src="wechat-qr.png" 
                  alt="微信收款码" 
                  style={{ 
                    maxWidth: '200px', 
                    maxHeight: '200px',
                    width: 'auto',
                    height: 'auto',
                    objectFit: 'contain'
                  }}
                  onError={(e) => {
                    const target = e.currentTarget as HTMLImageElement
                    target.style.display = 'none'
                    const parent = target.parentElement
                    if (parent) {
                      parent.innerHTML = '<div class="text-gray-400"><div class="text-4xl mb-2">💚</div><div class="text-sm">微信支付</div><div class="text-xs mt-2">图片加载失败</div></div>'
                    }
                  }}
                />
              </div>
              <p className="text-sm font-medium text-gray-700">{t.wechatPay}</p>
            </div>
            
            {/* 支付宝收款码 */}
            <div className="text-center">
              <div className="bg-gray-100 rounded-lg p-4 mb-2 flex items-center justify-center" style={{ width: '100%', height: '240px' }}>
                <img 
                  src="alipay-qr.png" 
                  alt="支付宝收款码" 
                  style={{ 
                    maxWidth: '200px', 
                    maxHeight: '200px',
                    width: 'auto',
                    height: 'auto',
                    objectFit: 'contain'
                  }}
                  onError={(e) => {
                    const target = e.currentTarget as HTMLImageElement
                    target.style.display = 'none'
                    const parent = target.parentElement
                    if (parent) {
                      parent.innerHTML = '<div class="text-gray-400"><div class="text-4xl mb-2">💙</div><div class="text-sm">支付宝</div><div class="text-xs mt-2">图片加载失败</div></div>'
                    }
                  }}
                />
              </div>
              <p className="text-sm font-medium text-gray-700">{t.alipay}</p>
            </div>
          </div>
          
          {/* 联系方式 */}
          <div className="border-t pt-4">
            <h4 className="font-medium text-gray-700 mb-2">{t.contactInfo}</h4>
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <span>{t.qqContact}:</span>
              <span className="font-mono bg-gray-100 px-2 py-1 rounded">1048944652</span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText('1048944652')
                  alert('QQ号已复制到剪贴板')
                }}
                className="text-blue-600 hover:text-blue-700 text-xs"
              >
                📋 复制
              </button>
            </div>
          </div>
        </div>

        {/* Target Language */}
        <div className="bg-white p-6 rounded-lg shadow-sm mb-6">
          <h3 className="font-semibold text-lg mb-4">{t.targetLanguage}</h3>
          <select
            value={localSettings.targetLanguage}
            onChange={(e) => setLocalSettings(prev => ({
              ...prev,
              targetLanguage: e.target.value
            }))}
            className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            {SUPPORTED_LANGUAGES.map(lang => (
              <option key={lang.code} value={lang.code}>
                {lang.name}
              </option>
            ))}
          </select>
        </div>

        {/* Font Size */}
        <div className="bg-white p-6 rounded-lg shadow-sm mb-6">
          <h3 className="font-semibold text-lg mb-4">{t.fontSize}</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t.originalFont}: {localSettings.fontSize.original}px
              </label>
              <input
                type="range"
                min="12"
                max="24"
                value={localSettings.fontSize.original}
                onChange={(e) => setLocalSettings(prev => ({
                  ...prev,
                  fontSize: {
                    ...prev.fontSize,
                    original: Number(e.target.value)
                  }
                }))}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t.translatedFont}: {localSettings.fontSize.translated}px
              </label>
              <input
                type="range"
                min="12"
                max="24"
                value={localSettings.fontSize.translated}
                onChange={(e) => setLocalSettings(prev => ({
                  ...prev,
                  fontSize: {
                    ...prev.fontSize,
                    translated: Number(e.target.value)
                  }
                }))}
                className="w-full"
              />
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex justify-end">
          <button
            onClick={handleSave}
            disabled={!hasChanges}
            className={`px-6 py-2 rounded-lg transition-colors ${
              hasChanges
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-gray-200 text-gray-400 cursor-not-allowed'
            }`}
          >
            {t.saveSettings}
          </button>
        </div>
      </div>
    </div>
  )
}
