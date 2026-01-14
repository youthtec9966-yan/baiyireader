import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore'
import { Book } from '../types'

export function BookshelfView() {
  const { books, setBooks, addBook, removeBook, setSelectedBook, setCurrentView, setIsLoading, setError, t } = useStore()
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)

  // Load books on mount
  useEffect(() => {
    loadBooks()
  }, [])

  const loadBooks = async () => {
    try {
      const loadedBooks = await window.electronAPI.getAllBooks() as Book[]
      setBooks(loadedBooks)
    } catch (error) {
      setError('Failed to load books')
      console.error('Load books error:', error)
    }
  }

  const handleImport = async () => {
    try {
      setIsLoading(true)
      const result = await window.electronAPI.importEpub() as { success: boolean; book?: Book; error?: string }
      
      if (result.success && result.book) {
        addBook(result.book)
      } else if (result.error && result.error !== 'No file selected') {
        setError(result.error)
      }
    } catch (error) {
      setError('Failed to import book')
      console.error('Import error:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleBookClick = (book: Book) => {
    setSelectedBook(book)
    setCurrentView('reading')
  }

  const handleDeleteClick = (e: React.MouseEvent, bookId: string) => {
    e.stopPropagation()
    setDeleteConfirm(bookId)
  }

  const handleConfirmDelete = async (bookId: string) => {
    try {
      setIsLoading(true)
      const result = await window.electronAPI.deleteBook(bookId) as { success: boolean; error?: string }
      
      if (result.success) {
        removeBook(bookId)
      } else if (result.error) {
        setError(result.error)
      }
    } catch (error) {
      setError('Failed to delete book')
      console.error('Delete error:', error)
    } finally {
      setIsLoading(false)
      setDeleteConfirm(null)
    }
  }

  return (
    <div className="h-full p-6 overflow-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-800">{t.myBookshelf}</h2>
        <button 
          onClick={handleImport}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
        >
          <span>+</span>
          <span>{t.importBook}</span>
        </button>
      </div>

      {/* Book Grid */}
      {books.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 text-gray-400">
          <div className="text-6xl mb-4">📚</div>
          <p className="text-lg">{t.emptyBookshelf}</p>
          <p className="text-sm">{t.emptyBookshelfHint}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {books.map((book) => (
            <div
              key={book.id}
              className="group relative cursor-pointer"
              onClick={() => handleBookClick(book)}
            >
              {/* Book Cover */}
              <div className="aspect-[3/4] bg-gray-200 rounded-lg overflow-hidden shadow-md hover:shadow-lg transition-shadow">
                {book.coverPath ? (
                  <img
                    src={book.coverPath}
                    alt={book.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-400 to-purple-500 text-white p-4">
                    <span className="text-center font-medium line-clamp-3">{book.title}</span>
                  </div>
                )}
              </div>

              {/* Book Info */}
              <div className="mt-2">
                <h3 className="font-medium text-gray-800 truncate" title={book.title}>
                  {book.title}
                </h3>
                <p className="text-sm text-gray-500 truncate" title={book.author}>
                  {book.author}
                </p>
              </div>

              {/* Delete Button */}
              <button
                onClick={(e) => handleDeleteClick(e, book.id)}
                className="absolute top-2 right-2 w-8 h-8 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center hover:bg-red-600"
                title={t.deleteBook}
              >
                ×
              </button>

              {/* Delete Confirmation */}
              {deleteConfirm === book.id && (
                <div 
                  className="absolute inset-0 bg-black bg-opacity-50 rounded-lg flex items-center justify-center"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="bg-white p-4 rounded-lg shadow-lg text-center">
                    <p className="text-sm mb-3">{t.confirmDelete}</p>
                    <div className="flex gap-2 justify-center">
                      <button
                        onClick={() => setDeleteConfirm(null)}
                        className="px-3 py-1 text-sm bg-gray-200 rounded hover:bg-gray-300"
                      >
                        {t.cancel}
                      </button>
                      <button
                        onClick={() => handleConfirmDelete(book.id)}
                        className="px-3 py-1 text-sm bg-red-500 text-white rounded hover:bg-red-600"
                      >
                        {t.delete}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
