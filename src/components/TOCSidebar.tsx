import { TOCItem } from '../types'
import { useStore } from '../store/useStore'

interface TOCSidebarProps {
  toc: TOCItem[]
  currentChapterId?: string
  onChapterSelect: (chapterId: string) => void
  onClose: () => void
}

export function TOCSidebar({ toc, currentChapterId, onChapterSelect, onClose }: TOCSidebarProps) {
  const { t } = useStore()
  const renderTocItem = (item: TOCItem, depth: number = 0) => {
    const isActive = item.id === currentChapterId || item.href === currentChapterId
    
    return (
      <div key={item.id}>
        <button
          onClick={() => onChapterSelect(item.href || item.id)}
          className={`w-full text-left px-4 py-2 hover:bg-gray-100 transition-colors ${
            isActive ? 'bg-blue-50 text-blue-600 font-medium' : 'text-gray-700'
          }`}
          style={{ paddingLeft: `${16 + depth * 16}px` }}
        >
          <span className="line-clamp-2">{item.title}</span>
        </button>
        {item.children && item.children.length > 0 && (
          <div>
            {item.children.map(child => renderTocItem(child, depth + 1))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="w-64 bg-white border-r border-gray-200 flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200">
        <h3 className="font-semibold text-gray-800">{t.tocTitle}</h3>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600"
        >
          ✕
        </button>
      </div>

      {/* TOC List */}
      <div className="flex-1 overflow-auto">
        {toc.length === 0 ? (
          <div className="p-4 text-gray-400 text-center">
            {t.noToc}
          </div>
        ) : (
          toc.map(item => renderTocItem(item))
        )}
      </div>
    </div>
  )
}
