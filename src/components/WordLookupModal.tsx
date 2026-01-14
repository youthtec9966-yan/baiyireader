import { useState } from 'react'
import { useStore } from '../store/useStore'
import ReactMarkdown from 'react-markdown'

// 检测文本语言
const detectLanguage = (text: string): string => {
  if (/[\u4e00-\u9fa5]/.test(text)) return 'zh-CN'
  if (/[\u3040-\u309f\u30a0-\u30ff]/.test(text)) return 'ja-JP'
  if (/[\uac00-\ud7af]/.test(text)) return 'ko-KR'
  return 'en-US'
}

// 朗读文本
const speakWord = (text: string, onStart?: () => void, onEnd?: () => void) => {
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = detectLanguage(text)
  utterance.rate = 0.9
  if (onStart) utterance.onstart = onStart
  if (onEnd) {
    utterance.onend = onEnd
    utterance.onerror = onEnd
  }
  window.speechSynthesis.speak(utterance)
}

interface WordLookupModalProps {
  word: string
  sentence: string
  explanation: string
  isLoading: boolean
  onClose: () => void
  onSaveToNotebook: () => void
}

export function WordLookupModal({
  word,
  sentence,
  explanation,
  isLoading,
  onClose,
  onSaveToNotebook
}: WordLookupModalProps) {
  const { t } = useStore()
  const [saved, setSaved] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)

  const handleSave = () => {
    onSaveToNotebook()
    setSaved(true)
  }

  const handleSpeak = () => {
    speakWord(word, () => setIsSpeaking(true), () => setIsSpeaking(false))
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-lg w-full mx-4 max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-semibold text-gray-800">
              📖 {t.wordLookup}: <span className="text-blue-600">{word}</span>
            </h3>
            <button
              onClick={handleSpeak}
              className={`p-1.5 rounded-full hover:bg-gray-100 transition-colors ${isSpeaking ? 'text-blue-500 animate-pulse' : 'text-gray-400 hover:text-gray-600'}`}
              title={t.pronounce}
            >
              🔊
            </button>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-4">
          {/* Original sentence */}
          <div className="mb-4 p-3 bg-gray-50 rounded-lg">
            <div className="text-xs text-gray-500 mb-1">{t.contextSentence}</div>
            <div className="text-gray-700">{sentence}</div>
          </div>

          {/* Explanation */}
          <div className="prose prose-sm max-w-none">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                <span className="ml-3 text-gray-500">{t.lookingUp}</span>
              </div>
            ) : (
              <ReactMarkdown
                components={{
                  // 自定义样式
                  h1: ({children}) => <h1 className="text-xl font-bold mt-4 mb-2">{children}</h1>,
                  h2: ({children}) => <h2 className="text-lg font-bold mt-3 mb-2">{children}</h2>,
                  h3: ({children}) => <h3 className="text-base font-bold mt-2 mb-1">{children}</h3>,
                  p: ({children}) => <p className="mb-2 text-gray-700">{children}</p>,
                  ul: ({children}) => <ul className="list-disc pl-5 mb-2">{children}</ul>,
                  ol: ({children}) => <ol className="list-decimal pl-5 mb-2">{children}</ol>,
                  li: ({children}) => <li className="mb-1">{children}</li>,
                  strong: ({children}) => <strong className="font-semibold text-gray-900">{children}</strong>,
                  em: ({children}) => <em className="italic text-gray-600">{children}</em>,
                  code: ({children}) => <code className="bg-gray-100 px-1 rounded text-sm">{children}</code>,
                  blockquote: ({children}) => <blockquote className="border-l-4 border-gray-300 pl-3 italic text-gray-600">{children}</blockquote>,
                }}
              >
                {explanation}
              </ReactMarkdown>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 p-4 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
          >
            {t.close}
          </button>
          <button
            onClick={handleSave}
            disabled={isLoading || saved}
            className={`px-4 py-2 rounded-lg ${
              saved
                ? 'bg-green-500 text-white'
                : 'bg-blue-500 text-white hover:bg-blue-600'
            } disabled:opacity-50`}
          >
            {saved ? t.savedToNotebook : t.saveToNotebook}
          </button>
        </div>
      </div>
    </div>
  )
}
