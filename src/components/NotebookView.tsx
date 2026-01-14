import { useState, useEffect } from 'react'
import { useStore } from '../store/useStore'
import ReactMarkdown from 'react-markdown'

// 检测文本语言
const detectLanguage = (text: string): string => {
  if (/[\u4e00-\u9fa5]/.test(text)) return 'zh-CN'
  if (/[\u3040-\u309f\u30a0-\u30ff]/.test(text)) return 'ja-JP'
  if (/[\uac00-\ud7af]/.test(text)) return 'ko-KR'
  return 'en-US'
}

interface NotebookEntry {
  id: string
  word: string
  sentence: string
  explanation: string
  bookId: string
  bookTitle: string
  chapterTitle?: string
  createdAt: string
}

// 按书籍分组的笔记
interface GroupedNotes {
  bookId: string
  bookTitle: string
  entries: NotebookEntry[]
}

export function NotebookView() {
  const { t } = useStore()
  const [entries, setEntries] = useState<NotebookEntry[]>([])
  const [expandedBookId, setExpandedBookId] = useState<string | null>(null)
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null)
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  const [exportSuccess, setExportSuccess] = useState<string | null>(null)

  useEffect(() => {
    loadEntries()
  }, [])

  const loadEntries = async () => {
    try {
      const data = await window.electronAPI.getNotebookEntries() as NotebookEntry[]
      setEntries(data)
      // 默认展开第一本书
      if (data.length > 0) {
        const firstBookId = data[0].bookId
        setExpandedBookId(firstBookId)
      }
    } catch (error) {
      console.error('Load notebook entries error:', error)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await window.electronAPI.deleteNotebookEntry(id)
      setEntries(entries.filter(e => e.id !== id))
    } catch (error) {
      console.error('Delete entry error:', error)
    }
  }

  const handleSpeak = (id: string, word: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setSpeakingId(id)
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(word)
    utterance.lang = detectLanguage(word)
    utterance.rate = 0.9
    utterance.onend = () => setSpeakingId(null)
    utterance.onerror = () => setSpeakingId(null)
    window.speechSynthesis.speak(utterance)
  }

  // 按书籍分组
  const groupedNotes: GroupedNotes[] = entries.reduce((acc, entry) => {
    const existing = acc.find(g => g.bookId === entry.bookId)
    if (existing) {
      existing.entries.push(entry)
    } else {
      acc.push({
        bookId: entry.bookId,
        bookTitle: entry.bookTitle,
        entries: [entry]
      })
    }
    return acc
  }, [] as GroupedNotes[])

  // 判断是否为摘抄
  const isExcerpt = (word: string) => word.includes('摘抄') || word.includes('Excerpt')

  // 导出单本书的笔记为 Markdown
  const exportBookNotes = (group: GroupedNotes) => {
    let markdown = `# 📚 ${group.bookTitle}\n\n`
    markdown += `> ${t.exportTime}：${new Date().toLocaleString()}\n\n`
    markdown += `---\n\n`

    // 按章节分组
    const byChapter: Record<string, NotebookEntry[]> = {}
    group.entries.forEach(entry => {
      const chapter = entry.chapterTitle || t.unknownChapter
      if (!byChapter[chapter]) byChapter[chapter] = []
      byChapter[chapter].push(entry)
    })

    Object.entries(byChapter).forEach(([chapter, chapterEntries]) => {
      markdown += `## 📖 ${chapter}\n\n`
      
      chapterEntries.forEach(entry => {
        if (isExcerpt(entry.word)) {
          // 摘抄
          markdown += `### ✏️ ${t.excerptLabel}\n\n`
          markdown += `> ${entry.sentence}\n\n`
        } else {
          // 生词
          markdown += `### 🔤 ${entry.word}\n\n`
          markdown += `**${t.contextLabel}：** ${entry.sentence}\n\n`
          if (entry.explanation) {
            markdown += `**${t.explanationLabel}：**\n\n${entry.explanation}\n\n`
          }
        }
        markdown += `---\n\n`
      })
    })

    // 下载文件
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${group.bookTitle}_${t.notebook}.md`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)

    setExportSuccess(group.bookTitle)
    setTimeout(() => setExportSuccess(null), 2000)
  }

  // 导出所有笔记
  const exportAllNotes = () => {
    let markdown = `# 📝 ${t.notebook}\n\n`
    markdown += `> ${t.exportTime}：${new Date().toLocaleString()}\n\n`
    markdown += `> ${groupedNotes.length} ${t.books}，${entries.length} ${t.notesCount}\n\n`
    markdown += `---\n\n`

    groupedNotes.forEach(group => {
      markdown += `# 📚 ${group.bookTitle}\n\n`

      // 按章节分组
      const byChapter: Record<string, NotebookEntry[]> = {}
      group.entries.forEach(entry => {
        const chapter = entry.chapterTitle || t.unknownChapter
        if (!byChapter[chapter]) byChapter[chapter] = []
        byChapter[chapter].push(entry)
      })

      Object.entries(byChapter).forEach(([chapter, chapterEntries]) => {
        markdown += `## 📖 ${chapter}\n\n`
        
        chapterEntries.forEach(entry => {
          if (isExcerpt(entry.word)) {
            markdown += `### ✏️ ${t.excerptLabel}\n\n> ${entry.sentence}\n\n`
          } else {
            markdown += `### 🔤 ${entry.word}\n\n`
            markdown += `**${t.contextLabel}：** ${entry.sentence}\n\n`
            if (entry.explanation) {
              markdown += `**${t.explanationLabel}：**\n\n${entry.explanation}\n\n`
            }
          }
        })
      })
      markdown += `---\n\n`
    })

    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${t.notebook}_${new Date().toISOString().split('T')[0]}.md`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)

    setExportSuccess('all')
    setTimeout(() => setExportSuccess(null), 2000)
  }

  if (entries.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-gray-400">
        <div className="text-4xl mb-4">📝</div>
        <div>{t.emptyNotebook}</div>
        <div className="text-sm mt-2">{t.emptyNotebookHint}</div>
      </div>
    )
  }

  return (
    <div className="h-full p-6 overflow-auto">
      <div className="max-w-3xl mx-auto">
        {/* 标题和导出按钮 */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">{t.notebook}</h2>
            <p className="text-sm text-gray-500 mt-1">
              {groupedNotes.length} {t.books}，{entries.length} {t.notesCount}
            </p>
          </div>
          <button
            onClick={exportAllNotes}
            className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 flex items-center gap-2"
          >
            📥 {t.exportAll}
          </button>
        </div>

        {/* 导出成功提示 */}
        {exportSuccess && (
          <div className="mb-4 p-3 bg-green-100 text-green-700 rounded-lg">
            ✅ {exportSuccess === 'all' ? t.allNotes : exportSuccess} {t.exportSuccess}
          </div>
        )}

        {/* 按书籍分组显示 */}
        <div className="space-y-4">
          {groupedNotes.map(group => (
            <div key={group.bookId} className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              {/* 书籍标题 */}
              <div
                className="flex items-center justify-between p-4 bg-gray-50 cursor-pointer hover:bg-gray-100"
                onClick={() => setExpandedBookId(expandedBookId === group.bookId ? null : group.bookId)}
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl">📚</span>
                  <div>
                    <h3 className="font-semibold text-gray-800">{group.bookTitle}</h3>
                    <p className="text-sm text-gray-500">{group.entries.length} {t.notesCount}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      exportBookNotes(group)
                    }}
                    className="px-3 py-1 text-sm text-blue-600 hover:bg-blue-50 rounded"
                  >
                    📥 {t.export}
                  </button>
                  <span className="text-gray-400">
                    {expandedBookId === group.bookId ? '▼' : '▶'}
                  </span>
                </div>
              </div>

              {/* 笔记列表 */}
              {expandedBookId === group.bookId && (
                <div className="divide-y divide-gray-100">
                  {group.entries.map(entry => {
                    const excerpt = isExcerpt(entry.word)
                    return (
                      <div key={entry.id} className="p-4">
                        {/* 笔记头部 */}
                        <div
                          className="flex items-center justify-between cursor-pointer"
                          onClick={() => setExpandedEntryId(expandedEntryId === entry.id ? null : entry.id)}
                        >
                          <div className="flex items-center gap-2">
                            {excerpt ? (
                              <span className="text-gray-600">✏️ {t.excerptLabel}</span>
                            ) : (
                              <>
                                <span className="font-semibold text-blue-600">{entry.word}</span>
                                <button
                                  onClick={(e) => handleSpeak(entry.id, entry.word, e)}
                                  className={`p-1 rounded-full hover:bg-gray-100 ${
                                    speakingId === entry.id ? 'text-blue-500 animate-pulse' : 'text-gray-400'
                                  }`}
                                >
                                  🔊
                                </button>
                              </>
                            )}
                            {entry.chapterTitle && (
                              <span className="text-xs text-gray-400">· {entry.chapterTitle}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-400">
                              {new Date(entry.createdAt).toLocaleDateString()}
                            </span>
                            <span className="text-gray-400">
                              {expandedEntryId === entry.id ? '▼' : '▶'}
                            </span>
                          </div>
                        </div>

                        {/* 展开内容 */}
                        {expandedEntryId === entry.id && (
                          <div className="mt-3 pl-4 border-l-2 border-gray-200">
                            <div className="p-3 bg-gray-50 rounded-lg mb-3">
                              <div className="text-xs text-gray-500 mb-1">
                                {excerpt ? t.excerptLabel : t.contextLabel}
                              </div>
                              <div className="text-gray-700 whitespace-pre-wrap">{entry.sentence}</div>
                            </div>

                            {!excerpt && entry.explanation && (
                              <div className="prose prose-sm max-w-none mb-3">
                                <ReactMarkdown>{entry.explanation}</ReactMarkdown>
                              </div>
                            )}

                            <button
                              onClick={() => handleDelete(entry.id)}
                              className="text-red-500 hover:text-red-600 text-sm"
                            >
                              🗑️ {t.delete}
                            </button>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
