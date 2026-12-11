import { describe, expect, it } from 'vitest';

import { isSwitchedOn, switchOff, switchOn } from '../src/features/switch';
import { ENABLED_PROPERTY } from '../src/model/markers';

import { enabledProperty, entity, fakeGraph, healthyMarker, pluginProperty, pluginTag } from './fixtures';

describe('switchOn', () => {
  it('creates the tag and properties in an empty graph and switches the marker on', async () => {
    const graph = fakeGraph();
    const result = await switchOn(graph, 'done');

    expect(result).toMatchObject({ ok: true, fixed: [] });
    expect(result.ok && result.created.map((s) => s.kind)).toEqual(['createProperty', 'createProperty', 'createTag']);
    const tag = graph.byIdent(pluginTag('done'));
    const time = graph.byIdent(pluginProperty('done-time'));
    expect(time).toMatchObject({ type: 'datetime', cardinality: 'one', hidden: true });
    expect(graph.byIdent(pluginProperty(ENABLED_PROPERTY))).toMatchObject({ type: 'checkbox', hidden: true });
    expect(tag).toMatchObject({ tagPropertyIds: [time?.id], enabled: true });
    expect(await isSwitchedOn(graph, 'done')).toBe(true);
  });

  it('only sets the switch when everything is in place, and can run again', async () => {
    const graph = fakeGraph([...healthyMarker('done'), enabledProperty()]);
    expect(await switchOn(graph, 'done')).toEqual({ ok: true, created: [], fixed: [] });
    expect(await switchOn(graph, 'done')).toEqual({ ok: true, created: [], fixed: [] });
    expect(graph.calls.filter((c) => !c.startsWith('setBlockProperty'))).toEqual([]);
  });

  it('shares the switch property between markers', async () => {
    const graph = fakeGraph();
    await switchOn(graph, 'done');
    const result = await switchOn(graph, 'date');
    expect(
      result.ok && result.created.map((s) => (s.kind === 'createProperty' || s.kind === 'createTag' ? s.name : '')),
    ).toEqual(['date-time', 'date']);
  });

  it('fixes wrong settings and reports them', async () => {
    const entities = [...healthyMarker('done'), enabledProperty()];
    const time = entities[0];
    if (!time) throw new Error('fixture');
    time.type = 'default';
    const graph = fakeGraph(entities);
    const result = await switchOn(graph, 'done');
    expect(result).toMatchObject({ ok: true, created: [] });
    expect(result.ok && result.fixed).toEqual([expect.objectContaining({ kind: 'fixSchema', fields: ['type'] })]);
    expect(time.type).toBe('datetime');
  });

  it('does not report setting up what it just created as a fix', async () => {
    const graph = fakeGraph([enabledProperty()]);
    const result = await switchOn(graph, 'done');
    expect(result).toMatchObject({ ok: true, fixed: [] });
  });

  it('stops at a conflict without changing anything', async () => {
    const page = entity({ title: 'done', kind: 'page' });
    const graph = fakeGraph([page]);
    const result = await switchOn(graph, 'done');
    expect(result).toMatchObject({ ok: false, reason: 'blocked', blockers: [{ kind: 'conflict', role: 'tag' }] });
    expect(graph.calls).toEqual([]);
    expect(await isSwitchedOn(graph, 'done')).toBe(false);
  });

  it('gives up when a fix does not take, and leaves the switch off', async () => {
    const entities = [...healthyMarker('done'), enabledProperty()];
    const time = entities[0];
    if (!time) throw new Error('fixture');
    time.cardinality = 'many';
    const graph = fakeGraph(entities, { stuck: ['cardinality'] });
    const result = await switchOn(graph, 'done');
    expect(result).toMatchObject({
      ok: false,
      reason: 'unfixable',
      steps: [{ kind: 'fixSchema', fields: ['cardinality'] }],
    });
    expect(await isSwitchedOn(graph, 'done')).toBe(false);
  });

  it('reports an error from Logseq', async () => {
    const graph = fakeGraph([], { failWrites: true });
    expect(await switchOn(graph, 'done')).toEqual({ ok: false, reason: 'failed', error: 'write refused' });
  });
});

describe('switchOff', () => {
  it('clears the switch and deletes nothing', async () => {
    const entities = [...healthyMarker('done', true), enabledProperty()];
    const graph = fakeGraph(entities);
    await switchOff(graph, 'done');
    expect(await isSwitchedOn(graph, 'done')).toBe(false);
    expect(graph.entities).toHaveLength(entities.length);
  });

  it('does nothing when the tag does not exist', async () => {
    const graph = fakeGraph();
    await switchOff(graph, 'done');
    expect(graph.calls).toEqual([]);
  });
});

describe('isSwitchedOn', () => {
  it('is off for a tag in the recycle bin', async () => {
    const [time, tag] = healthyMarker('done', true);
    if (!time || !tag) throw new Error('fixture');
    tag.deleted = true;
    expect(await isSwitchedOn(fakeGraph([time, tag]), 'done')).toBe(false);
  });
});
