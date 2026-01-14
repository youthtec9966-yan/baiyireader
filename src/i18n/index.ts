import { UILanguage, Translations, UI_LANGUAGES } from './locales'
import { en } from './en'
import { zhCN } from './zh-CN'

const translations: Record<UILanguage, Translations> = {
  'en': en,
  'zh-CN': zhCN,
  'zh-TW': zhCN, // Fallback to zh-CN for now
  'ja': en,      // Fallback to English
  'ko': en,
  'fr': en,
  'de': en,
  'es': en,
  'ru': en,
}

export function getTranslations(lang: UILanguage): Translations {
  return translations[lang] || translations['en']
}

export function detectSystemLanguage(): UILanguage {
  const systemLang = navigator.language || 'en'
  
  // Check for exact match
  if (systemLang in translations) {
    return systemLang as UILanguage
  }
  
  // Check for language prefix match
  const prefix = systemLang.split('-')[0]
  for (const lang of UI_LANGUAGES) {
    if (lang.code.startsWith(prefix)) {
      return lang.code
    }
  }
  
  return 'en'
}

export { UI_LANGUAGES, type UILanguage, type Translations }
