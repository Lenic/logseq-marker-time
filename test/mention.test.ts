import { describe, expect, it } from 'vitest'
import { hasMention, linkMentions } from '../src/features/mention'

describe('linkMentions', () => {
  it('links a mention, including CJK names', () => {
    expect(linkMentions('Ask @Dave and @小明')).toEqual({
      text: 'Ask [@Dave]([[Dave]]) and [@小明]([[小明]])',
      names: ['Dave', '小明']
    })
  })

  it('skips emails, URLs, inline code, existing links and markers', () => {
    for (const s of [
      'mail me@example.com',
      'see https://x.com/@dave',
      'code `@Dave`',
      'already [@Dave]([[Dave]])',
      'page [[@Dave]]',
      'done @done(2026-12-10)'
    ]) {
      expect(linkMentions(s).names, s).toEqual([])
      expect(hasMention(s), s).toBe(false)
    }
  })
})
