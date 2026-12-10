// "@done(2026-11-25 17:07)" markers. Same rule as the DEVONthink import: every marker gets
// its own tag and "<marker>-time" property.

export const MARKERS = ['done', 'date', 'confirm', 'update', 'revert', 'drop'] as const
export type Marker = typeof MARKERS[number]

const NAMES = MARKERS.join('|')
const MARKER_RE = new RegExp(String.raw`\s*@(${NAMES})\(([^)]*)\)`, 'g')
const HAS_MARKER_RE = new RegExp(String.raw`@(${NAMES})\(`)

export function isMarker (s: string): s is Marker {
  return (MARKERS as readonly string[]).includes(s)
}

export function hasMarker (text: unknown): text is string {
  return typeof text === 'string' && HAS_MARKER_RE.test(text)
}

export interface Extracted {
  text: string
  found: Array<[Marker, string]>
}

// Strip markers outside inline code.
export function extract (text: string): Extracted {
  const found: Array<[Marker, string]> = []
  const parts = text.split(/(`[^`]*`)/)
  for (let i = 0; i < parts.length; i += 2) {
    parts[i] = parts[i].replace(MARKER_RE, (_, marker: Marker, time: string) => {
      found.push([marker, time.trim()])
      return ''
    })
  }
  return { text: parts.join('').replace(/[ \t]+$/gm, ''), found }
}
