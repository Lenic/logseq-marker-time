import { describe, expect, it } from 'vitest'
import { extract, hasMarker } from '../src/features/marker'

describe('extract', () => {
  it('strips a marker and returns its time', () => {
    expect(extract('Write report @done(2026-12-10 14:54)')).toEqual({
      text: 'Write report',
      found: [['done', '2026-12-10 14:54']]
    })
  })

  it('handles several markers in one block', () => {
    const r = extract('Task @confirm(2026-12-01) @drop(2026-12-10 14:55)')
    expect(r.text).toBe('Task')
    expect(r.found).toEqual([['confirm', '2026-12-01'], ['drop', '2026-12-10 14:55']])
  })

  it('leaves markers inside inline code alone', () => {
    const r = extract('Use `@done(time)` to mark')
    expect(r.text).toBe('Use `@done(time)` to mark')
    expect(r.found).toEqual([])
  })

  it('ignores unknown markers', () => {
    expect(extract('x @foo(1)').found).toEqual([])
  })
})

describe('hasMarker', () => {
  it('detects known markers only', () => {
    expect(hasMarker('a @drop(2026-12-10)')).toBe(true)
    expect(hasMarker('a @foo(1)')).toBe(false)
    expect(hasMarker(undefined)).toBe(false)
  })
})
