import type { Marker } from '../src/model/markers';

import { describe, expect, it } from 'vitest';

import { findMarkers, parseMarkerTime, planConversion, removeOccurrences } from '../src/model/marker-text';
import { MARKERS } from '../src/model/markers';

const ALL = new Set<Marker>(MARKERS);
const NONE = new Set<Marker>();

describe('findMarkers', () => {
  it('finds every marker with its time and position', () => {
    const text = 'fix it @done(2026-12-11 11:49) and @date( 2026-12-12 )';
    expect(findMarkers(text)).toEqual([
      { marker: 'done', time: '2026-12-11 11:49', raw: '@done(2026-12-11 11:49)', start: 7, end: 30 },
      { marker: 'date', time: '2026-12-12', raw: '@date( 2026-12-12 )', start: 35, end: 54 },
    ]);
  });

  it('ignores unknown names, other spellings and markers without parentheses', () => {
    expect(findMarkers('@doing(1) @Done(1) @done 2026 me@done.com @done(\n)')).toEqual([]);
  });

  it('ignores markers in inline code and code blocks', () => {
    const text = '`@done(1)` ```\n@date(2)\n``` @drop(3)';
    expect(findMarkers(text).map((o) => o.marker)).toEqual(['drop']);
    expect(findMarkers('```\n@done(1)')).toEqual([]); // unclosed fence
  });
});

describe('parseMarkerTime', () => {
  it('reads a date and time as local time', () => {
    expect(parseMarkerTime('2026-12-11 11:49')).toBe(new Date(2026, 11, 11, 11, 49).getTime());
    expect(parseMarkerTime('2026-12-11T11:49:05')).toBe(new Date(2026, 11, 11, 11, 49, 5).getTime());
    expect(parseMarkerTime(' 2026-1-2 9:05 ')).toBe(new Date(2026, 0, 2, 9, 5).getTime());
  });

  it('reads a date alone as midnight', () => {
    expect(parseMarkerTime('2026-12-11')).toBe(new Date(2026, 11, 11).getTime());
  });

  it.each(['', 'today', '2026/12/11', '2026-02-30', '2026-13-01', '2026-12-11 24:00', '2026-12-11 11:60', '11:49'])(
    'rejects %j',
    (text) => {
      expect(parseMarkerTime(text)).toBeNull();
    },
  );
});

describe('removeOccurrences', () => {
  const remove = (text: string) => removeOccurrences(text, findMarkers(text));

  it('takes the spaces before a marker with it', () => {
    expect(remove('fix it @done(2026-12-11)')).toBe('fix it');
    expect(remove('a @done(1) b')).toBe('a b');
  });

  it('takes the spaces after a marker at the start of a line', () => {
    expect(remove('@done(1) fix it')).toBe('fix it');
    expect(remove('first\n@done(1) second')).toBe('first\nsecond');
  });

  it('keeps the line breaks', () => {
    expect(remove('one @done(1)\ntwo @date(2)\nthree')).toBe('one\ntwo\nthree');
  });
});

describe('planConversion', () => {
  const ms = (t: string) => parseMarkerTime(t);

  it('converts every active marker and removes it from the text', () => {
    const plan = planConversion('fix @done(2026-12-11 11:49) @date(2026-12-12)', { active: ALL, tagged: NONE });
    expect(plan).toEqual({
      convert: [
        { marker: 'done', time: '2026-12-11 11:49', ms: ms('2026-12-11 11:49') },
        { marker: 'date', time: '2026-12-12', ms: ms('2026-12-12') },
      ],
      duplicates: [],
      badTimes: [],
      text: 'fix',
    });
  });

  it('leaves markers that are switched off as written, without a message', () => {
    const plan = planConversion('a @done(2026-12-11) @date(2026-12-12)', { active: new Set(['date']), tagged: NONE });
    expect(plan.convert.map((c) => c.marker)).toEqual(['date']);
    expect(plan.duplicates).toEqual([]);
    expect(plan.text).toBe('a @done(2026-12-11)');
  });

  it('keeps a marker whose tag the block already has', () => {
    const plan = planConversion('a @done(2026-12-11) @date(2026-12-12)', { active: ALL, tagged: new Set(['done']) });
    expect(plan.convert.map((c) => c.marker)).toEqual(['date']);
    expect(plan.duplicates.map((o) => o.raw)).toEqual(['@done(2026-12-11)']);
    expect(plan.text).toBe('a @done(2026-12-11)');
  });

  it('converts the first of two equal markers and keeps the second', () => {
    const plan = planConversion('@done(2026-12-11) x @done(2026-12-12)', { active: ALL, tagged: NONE });
    expect(plan.convert).toEqual([{ marker: 'done', time: '2026-12-11', ms: ms('2026-12-11') }]);
    expect(plan.duplicates.map((o) => o.time)).toEqual(['2026-12-12']);
    expect(plan.text).toBe('x @done(2026-12-12)');
  });

  it('keeps a marker with a bad time, and still converts a later good one', () => {
    const plan = planConversion('@done(2026-13-45) x @done(2026-12-12)', { active: ALL, tagged: NONE });
    expect(plan.badTimes.map((o) => o.time)).toEqual(['2026-13-45']);
    expect(plan.convert.map((c) => c.time)).toEqual(['2026-12-12']);
    expect(plan.text).toBe('@done(2026-13-45) x');
  });

  it('leaves the text unchanged when nothing converts', () => {
    const text = 'a  @done(bad)  ';
    expect(planConversion(text, { active: ALL, tagged: NONE }).text).toBe(text);
  });

  it('is idempotent: planning the result again changes nothing', () => {
    const first = planConversion('fix @done(2026-12-11) and @date(2026-12-12)', { active: ALL, tagged: NONE });
    const again = planConversion(first.text, { active: ALL, tagged: new Set(['done', 'date']) });
    expect(again).toEqual({ convert: [], duplicates: [], badTimes: [], text: first.text });
  });
});
