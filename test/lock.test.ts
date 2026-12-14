import type { ChainNode } from '../src/model/lock';

import { describe, expect, it } from 'vitest';

import { isSwitchedOn, switchOff, switchOn } from '../src/features/switch';
import {
  blocksEditing,
  iconAction,
  LOCK_STYLE,
  lockMark,
  lockState,
  onIcon,
  toValues,
  valuesQuery,
} from '../src/model/lock';
import { ENABLED_PROPERTY, LOCK } from '../src/model/markers';

import { enabledProperty, entity, fakeGraph, healthyMarker, pluginProperty } from './fixtures';

const block = (uuid: string): ChainNode => ({ uuid, title: false });
const title = (uuid: string): ChainNode => ({ uuid, title: true });

describe('lockState', () => {
  const values = new Map([
    ['page', true],
    ['open', false],
    ['own', true],
  ]);

  it('is editable when nothing on the chain has a value', () => {
    expect(lockState([block('a'), block('b'), title('p')], values)).toEqual({ own: undefined, locked: false });
  });

  it('inherits the nearest value: a page title above the page blocks', () => {
    expect(lockState([block('a'), block('b'), title('page')], values)).toEqual({ own: undefined, locked: true });
  });

  it('lets false unlock a node and the nodes drawn inside it', () => {
    expect(lockState([block('a'), block('open'), title('page')], values)).toEqual({ own: undefined, locked: false });
    expect(lockState([block('open'), title('page')], values)).toEqual({ own: false, locked: false });
  });

  it('lets a node lock itself below an unlocked one', () => {
    expect(lockState([block('own'), block('open')], values)).toEqual({ own: true, locked: true });
  });

  it('handles an empty chain', () => {
    expect(lockState([], values)).toEqual({ own: undefined, locked: false });
  });
});

describe('lockMark', () => {
  it('marks a node locked by its own value or by one above', () => {
    expect(lockMark({ own: true, locked: true }, false, false)).toBe('own');
    expect(lockMark({ own: undefined, locked: true }, false, false)).toBe('inherited');
  });

  it('shows the open lock on the block opened for one edit, whatever locked it', () => {
    expect(lockMark({ own: true, locked: true }, false, true)).toBe('temp');
    expect(lockMark({ own: undefined, locked: true }, false, true)).toBe('temp');
  });

  it('shows the pencil only where the node unlocks itself', () => {
    expect(lockMark({ own: false, locked: false }, false, false)).toBe('open');
    expect(lockMark({ own: undefined, locked: false }, false, false)).toBeNull();
  });

  it('shows only its own value on a page title', () => {
    expect(lockMark({ own: true, locked: true }, true, false)).toBe('page-locked');
    expect(lockMark({ own: false, locked: false }, true, false)).toBe('page-open');
    expect(lockMark({ own: undefined, locked: true }, true, false)).toBeNull();
  });
});

describe('blocksEditing', () => {
  it('keeps locked blocks out of the editor, never a page title or an opened block', () => {
    expect(blocksEditing('own')).toBe(true);
    expect(blocksEditing('inherited')).toBe(true);
    for (const mark of ['temp', 'open', 'page-locked', 'page-open'] as const) expect(blocksEditing(mark)).toBe(false);
    expect(blocksEditing(null)).toBe(false);
  });
});

describe('iconAction', () => {
  it('opens a locked block for one edit on a single click', () => {
    expect(iconAction(1, 'own', true, false)).toEqual({ kind: 'edit' });
    expect(iconAction(1, 'inherited', undefined, false)).toEqual({ kind: 'edit' });
  });

  it('closes an opened block on a single click', () => {
    expect(iconAction(1, 'temp', true, true)).toEqual({ kind: 'exit' });
  });

  it('leaves the editor on a single click on the pencil, as Escape does', () => {
    expect(iconAction(1, 'open', false, true)).toEqual({ kind: 'exit' });
    expect(iconAction(1, 'open', false, false)).toEqual({ kind: 'none' });
  });

  it('does nothing on a single click on a page title', () => {
    expect(iconAction(1, 'page-locked', true, false)).toEqual({ kind: 'none' });
    expect(iconAction(1, 'page-open', false, false)).toEqual({ kind: 'none' });
  });

  it('flips the node’s own value on a double click', () => {
    expect(iconAction(2, 'own', true, false)).toEqual({ kind: 'set', value: false });
    expect(iconAction(2, 'open', false, false)).toEqual({ kind: 'set', value: true });
    expect(iconAction(2, 'temp', true, true)).toEqual({ kind: 'set', value: false });
    expect(iconAction(2, 'page-locked', true, false)).toEqual({ kind: 'set', value: false });
  });

  it('needs a value of the node’s own for a double click', () => {
    expect(iconAction(2, 'inherited', undefined, false)).toEqual({ kind: 'noOwn' });
    expect(iconAction(2, 'temp', undefined, true)).toEqual({ kind: 'noOwn' });
  });
});

describe('values', () => {
  it('queries the plugin’s own readonly property', () => {
    expect(valuesQuery()).toContain(pluginProperty('readonly'));
  });

  it('keeps rows with a uuid and a boolean', () => {
    const values = toValues([['a', true], ['b', false], ['c', 'true'], [42, true], ['d']]);
    expect([...values]).toEqual([
      ['a', true],
      ['b', false],
    ]);
  });
});

describe('onIcon', () => {
  const row = { left: 0, top: 100, right: 500, bottom: 124 };

  it('hits the icon at the right end of a block’s first line', () => {
    expect(onIcon(row, 490, 110, false)).toBe(true);
    expect(onIcon(row, 460, 110, false)).toBe(false);
    expect(onIcon(row, 490, 140, false)).toBe(false);
  });

  it('centres the icon on a page title', () => {
    const tall = { left: 0, top: 100, right: 500, bottom: 160 };
    expect(onIcon(tall, 490, 130, true)).toBe(true);
    expect(onIcon(tall, 490, 102, true)).toBe(false);
  });
});

describe('LOCK_STYLE', () => {
  it('styles every mark', () => {
    for (const mark of ['own', 'inherited', 'open', 'temp', 'page-locked', 'page-open'])
      expect(LOCK_STYLE).toContain(`[data-mt-lock="${mark}"]`);
  });
});

describe('switching the lock', () => {
  it('creates its property and stores the switch on it', async () => {
    const graph = fakeGraph();
    const result = await switchOn(graph, LOCK);
    expect(result).toEqual(expect.objectContaining({ ok: true, fixed: [] }));
    const property = graph.byIdent(pluginProperty('readonly'));
    expect(property).toEqual(
      expect.objectContaining({ title: 'readonly', type: 'checkbox', hidden: true, enabled: true }),
    );
    expect(graph.byIdent(pluginProperty(ENABLED_PROPERTY))).toBeDefined();
    expect(graph.calls.some((c) => c.startsWith('createTag'))).toBe(false);
    expect(await isSwitchedOn(graph, LOCK)).toBe(true);
    await switchOff(graph, LOCK);
    expect(await isSwitchedOn(graph, LOCK)).toBe(false);
  });

  it('fixes its property and leaves the markers alone', async () => {
    const readonly = entity({
      title: 'Readonly',
      kind: 'property',
      ident: pluginProperty('readonly'),
      type: 'default',
    });
    const graph = fakeGraph([readonly, enabledProperty(), ...healthyMarker('done', true)]);
    const result = await switchOn(graph, LOCK);
    expect(result.ok && result.fixed.map((s) => s.kind)).toEqual(['rename', 'fixSchema']);
    expect(readonly).toEqual(expect.objectContaining({ title: 'readonly', type: 'checkbox', hidden: true }));
    expect(await isSwitchedOn(graph, 'done')).toBe(true);
  });

  it('stops at a readonly property the plugin did not create', async () => {
    const user = entity({ title: 'readonly', kind: 'property', ident: ':user.property/readonly' });
    const result = await switchOn(fakeGraph([user]), LOCK);
    expect(result).toEqual(expect.objectContaining({ ok: false, reason: 'blocked' }));
  });
});
