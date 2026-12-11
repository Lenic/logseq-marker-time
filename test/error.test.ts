import { describe, expect, it } from 'vitest';

import { errorText } from '../src/lib/error';

describe('errorText', () => {
  it('uses the message of an Error', () => {
    expect(errorText(new Error('boom'))).toBe('boom');
  });

  it('keeps a string as it is', () => {
    expect(errorText('Not a valid tag')).toBe('Not a valid tag');
  });

  it('writes other values as JSON', () => {
    expect(errorText({ code: 1 })).toBe('{"code":1}');
    expect(errorText(undefined)).toBe('undefined');
  });

  it('survives values JSON cannot write', () => {
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    expect(errorText(loop)).toBe('[object Object]');
  });
});
