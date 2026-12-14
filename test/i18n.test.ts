import type { Locale } from '../src/i18n';

import { describe, expect, it } from 'vitest';

import { messagesFor, pickLocale } from '../src/i18n';

describe('pickLocale', () => {
  it.each([
    ['zh-CN', 'zh-CN'],
    ['zh-Hant', 'zh-CN'], // Traditional falls back to Simplified
    [':zh-Hant', 'zh-CN'],
    ['ja', 'ja'],
    ['en', 'en'],
    ['de', 'en'],
    [undefined, 'en'],
    [42, 'en'],
  ])('maps %s to %s', (language, locale) => {
    expect(pickLocale(language)).toBe(locale);
  });
});

describe('messages', () => {
  const locales: Locale[] = ['en', 'zh-CN', 'ja'];

  it.each(locales)('%s renders every message', (locale) => {
    const m = messagesFor(locale);
    const all = [
      m.started,
      m.startFailed('boom'),
      ...Object.values(m.settings).map((v) => (typeof v === 'function' ? v('boom') : v)),
      m.unfixable(['a', 'b']),
      m.failed('boom'),
      m.created('done'),
      m.fixed('done', ['a', 'b']),
      m.missing(['done-time']),
      m.linked(['@Dave', m.newPerson('小明'), m.newPage('Zed')]),
      m.converted(['#done 2026-12-11']),
      m.duplicate(['@done(1)']),
      m.badTime(['@done(x)']),
      m.switchedOff('done', 'why'),
      m.convertFailed('boom'),
      m.dropFailed('boom'),
      m.completeHint,
      m.lock.created,
      m.lock.fixed(['a', 'b']),
      m.lock.switchedOff('why'),
      m.lock.hint,
      m.lock.noOwn,
      m.lock.menuAdd,
      m.lock.menuRemove,
      m.lock.added,
      m.lock.removed,
      m.lock.already,
      m.lock.none,
      m.lock.off,
      m.lock.failed('boom'),
      m.typeNames.datetime,
      m.typeNames.checkbox,
    ];
    for (const s of all) {
      expect(s).toBeTruthy();
      expect(s).not.toMatch(/undefined|null|\[object/);
    }
  });

  it('has the same type names in every language', () => {
    const keys = (locale: Locale) => Object.keys(messagesFor(locale).typeNames).sort();
    expect(keys('zh-CN')).toEqual(keys('en'));
    expect(keys('ja')).toEqual(keys('en'));
  });
});
