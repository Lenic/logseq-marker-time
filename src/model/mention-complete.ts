// Completing "@Na" to "@Name " while typing (see MEMORY.md, section 7). Pure: no DOM, no API.
// The candidates are the pages tagged #Person. Inserting "@Name" is all it does: turning it into a
// link is left to the conversion when the block is left (section 5.4).
import { isProtected, MENTION_START_RE, NAME_CHAR_RE, NAME_RE } from './mention';

export const MAX_CANDIDATES = 8;

export interface Person {
  name: string;
  // When a block last referenced the person's page (ms); 0 when none has
  lastMentioned: number;
}

// The "@query" being typed: from the "@" to the caret
export interface Trigger {
  start: number; // index of the "@"
  query: string;
}

// The "@query" that ends at the caret, if the caret is at the end of one. Not in an email, a URL,
// code or a link, and not in the middle of a word.
export function findTrigger(text: string, caret: number): Trigger | null {
  const before = text.slice(0, caret);
  const m = /@([\p{L}\p{N}_-]*)$/u.exec(before);
  if (!m) return null;
  const start = m.index;
  if (!MENTION_START_RE.test(text.slice(0, start))) return null;
  if (NAME_CHAR_RE.test(text.charAt(caret))) return null;
  if (isProtected(text, start)) return null;
  return { start, query: m[1] ?? '' };
}

export interface Candidate {
  name: string;
  lastMentioned: number;
  // Where the query matches the name, for highlighting
  matchStart: number;
  matchEnd: number;
  // The first of the names that match only past their start (shown after a separator)
  firstInner: boolean;
}

// Names that start with the query first, then names that contain it; within each, the most
// recently mentioned first, then by name. Names a mention cannot link (spaces, punctuation) are
// left out.
export function rankPeople(people: readonly Person[], query: string, max = MAX_CANDIDATES): Candidate[] {
  const q = query.toLowerCase();
  const scored = people.flatMap((p) => {
    if (!NAME_RE.test(p.name)) return [];
    const at = p.name.toLowerCase().indexOf(q);
    return at < 0 ? [] : [{ ...p, at }];
  });
  scored.sort(
    (a, b) =>
      Number(a.at > 0) - Number(b.at > 0) ||
      b.lastMentioned - a.lastMentioned ||
      a.name.localeCompare(b.name) ||
      (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
  );
  const top = scored.slice(0, max);
  const firstInner = top.findIndex((p) => p.at > 0);
  return top.map((p, i) => ({
    name: p.name,
    lastMentioned: p.lastMentioned,
    matchStart: p.at,
    matchEnd: p.at + q.length,
    firstInner: i === firstInner && i > 0,
  }));
}

export interface Insertion {
  from: number;
  to: number;
  text: string;
  // Where the caret goes afterwards
  caret: number;
}

// Replaces "@query" with "@Name" and a space, so that typing on does not run into the name. A
// space already after the caret is reused.
export function insertion(text: string, trigger: Trigger, caret: number, name: string): Insertion {
  const spaced = /^\s/.test(text.charAt(caret));
  const inserted = spaced ? `@${name}` : `@${name} `;
  return { from: trigger.start, to: caret, text: inserted, caret: trigger.start + `@${name} `.length };
}

// "12-07": the day a person was last mentioned, in local time; empty when never
export function shortDate(ms: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// The people: pages tagged with the Person tag (its db id), not in the recycle bin
export function peopleQuery(tagId: number): string {
  return (
    `[:find ?u ?name :where [?p :block/tags ${String(tagId)}] [?p :block/uuid ?u] [?p :block/title ?name] ` +
    '[(missing? $ ?p :logseq.property/deleted-at)]]'
  );
}

// When a block last referenced each of them
export function lastMentionedQuery(tagId: number): string {
  return (
    `[:find ?u (max ?c) :where [?p :block/tags ${String(tagId)}] [?p :block/uuid ?u] ` +
    '[?b :block/refs ?p] [?b :block/created-at ?c]]'
  );
}

export function toPeople(
  nameRows: readonly (readonly unknown[])[],
  timeRows: readonly (readonly unknown[])[],
): Person[] {
  const times = new Map<string, number>();
  for (const [uuid, ms] of timeRows) if (typeof uuid === 'string' && typeof ms === 'number') times.set(uuid, ms);
  return nameRows.flatMap(([uuid, name]) =>
    typeof uuid === 'string' && typeof name === 'string' ? [{ name, lastMentioned: times.get(uuid) ?? 0 }] : [],
  );
}

export type ListKey = 'down' | 'up' | 'choose' | 'close';

export interface KeyPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

// What a key does while the list is open: ↓ ↑ or Ctrl-N Ctrl-P (as in Emacs) move, Enter or Tab
// chooses, Escape closes. null: the key is the editor's.
export function listKey(e: KeyPress): ListKey | null {
  if (e.metaKey || e.altKey) return null;
  if (e.ctrlKey) {
    if (e.shiftKey) return null;
    const key = e.key.toLowerCase();
    return key === 'n' ? 'down' : key === 'p' ? 'up' : null;
  }
  switch (e.key) {
    case 'ArrowDown':
      return 'down';
    case 'ArrowUp':
      return 'up';
    case 'Enter':
    case 'Tab':
      return e.shiftKey ? null : 'choose';
    case 'Escape':
      return 'close';
    default:
      return null;
  }
}
