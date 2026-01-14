import { app } from 'electron'
import path from 'path'
import fs from 'fs'

let dataDir: string = ''
let dbData: {
  books: Record<string, unknown>
  translations: Record<string, unknown>
  paragraphMappings: Record<string, unknown>
  settings: Record<string, unknown>
  bookmarks?: Record<string, unknown>
  [key: string]: Record<string, unknown> | undefined
} = {
  books: {},
  translations: {},
  paragraphMappings: {},
  settings: {}
}

// Debounce timer for saving
let saveTimer: NodeJS.Timeout | null = null
let pendingSave = false

export async function initializeDatabase(): Promise<void> {
  try {
    // Get app data directory
    const userDataPath = app.getPath('userData')
    dataDir = path.join(userDataPath, 'data')
    
    // Ensure data directory exists
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true })
    }
    
    const dbPath = path.join(dataDir, 'library.json')
    
    // Load existing database or create new one
    if (fs.existsSync(dbPath)) {
      const content = fs.readFileSync(dbPath, 'utf-8')
      dbData = JSON.parse(content)
    }
    
    console.log('Database initialized at:', dataDir)
  } catch (error) {
    console.error('Failed to initialize database:', error)
    throw error
  }
}

export function getDatabase() {
  return dbData
}

export function getDataDirectory(): string {
  return dataDir
}

export function closeDatabase(): void {
  // Force save on close
  if (saveTimer) {
    clearTimeout(saveTimer)
    saveTimer = null
  }
  saveDatabase()
}

// Debounced commit - saves after 500ms of no changes, or immediately if 5 seconds have passed
export function commitChanges(): void {
  pendingSave = true
  
  // Clear existing timer
  if (saveTimer) {
    clearTimeout(saveTimer)
  }
  
  // Set new timer - save after 500ms of inactivity
  saveTimer = setTimeout(() => {
    if (pendingSave) {
      saveDatabase()
      pendingSave = false
    }
    saveTimer = null
  }, 500)
}

// Force immediate save (for critical operations)
export function commitChangesImmediate(): void {
  if (saveTimer) {
    clearTimeout(saveTimer)
    saveTimer = null
  }
  saveDatabase()
  pendingSave = false
}

function saveDatabase(): void {
  try {
    const dbPath = path.join(dataDir, 'library.json')
    fs.writeFileSync(dbPath, JSON.stringify(dbData, null, 2), 'utf-8')
    console.log('[Database] Saved to disk')
  } catch (error) {
    console.error('Failed to save database:', error)
  }
}
