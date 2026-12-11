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
    for (const s of [m.started, m.startFailed('boom')]) {
      expect(s).toBeTruthy();
      expect(s).not.toMatch(/undefined|null|\[object/);
    }
    expect(m.startFailed('boom')).toContain('boom');
  });
});
