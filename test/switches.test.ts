import { describe, expect, it } from 'vitest';

import { masterState, masterTarget } from '../src/model/switches';

describe('masterState', () => {
  it.each([
    [[true, true, true], 'on'],
    [[false, false], 'off'],
    [[true, false, true], 'mixed'],
    [[], 'off'],
  ] as const)('%j is %s', (switches, state) => {
    expect(masterState(switches)).toBe(state);
  });
});

describe('masterTarget', () => {
  it('switches everything on unless everything is on', () => {
    expect(masterTarget('off')).toBe(true);
    expect(masterTarget('mixed')).toBe(true);
    expect(masterTarget('on')).toBe(false);
  });
});
