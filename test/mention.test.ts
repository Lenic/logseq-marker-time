import { describe, expect, it } from 'vitest';

import { findMentions, linkMentions } from '../src/model/mention';

describe('linkMentions', () => {
  it('links a mention, in any script', () => {
    expect(linkMentions('Ask @Dave and @小明 or @たなか_2')).toEqual({
      text: 'Ask [@Dave]([[Dave]]) and [@小明]([[小明]]) or [@たなか_2]([[たなか_2]])',
      names: ['Dave', '小明', 'たなか_2'],
    });
  });

  it('links a mention at the start, before punctuation and at the end of a line', () => {
    expect(linkMentions('@Dave, see @Amy.\nthanks @Bob').text).toBe(
      '[@Dave]([[Dave]]), see [@Amy]([[Amy]]).\nthanks [@Bob]([[Bob]])',
    );
  });

  it.each([
    ['an email', 'mail me@example.com'],
    ['a URL', 'see https://x.com/@dave'],
    ['inline code', 'code `@Dave`'],
    ['a code block', '```\n@Dave\n```'],
    ['an existing link', 'already [@Dave]([[Dave]])'],
    ['a page reference', 'page [[@Dave]]'],
    ['a marker', 'done @done(2026-12-10)'],
    ['a lone @', 'at @ noon'],
    ['@@', 'double @@Dave'],
  ])('leaves %s alone', (_, text) => {
    expect(linkMentions(text)).toEqual({ text, names: [] });
  });

  it('is idempotent: linking the result again changes nothing', () => {
    const once = linkMentions('Ask @Dave about @done(2026-12-11)').text;
    expect(linkMentions(once)).toEqual({ text: once, names: [] });
  });
});

describe('findMentions', () => {
  it('reports each mention as written, with its position', () => {
    expect(findMentions('hi @Dave')).toEqual([{ name: 'Dave', raw: '@Dave', start: 3, end: 8 }]);
  });
});
