import { getDatabase, commitChanges } from './database'
import { ParagraphMapping } from '../../shared/types/models'
import { randomUUID } from 'crypto'

export class ParagraphMapper {
  // Create a mapping between original and translated paragraphs
  createMapping(
    bookId: string,
    chapterId: string,
    originalParagraphId: string,
    translatedParagraphId: string
  ): ParagraphMapping {
    const db = getDatabase()
    const id = randomUUID()
    
    const mapping: ParagraphMapping = {
      id,
      bookId,
      chapterId,
      originalParagraphId,
      translatedParagraphId
    }
    
    db.paragraphMappings[id] = mapping
    commitChanges()
    
    return mapping
  }
  
  // Get mapping by original paragraph ID
  getMappingByOriginal(
    bookId: string,
    chapterId: string,
    originalParagraphId: string
  ): ParagraphMapping | null {
    const db = getDatabase()
    const mappings = Object.values(db.paragraphMappings) as ParagraphMapping[]
    
    return mappings.find(m => 
      m.bookId === bookId && 
      m.chapterId === chapterId && 
      m.originalParagraphId === originalParagraphId
    ) || null
  }
  
  // Get mapping by translated paragraph ID
  getMappingByTranslated(
    bookId: string,
    chapterId: string,
    translatedParagraphId: string
  ): ParagraphMapping | null {
    const db = getDatabase()
    const mappings = Object.values(db.paragraphMappings) as ParagraphMapping[]
    
    return mappings.find(m => 
      m.bookId === bookId && 
      m.chapterId === chapterId && 
      m.translatedParagraphId === translatedParagraphId
    ) || null
  }
  
  // Get all mappings for a chapter
  getChapterMappings(bookId: string, chapterId: string): ParagraphMapping[] {
    const db = getDatabase()
    const mappings = Object.values(db.paragraphMappings) as ParagraphMapping[]
    
    return mappings.filter(m => 
      m.bookId === bookId && 
      m.chapterId === chapterId
    )
  }
  
  // Delete all mappings for a book
  deleteBookMappings(bookId: string): void {
    const db = getDatabase()
    const mappings = Object.values(db.paragraphMappings) as ParagraphMapping[]
    
    mappings.forEach(m => {
      if (m.bookId === bookId) {
        delete db.paragraphMappings[m.id]
      }
    })
    
    commitChanges()
  }
  
  // Create mappings for a chapter (1:1 mapping based on paragraph order)
  createChapterMappings(
    bookId: string,
    chapterId: string,
    originalParagraphIds: string[],
    translatedParagraphIds: string[]
  ): ParagraphMapping[] {
    const mappings: ParagraphMapping[] = []
    const count = Math.min(originalParagraphIds.length, translatedParagraphIds.length)
    
    for (let i = 0; i < count; i++) {
      const mapping = this.createMapping(
        bookId,
        chapterId,
        originalParagraphIds[i],
        translatedParagraphIds[i]
      )
      mappings.push(mapping)
    }
    
    return mappings
  }
}

export const paragraphMapper = new ParagraphMapper()
