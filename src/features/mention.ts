// "@Dave" → "[@Dave]([[Dave]])". Name = letters/digits/_/- (incl. CJK); not preceded by a
// word char, "/", "[" or "@" (skips emails, URLs, existing links); not followed by "(" (markers).
const MENTION_RE = /(?<![\p{L}\p{N}_\/\[@.-])@([\p{L}\p{N}_][\p{L}\p{N}_-]*)(?![\p{L}\p{N}_(-])/gu
// Segments left untouched: inline code, [[page refs]], markdown links, URLs
const PROTECT_RE = /(`[^`]*`|\[\[[^\]]*\]\]|\[[^\]]*\]\([^)]*\)|[a-zA-Z][\w+.-]*:\/\/\S+)/

export interface Linked {
  text: string
  names: string[]
}

// Wrap @mentions as links to the person's page.
export function linkMentions (text: string): Linked {
  const names: string[] = []
  const parts = text.split(PROTECT_RE)
  for (let i = 0; i < parts.length; i += 2) {
    parts[i] = parts[i].replace(MENTION_RE, (_, name: string) => {
      names.push(name)
      return `[@${name}]([[${name}]])`
    })
  }
  return { text: parts.join(''), names }
}

export function hasMention (text: unknown): text is string {
  if (typeof text !== 'string' || !text.includes('@')) return false
  return text.split(PROTECT_RE).some((part, i) => i % 2 === 0 && new RegExp(MENTION_RE.source, 'u').test(part))
}
