import { describe, expect, it } from 'vitest';

import { DROP_ATTR, DROP_STYLE, droppedBlocksQuery, markChanges } from '../src/model/drop';
import { PLUGIN_ID } from '../src/model/markers';

describe('droppedBlocksQuery', () => {
  it('finds blocks by the plugin’s own tag, not by its name', () => {
    expect(droppedBlocksQuery()).toBe(
      `[:find ?u :where [?t :db/ident :plugin.class.${PLUGIN_ID}/drop] [?b :block/tags ?t] [?b :block/uuid ?u]]`,
    );
  });
});

describe('markChanges', () => {
  it('marks dropped blocks and unmarks the others', () => {
    const rendered = [
      { uuid: 'a', marked: false }, // newly dropped
      { uuid: 'b', marked: true }, // no longer dropped
      { uuid: 'c', marked: true }, // still dropped
      { uuid: 'd', marked: false }, // never dropped
      { uuid: 'a', marked: false }, // the same block drawn twice (e.g. embedded)
    ];
    expect(markChanges(rendered, new Set(['a', 'c']))).toEqual({ mark: [0, 4], unmark: [1] });
  });

  it('changes nothing when the marks are right (idempotent)', () => {
    expect(markChanges([{ uuid: 'a', marked: true }], new Set(['a']))).toEqual({ mark: [], unmark: [] });
  });
});

describe('DROP_STYLE', () => {
  it('styles marked blocks and what is drawn inside them, but not property areas', () => {
    expect(DROP_STYLE).toContain(`.ls-block[${DROP_ATTR}] :is(.block-content-inner, .block-body)`);
    expect(DROP_STYLE).toContain('line-through');
    expect(DROP_STYLE).toContain('grayscale(1)');
    expect(DROP_STYLE).toContain(':not(.ls-properties-area *, .block-properties *)');
  });
});
