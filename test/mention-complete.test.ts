import { describe, expect, it } from 'vitest';

import { findMentions, isProtected } from '../src/model/mention';
import {
  findTrigger,
  insertion,
  listKey,
  lastMentionedQuery,
  peopleQuery,
  rankPeople,
  shortDate,
  toPeople,
} from '../src/model/mention-complete';

const day = (d: string): number => new Date(`2026-${d}T12:00:00`).getTime();

// manka's people, with the day each was last mentioned
const PEOPLE = [
  ['Holden', '12-14'],
  ['Sam', '12-07'],
  ['Jay', '12-07'],
  ['Haina', '12-03'],
  ['Yoyo', '12-01'],
  ['Dave', '11-30'],
  ['Carver', '11-25'],
  ['Emma', '11-25'],
  ['Hanna', '11-25'],
  ['Jackson', '11-25'],
  ['Jason', '11-25'],
  ['Lemon', '11-25'],
  ['Mason', '11-25'],
  ['Noah', '11-25'],
  ['Shireen', '11-25'],
  ['Wind', '11-25'],
  ['苍老师', '11-25'],
].map(([name = '', d = '']) => ({ name, lastMentioned: day(d) }));

const end = (text: string) => findTrigger(text, text.length);

describe('findTrigger', () => {
  it('finds the "@" being typed, at the start or after whitespace, in any case', () => {
    expect(end('@')).toEqual({ start: 0, query: '' });
    expect(end('和 @Ja')).toEqual({ start: 2, query: 'Ja' });
    expect(end('和 @ja')).toEqual({ start: 2, query: 'ja' });
    expect(end('问一下\u3000@苍')).toEqual({ start: 4, query: '苍' });
  });

  it('finds the "@" after Chinese or Japanese punctuation', () => {
    expect(end('问一下，@No')).toEqual({ start: 4, query: 'No' });
    expect(end('（@苍')).toEqual({ start: 1, query: '苍' });
    expect(end('「@')).toEqual({ start: 1, query: '' });
  });

  it('ignores "@" right after ASCII punctuation or a character', () => {
    expect(end('(@苍')).toBeNull();
    expect(end(',@No')).toBeNull();
    expect(end('问@No')).toBeNull();
  });

  it('ignores emails, URLs, package names, links and code', () => {
    expect(end('me@exa')).toBeNull();
    expect(end('https://x.org/@a')).toBeNull();
    expect(end('[@')).toBeNull();
    expect(end('see `@ja')).toBeNull();
    expect(end('```\n@ja')).toBeNull();
    expect(end('@types/')).toBeNull();
  });

  it('ignores a caret in the middle of a name, or past a space', () => {
    expect(findTrigger('@Jay', 2)).toBeNull();
    expect(end('@Jay ')).toBeNull();
    expect(findTrigger('@Ja 1', 3)).toEqual({ start: 0, query: 'Ja' });
  });
});

describe('rankPeople', () => {
  const names = (q: string) => rankPeople(PEOPLE, q).map((c) => c.name);

  it('lists the eight most recently mentioned for a bare "@"', () => {
    expect(names('')).toEqual(['Holden', 'Jay', 'Sam', 'Haina', 'Yoyo', 'Dave', 'Carver', 'Emma']);
  });

  it('puts names that start with the query first, case aside', () => {
    expect(names('ja')).toEqual(['Jay', 'Jackson', 'Jason']);
    expect(names('JA')).toEqual(['Jay', 'Jackson', 'Jason']);
  });

  it('follows with names that contain it, after a separator, up to eight', () => {
    const list = rankPeople(PEOPLE, 'n');
    expect(list.map((c) => c.name)).toEqual(['Noah', 'Holden', 'Haina', 'Hanna', 'Jackson', 'Jason', 'Lemon', 'Mason']);
    expect(list.map((c) => c.firstInner)).toEqual([false, true, false, false, false, false, false, false]);
    expect(list[1]).toMatchObject({ name: 'Holden', matchStart: 5, matchEnd: 6 });
  });

  it('matches Chinese names by character', () => {
    expect(names('苍')).toEqual(['苍老师']);
    expect(names('老')).toEqual(['苍老师']);
  });

  it('has no separator when nothing starts with the query', () => {
    expect(rankPeople(PEOPLE, 'oa').map((c) => c.firstInner)).toEqual([false]);
  });

  it('leaves out names a mention cannot link', () => {
    expect(
      rankPeople(
        [
          { name: 'Mary Ann', lastMentioned: 0 },
          { name: 'Mary', lastMentioned: 0 },
        ],
        'ma',
      ),
    ).toHaveLength(1);
  });
});

describe('insertion', () => {
  it('replaces "@query" with "@Name" and a space', () => {
    const text = '和 @Ja';
    expect(insertion(text, { start: 2, query: 'Ja' }, 5, 'Jay')).toEqual({ from: 2, to: 5, text: '@Jay ', caret: 7 });
  });

  it('reuses a space already after the caret', () => {
    const text = '和 @Ja 沟通';
    expect(insertion(text, { start: 2, query: 'Ja' }, 5, 'Jay')).toEqual({ from: 2, to: 5, text: '@Jay', caret: 7 });
  });
});

describe('people', () => {
  it('reads names and when each was last mentioned', () => {
    expect(peopleQuery(42)).toContain(':block/tags 42');
    expect(lastMentionedQuery(42)).toContain('(max ?c)');
    expect(
      toPeople(
        [
          ['u1', 'Jay'],
          ['u2', 'Zed'],
          [3, 'bad'],
        ],
        [['u1', 5]],
      ),
    ).toEqual([
      { name: 'Jay', lastMentioned: 5 },
      { name: 'Zed', lastMentioned: 0 },
    ]);
  });

  it('writes the day as month-day', () => {
    expect(shortDate(day('12-07'))).toBe('12-07');
    expect(shortDate(0)).toBe('');
  });
});

describe('mentions and package names', () => {
  it('leaves @scope/package alone', () => {
    expect(findMentions('npm i @types/node and ask @Dave')).toEqual([expect.objectContaining({ name: 'Dave' })]);
  });

  it('knows unfinished inline code is code', () => {
    expect(isProtected('a `b @c', 5)).toBe(true);
    expect(isProtected('a `b` @c', 6)).toBe(false);
  });
});

describe('listKey', () => {
  const press = (key: string, mods: Partial<Record<'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey', boolean>> = {}) =>
    listKey({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...mods });

  it('moves with the arrows and with Ctrl-N / Ctrl-P', () => {
    expect(press('ArrowDown')).toBe('down');
    expect(press('ArrowUp')).toBe('up');
    expect(press('n', { ctrlKey: true })).toBe('down');
    expect(press('p', { ctrlKey: true })).toBe('up');
    expect(press('N', { ctrlKey: true })).toBe('down');
  });

  it('chooses with Enter or Tab and closes with Escape', () => {
    expect(press('Enter')).toBe('choose');
    expect(press('Tab')).toBe('choose');
    expect(press('Escape')).toBe('close');
  });

  it('leaves other keys and combinations to the editor', () => {
    expect(press('n')).toBeNull();
    expect(press('a', { ctrlKey: true })).toBeNull();
    expect(press('n', { ctrlKey: true, shiftKey: true })).toBeNull();
    expect(press('n', { metaKey: true })).toBeNull();
    expect(press('ArrowDown', { altKey: true })).toBeNull();
    expect(press('Tab', { shiftKey: true })).toBeNull();
  });
});
