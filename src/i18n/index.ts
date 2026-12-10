// Messages follow Logseq's language setting (Settings → General → Language).
// The plugin API has no "language changed" event, so the setting is read again before
// every message: messages are rare, and a switch takes effect without reloading the plugin.
import { en, type Messages } from './en'
import { ja } from './ja'
import { zhCN } from './zh-CN'

export type { Messages, Missing } from './en'

export type Locale = 'en' | 'zh-CN' | 'ja'

const LOCALES: Record<Locale, Messages> = { en, 'zh-CN': zhCN, ja }

// Logseq language code → our locale. Every Chinese variant (zh-CN, zh-Hant) uses
// Simplified Chinese; anything we don't translate falls back to English.
export function pickLocale (language: unknown): Locale {
  const code = String(language ?? '').replace(/^:/, '').toLowerCase()
  if (code === 'zh' || code.startsWith('zh-')) return 'zh-CN'
  if (code === 'ja' || code.startsWith('ja-')) return 'ja'
  return 'en'
}

let current: Messages = en

// Messages in the current Logseq language (last known one if the setting can't be read)
export async function messages (): Promise<Messages> {
  try {
    const configs = await logseq.App.getUserConfigs()
    current = LOCALES[pickLocale(configs.preferredLanguage)]
  } catch (e) {
    console.warn('[i18n]', 'reading the language failed', e)
  }
  return current
}

export function messagesFor (locale: Locale): Messages {
  return LOCALES[locale]
}

// Key for editing a read-only block, written the way the platform does
export function editShortcut (userAgent = navigator.userAgent): string {
  return /Mac|iPhone|iPad/.test(userAgent) ? '⌥ Enter' : 'Alt+Enter'
}
