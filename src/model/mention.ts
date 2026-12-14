// "@Dave" → "[@Dave]([[Dave]])": a mention becomes a link to the person's page (see MEMORY.md,
// section 5.4). Pure: no Logseq calls.

// A name starts with an uppercase letter (any script), a Chinese or Japanese character (kanji,
// hiragana, katakana), then goes on with letters, digits, "_" and "-". Anything else after the
// "@" ("@me", "@002", "@types") is not a name. (12-14, see MEMORY.md, section 5.4)
const FIRST = String.raw`\p{Lu}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}`;
const REST = String.raw`\p{L}\p{N}_\-`;
// Chinese and Japanese punctuation (、。，！？「」（）“”…— and the like): the punctuation in the
// CJK symbols block, the full-width forms, and the dashes, quotes and dots Chinese text uses.
// ASCII punctuation is not among them.
const CJK_PUNCTUATION = [
  ...Array.from({ length: 0x40 }, (_, i) => 0x3000 + i),
  ...Array.from({ length: 0xf0 }, (_, i) => 0xff00 + i),
  ...Array.from({ length: 0x18 }, (_, i) => 0x2010 + i),
  0xb7,
]
  .map((cp) => String.fromCodePoint(cp))
  .filter((ch) => /\p{P}/u.test(ch))
  .join('');
// The "@" comes at the start of a line, after whitespace or after Chinese or Japanese punctuation:
// not in an email, a URL, a link or the middle of a word. The name is not followed by "(" (markers
// like @done(…)) or "/" (package names like @types/node).
const MENTION_RE = new RegExp(String.raw`(?<![^\s${CJK_PUNCTUATION}])@([${FIRST}][${REST}]*)(?![${REST}(/])`, 'gu');
// What may come right before the "@" of a mention: the start, whitespace or that punctuation
export const MENTION_START_RE = new RegExp(String.raw`(?:^|[\s${CJK_PUNCTUATION}])$`, 'u');
// A whole name, as a mention can link it
export const NAME_RE = new RegExp(String.raw`^[${FIRST}][${REST}]*$`, 'u');
// A character that may continue a name
export const NAME_CHAR_RE = new RegExp(String.raw`[${REST}]`, 'u');
// Left alone: code blocks, inline code, [[page refs]], markdown links, URLs
const PROTECTED_RE = /```[\s\S]*?(?:```|$)|`[^`\n]*`|\[\[[^\]]*\]\]|\[[^\]]*\]\([^)]*\)|[a-zA-Z][\w+.-]*:\/\/\S+/g;

export interface Mention {
  name: string;
  raw: string; // "@Dave"
  start: number;
  end: number;
}

function protectedRanges(text: string): [number, number][] {
  return [...text.matchAll(PROTECTED_RE)].map((m) => [m.index, m.index + m[0].length]);
}

// Inside code, a page reference, a link or a URL: no mention there. Inline code still being typed
// (an opening backtick on the line, not yet closed) counts too.
export function isProtected(text: string, index: number): boolean {
  if (protectedRanges(text).some(([a, b]) => index >= a && index < b)) return true;
  const line = text.slice(text.lastIndexOf('\n', index - 1) + 1, index);
  return (line.match(/`/g)?.length ?? 0) % 2 === 1;
}

// Mentions outside protected text, in the order they appear
export function findMentions(text: string): Mention[] {
  if (!text.includes('@')) return [];
  const ranges = protectedRanges(text);
  const inside = (i: number): boolean => ranges.some(([a, b]) => i >= a && i < b);
  return [...text.matchAll(MENTION_RE)].flatMap((m) => {
    const name = m[1];
    if (name === undefined || inside(m.index)) return [];
    return [{ name, raw: m[0], start: m.index, end: m.index + m[0].length }];
  });
}

export interface Linked {
  text: string;
  names: string[];
}

export function linkMentions(text: string): Linked {
  const mentions = findMentions(text);
  let out = text;
  for (const m of [...mentions].reverse()) {
    out = `${out.slice(0, m.start)}[@${m.name}]([[${m.name}]])${out.slice(m.end)}`;
  }
  return { text: out, names: mentions.map((m) => m.name) };
}
