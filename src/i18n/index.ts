import type { Messages } from './en';

// Messages follow Logseq's language setting (Settings → General → Language).
// The plugin API has no "language changed" event, so callers read the setting again before
// showing a message: a switch then takes effect without reloading the plugin.
import { en } from './en';
import { ja } from './ja';
import { zhCN } from './zh-CN';

export type { Messages } from './en';

export type Locale = 'en' | 'zh-CN' | 'ja';

const LOCALES: Readonly<Record<Locale, Messages>> = { en, 'zh-CN': zhCN, ja };

// Logseq language code → our locale. Every Chinese variant (zh-CN, zh-Hant) uses Simplified
// Chinese; anything we don't translate falls back to English.
export function pickLocale(language: unknown): Locale {
  const code = (typeof language === 'string' ? language : '').replace(/^:/, '').toLowerCase();
  if (code === 'zh' || code.startsWith('zh-')) return 'zh-CN';
  if (code === 'ja' || code.startsWith('ja-')) return 'ja';
  return 'en';
}

export function messagesFor(locale: Locale): Messages {
  return LOCALES[locale];
}
