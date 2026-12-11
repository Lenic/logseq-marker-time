// Markers in block text, e.g. "@done(2026-12-11 11:49)", and what converting a block does to its
// text. Pure: no Logseq calls.
import type { Marker } from './markers';

import { MARKERS } from './markers';

export interface Occurrence {
  marker: Marker;
  time: string; // the text between the parentheses, trimmed
  raw: string; // the marker as written, e.g. "@done(2026-12-11 11:49)"
  start: number;
  end: number;
}

const MARKER_RE = new RegExp(String.raw`@(${MARKERS.join('|')})\(([^()\n]*)\)`, 'g');
// Code is left alone: fenced blocks first, then inline code
const CODE_RE = /```[\s\S]*?(?:```|$)|`[^`\n]*`/g;

function codeRanges(text: string): [number, number][] {
  return [...text.matchAll(CODE_RE)].map((m) => [m.index, m.index + m[0].length]);
}

// Markers outside code, in the order they appear
export function findMarkers(text: string): Occurrence[] {
  const code = codeRanges(text);
  const inCode = (i: number): boolean => code.some(([a, b]) => i >= a && i < b);
  return [...text.matchAll(MARKER_RE)].flatMap((m) =>
    inCode(m.index)
      ? []
      : [{ marker: m[1] as Marker, time: (m[2] ?? '').trim(), raw: m[0], start: m.index, end: m.index + m[0].length }],
  );
}

// "2026-12-11 11:49" / "2026-12-11" / "2026-12-11T11:49:05" → milliseconds in local time, which is
// what a date & time property stores. null when the text is not such a time, or not a real one
// (like 2026-02-30).
export function parseMarkerTime(text: string): number | null {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(text.trim());
  if (!m) return null;
  // Optional groups that did not match are undefined at runtime, though typed as string
  const [y, mo, d, h, mi, s] = m.slice(1).map((v: string | undefined) => (v === undefined ? 0 : Number(v))) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const date = new Date(y, mo - 1, d, h, mi, s);
  const same =
    date.getFullYear() === y &&
    date.getMonth() === mo - 1 &&
    date.getDate() === d &&
    date.getHours() === h &&
    date.getMinutes() === mi &&
    date.getSeconds() === s;
  return same ? date.getTime() : null;
}

export interface Conversion {
  marker: Marker;
  time: string;
  ms: number;
}

export interface ConversionPlan {
  convert: Conversion[];
  // Kept as written, with a message: the block has the tag already
  duplicates: Occurrence[];
  // Kept as written, with a message: not a valid time
  badTimes: Occurrence[];
  // The text with the converted markers removed (unchanged when nothing converts)
  text: string;
}

export interface ConversionContext {
  // Markers whose switch is on and whose tag and properties are ready; others stay as written
  active: ReadonlySet<Marker>;
  // Marker tags the block already has
  tagged: ReadonlySet<Marker>;
}

// Removes the occurrences together with the spaces before them (or after them, at the start of a
// line), and the spaces left at the end of lines
export function removeOccurrences(text: string, remove: readonly Occurrence[]): string {
  let out = text;
  for (const o of [...remove].sort((a, b) => b.start - a.start)) {
    let start = o.start;
    let end = o.end;
    while (start > 0 && (out[start - 1] === ' ' || out[start - 1] === '\t')) start--;
    const atLineStart = start === 0 || out[start - 1] === '\n';
    if (atLineStart) while (end < out.length && (out[end] === ' ' || out[end] === '\t')) end++;
    out = out.slice(0, start) + out.slice(end);
  }
  return out.replace(/[ \t]+$/gm, '');
}

export function planConversion(text: string, ctx: ConversionContext): ConversionPlan {
  const tagged = new Set(ctx.tagged);
  const convert: Conversion[] = [];
  const converted: Occurrence[] = [];
  const duplicates: Occurrence[] = [];
  const badTimes: Occurrence[] = [];
  for (const o of findMarkers(text)) {
    if (!ctx.active.has(o.marker)) continue;
    if (tagged.has(o.marker)) {
      duplicates.push(o);
      continue;
    }
    const ms = parseMarkerTime(o.time);
    if (ms === null) {
      badTimes.push(o);
      continue;
    }
    convert.push({ marker: o.marker, time: o.time, ms });
    converted.push(o);
    tagged.add(o.marker);
  }
  return { convert, duplicates, badTimes, text: converted.length ? removeOccurrences(text, converted) : text };
}
