import { describe, expect, it } from 'vitest'
import { type Locale, editShortcut, messagesFor, pickLocale } from '../src/i18n'

describe('pickLocale', () => {
  it('maps Logseq language codes', () => {
    expect(pickLocale('zh-CN')).toBe('zh-CN')
    expect(pickLocale('zh-Hant')).toBe('zh-CN')   // Traditional falls back to Simplified
    expect(pickLocale(':zh-Hant')).toBe('zh-CN')
    expect(pickLocale('ja')).toBe('ja')
    expect(pickLocale('en')).toBe('en')
    expect(pickLocale('de')).toBe('en')
    expect(pickLocale(undefined)).toBe('en')
  })
})

describe('messages', () => {
  const locales: Locale[] = ['en', 'zh-CN', 'ja']

  it.each(locales)('%s renders every message', locale => {
    const m = messagesFor(locale)
    const all = [
      m.started,
      ...Object.values(m.features),
      m.startFailed(m.features.drop, 'boom'),
      m.linked(['Dave', '小明']),
      m.converted([['done', '2026-12-10 14:54'], ['drop', '2026-12-10 14:55']]),
      m.notConverted([{ tag: 'done', prop: 'done-time' }, { prop: 'drop-time' }]),
      m.convertFailed('boom'),
      m.graphSwitched('work'),
      m.readonlyHint('Alt+Enter'),
      m.dropFailed('boom')
    ]
    for (const s of all) {
      expect(s).toBeTruthy()
      expect(s).not.toMatch(/undefined|false|\[object/)
    }
  })

  it('keeps the Chinese wording of the original messages', () => {
    const m = messagesFor('zh-CN')
    expect(m.linked(['Dave', '小明'])).toBe('已链接：@Dave，@小明')
    expect(m.notConverted([{ tag: 'done', prop: 'done-time' }, { prop: 'drop-time' }]))
      .toBe('未转换：找不到 标签 #done 和 属性 done-time、属性 drop-time（详情见开发者工具 Console 中的 [marker-time] 日志）')
    expect(m.readonlyHint('⌥ Enter')).toBe('只读块：按 ⌥ Enter 编辑')
  })
})

describe('editShortcut', () => {
  it('uses the platform notation', () => {
    expect(editShortcut('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Logseq/2.0.4')).toBe('⌥ Enter')
    expect(editShortcut('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Logseq/2.0.4')).toBe('Alt+Enter')
    expect(editShortcut('Mozilla/5.0 (X11; Linux x86_64) Logseq/2.0.4')).toBe('Alt+Enter')
  })
})
