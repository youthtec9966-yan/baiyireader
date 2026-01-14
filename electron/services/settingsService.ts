import { getDatabase, commitChanges } from './database'
import { AppSettings, DEFAULT_SETTINGS } from '../../shared/types/models'

export class SettingsService {
  // Get all settings
  getSettings(): AppSettings {
    const db = getDatabase()
    const settings = db.settings as Record<string, unknown>
    
    if (Object.keys(settings).length === 0) {
      // Return default settings if none exist
      return { ...DEFAULT_SETTINGS }
    }
    
    // Merge with defaults to ensure all fields exist
    return {
      translationEngine: (settings.translationEngine as AppSettings['translationEngine']) || DEFAULT_SETTINGS.translationEngine,
      targetLanguage: (settings.targetLanguage as string) || DEFAULT_SETTINGS.targetLanguage,
      fontSize: (settings.fontSize as AppSettings['fontSize']) || DEFAULT_SETTINGS.fontSize,
      theme: (settings.theme as AppSettings['theme']) || DEFAULT_SETTINGS.theme,
      useAdvancedMode: (settings.useAdvancedMode as boolean) ?? DEFAULT_SETTINGS.useAdvancedMode
    }
  }
  
  // Save all settings
  saveSettings(settings: AppSettings): void {
    const db = getDatabase()
    
    db.settings = {
      translationEngine: settings.translationEngine,
      targetLanguage: settings.targetLanguage,
      fontSize: settings.fontSize,
      theme: settings.theme,
      useAdvancedMode: settings.useAdvancedMode
    }
    
    commitChanges()
  }
  
  // Update a single setting
  updateSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]): void {
    const db = getDatabase()
    const settings = db.settings as Record<string, unknown>
    settings[key] = value
    commitChanges()
  }
  
  // Get a single setting
  getSetting<K extends keyof AppSettings>(key: K): AppSettings[K] | null {
    const db = getDatabase()
    const settings = db.settings as Record<string, unknown>
    return (settings[key] as AppSettings[K]) || null
  }
}

export const settingsService = new SettingsService()
