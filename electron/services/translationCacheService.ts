import { getDatabase, commitChanges } from './database'
import { TranslationRecord } from '../../shared/types/models'
import { randomUUID } from 'crypto'

export class TranslationCacheService {
  // Save a translation
  saveTranslation(translation: Omit<TranslationRecord, 'id'> & { id?: string }): TranslationRecord {
    const db = getDatabase()
    const id = translation.id || randomUUID()
    
    const fullTranslation: TranslationRecord = {
      id,
      bookId: translation.bookId,
      chapterId: translation.chapterId,
      paragraphId: translation.paragraphId,
      originalText: translation.originalText,
      translatedText: translation.translatedText,
      targetLanguage: translation.targetLanguage,
      translatedAt: translation.translatedAt,
      engineType: translation.engineType
    }
    
    db.translations[id] = fullTranslation
    commitChanges()
    
    return fullTranslation
  }
  
  // Get a specific translation
  getTranslation(
    bookId: string, 
    chapterId: string, 
    paragraphId: string,
    targetLanguage?: string
  ): TranslationRecord | null {
    const db = getDatabase()
    const translations = Object.values(db.translations) as TranslationRecord[]
    
    const matches = translations.filter(t => 
      t.bookId === bookId && 
      t.chapterId === chapterId && 
      t.paragraphId === paragraphId &&
      (!targetLanguage || t.targetLanguage === targetLanguage)
    )
    
    if (matches.length === 0) {
      return null
    }
    
    // Return the most recent translation
    return matches.sort((a, b) => 
      new Date(b.translatedAt).getTime() - new Date(a.translatedAt).getTime()
    )[0]
  }
  
  // Get all translations for a chapter
  getChapterTranslations(bookId: string, chapterId: string, targetLanguage?: string): TranslationRecord[] {
    const db = getDatabase()
    const translations = Object.values(db.translations) as TranslationRecord[]
    
    return translations
      .filter(t => 
        t.bookId === bookId && 
        t.chapterId === chapterId &&
        (!targetLanguage || t.targetLanguage === targetLanguage)
      )
      .sort((a, b) => a.paragraphId.localeCompare(b.paragraphId))
  }
  
  // Delete all translations for a book
  deleteBookTranslations(bookId: string): void {
    const db = getDatabase()
    const translations = Object.values(db.translations) as TranslationRecord[]
    
    translations.forEach(t => {
      if (t.bookId === bookId) {
        delete db.translations[t.id]
      }
    })
    
    commitChanges()
  }
  
  // Check if translation exists
  hasTranslation(
    bookId: string, 
    chapterId: string, 
    paragraphId: string,
    targetLanguage: string
  ): boolean {
    const db = getDatabase()
    const translations = Object.values(db.translations) as TranslationRecord[]
    
    return translations.some(t => 
      t.bookId === bookId && 
      t.chapterId === chapterId && 
      t.paragraphId === paragraphId &&
      t.targetLanguage === targetLanguage
    )
  }
  
  // Delete a specific translation (for retranslation)
  deleteTranslation(
    bookId: string,
    chapterId: string,
    paragraphId: string,
    targetLanguage?: string
  ): void {
    const db = getDatabase()
    const translations = Object.values(db.translations) as TranslationRecord[]
    
    translations.forEach(t => {
      if (t.bookId === bookId && 
          t.chapterId === chapterId && 
          t.paragraphId === paragraphId &&
          (!targetLanguage || t.targetLanguage === targetLanguage)) {
        delete db.translations[t.id]
      }
    })
    
    commitChanges()
  }
}

export const translationCacheService = new TranslationCacheService()
