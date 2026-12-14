import { describe, expect, it } from 'vitest';

import { convertBlock } from '../src/features/convert';
import { parseMarkerTime } from '../src/model/marker-text';

import { addBlock, entity, pluginProperty, pluginTag, readyGraph } from './fixtures';

const time = (t: string) => parseMarkerTime(t);

describe('convertBlock', () => {
  it('tags the block, writes the time, then removes the marker', async () => {
    const graph = readyGraph('done');
    const block = addBlock(graph, 'b1', 'fix it @done(2026-12-11 11:49)');
    const report = await convertBlock(graph, 'b1', block.text);

    const tag = graph.byIdent(pluginTag('done'));
    expect(block.tagIds).toEqual([tag?.id]);
    expect(block.properties[pluginProperty('done-time')]).toBe(time('2026-12-11 11:49'));
    expect(block.text).toBe('fix it');
    expect(report).toMatchObject({ converted: [{ marker: 'done' }], duplicates: [], badTimes: [], switchedOff: [] });
    // Marker text last: nothing is lost if a write fails
    expect(graph.calls.filter((c) => c.endsWith('b1') || c.includes('b1 '))).toEqual([
      `addBlockTag b1 ${tag?.uuid ?? ''}`,
      `setBlockProperty b1 ${pluginProperty('done-time')} ${String(time('2026-12-11 11:49'))}`,
      'setBlockText b1',
    ]);
  });

  it('returns null and writes nothing for text without markers', async () => {
    const graph = readyGraph('done');
    addBlock(graph, 'b1', 'nothing here');
    expect(await convertBlock(graph, 'b1', 'nothing here')).toBeNull();
    expect(graph.calls).toEqual([]);
  });

  it('leaves markers that are switched off, silently', async () => {
    const graph = readyGraph('done');
    const block = addBlock(graph, 'b1', 'a @date(2026-12-11)');
    expect(await convertBlock(graph, 'b1', block.text)).toEqual({
      linked: [],
      newPeople: [],
      converted: [],
      duplicates: [],
      badTimes: [],
      fixed: [],
      switchedOff: [],
    });
    expect(block.text).toBe('a @date(2026-12-11)');
    expect(graph.calls).toEqual([]);
  });

  it('keeps a marker whose tag the block already has', async () => {
    const graph = readyGraph('done');
    const tag = graph.byIdent(pluginTag('done'));
    const block = addBlock(graph, 'b1', 'again @done(2026-12-12)', tag ? [tag.id] : []);
    const report = await convertBlock(graph, 'b1', block.text);
    expect(report?.duplicates.map((o) => o.raw)).toEqual(['@done(2026-12-12)']);
    expect(block.text).toBe('again @done(2026-12-12)');
    expect(graph.calls).toEqual([]);
  });

  it('fixes a wrong setting on the way and reports it', async () => {
    const graph = readyGraph('done');
    const prop = graph.byIdent(pluginProperty('done-time'));
    if (prop) prop.hidden = false;
    addBlock(graph, 'b1', '@done(2026-12-11)');
    const report = await convertBlock(graph, 'b1', '@done(2026-12-11)');
    expect(report?.fixed).toEqual([{ marker: 'done', steps: [expect.objectContaining({ fields: ['hidden'] })] }]);
    expect(report?.converted).toHaveLength(1);
  });

  it('switches a marker off when its property is missing, and leaves the text', async () => {
    const graph = readyGraph('done');
    graph.entities = graph.entities.filter((e) => e.title !== 'done-time');
    const block = addBlock(graph, 'b1', '@done(2026-12-11)');
    const report = await convertBlock(graph, 'b1', block.text);
    expect(report?.switchedOff).toEqual([
      { marker: 'done', failure: expect.objectContaining({ reason: 'missing' }) as unknown },
    ]);
    expect(graph.byIdent(pluginTag('done'))?.enabled).toBe(false);
    expect(graph.byIdent(pluginProperty('done-time'))).toBeUndefined(); // not created
    expect(block.text).toBe('@done(2026-12-11)');
  });

  it('switches a marker off when something of the same name appeared', async () => {
    const graph = readyGraph('done');
    graph.entities.push(entity({ title: 'Done', kind: 'page' }));
    addBlock(graph, 'b1', '@done(2026-12-11)');
    const report = await convertBlock(graph, 'b1', '@done(2026-12-11)');
    expect(report?.switchedOff[0]?.failure.reason).toBe('blocked');
    expect(graph.byIdent(pluginTag('done'))?.enabled).toBe(false);
  });

  it('links mentions in a block without markers, reading no tags', async () => {
    const graph = readyGraph('done');
    const block = addBlock(graph, 'b1', 'ask @Dave');
    const report = await convertBlock(graph, 'b1', block.text);
    expect(report).toMatchObject({ linked: ['Dave'], converted: [] });
    expect(block.text).toBe('ask [@Dave]([[Dave]])');
    expect(graph.calls).toEqual(['setBlockText b1']);
  });

  it('links mentions and converts markers in one write', async () => {
    const graph = readyGraph('done');
    const block = addBlock(graph, 'b1', 'ask @Dave @done(2026-12-11)');
    const report = await convertBlock(graph, 'b1', block.text);
    expect(report).toMatchObject({ linked: ['Dave'], converted: [{ marker: 'done' }] });
    expect(block.text).toBe('ask [@Dave]([[Dave]])');
    expect(graph.calls.filter((c) => c.startsWith('setBlockText'))).toHaveLength(1);
  });

  it('links mentions even when the markers stay', async () => {
    const graph = readyGraph('done');
    const block = addBlock(graph, 'b1', 'ask @Dave @date(2026-12-11)');
    await convertBlock(graph, 'b1', block.text);
    expect(block.text).toBe('ask [@Dave]([[Dave]]) @date(2026-12-11)');
  });

  it('converts the markers that are ready even when another one is not', async () => {
    const graph = readyGraph('done', 'date');
    graph.entities = graph.entities.filter((e) => e.title !== 'date-time');
    const block = addBlock(graph, 'b1', 'x @done(2026-12-11) @date(2026-12-12)');
    const report = await convertBlock(graph, 'b1', block.text);
    expect(report?.converted.map((c) => c.marker)).toEqual(['done']);
    expect(report?.switchedOff.map((s) => s.marker)).toEqual(['date']);
    expect(block.text).toBe('x @date(2026-12-12)');
  });
});

describe('mentioning someone new', () => {
  const personTag = () => entity({ title: 'Person', kind: 'tag', ident: ':user.class/Person' });

  it('tags the page the link created with #Person', async () => {
    const tag = personTag();
    const graph = readyGraph();
    graph.entities.push(tag);
    const block = addBlock(graph, 'b1', 'ask @Zed');
    const report = await convertBlock(graph, 'b1', block.text);
    const page = graph.entities.find((e) => e.title === 'Zed');
    expect(report?.newPeople).toEqual([{ name: 'Zed', tagged: true }]);
    expect(graph.calls).toEqual(['setBlockText b1', `addBlockTag ${page?.uuid ?? ''} ${tag.uuid}`]);
  });

  it('leaves a page that already exists alone, whatever its tags', async () => {
    const graph = readyGraph();
    graph.entities.push(personTag(), entity({ title: 'Dave', kind: 'page' }));
    const block = addBlock(graph, 'b1', 'ask @dave and @Dave');
    const report = await convertBlock(graph, 'b1', block.text);
    expect(report?.newPeople).toEqual([]);
    expect(graph.calls).toEqual(['setBlockText b1']);
  });

  it('creates the page untagged when there is no single Person tag', async () => {
    const graph = readyGraph();
    graph.entities.push(personTag(), entity({ title: 'person', kind: 'tag', ident: ':user.class/person' }));
    const block = addBlock(graph, 'b1', 'ask @Zed');
    const report = await convertBlock(graph, 'b1', block.text);
    expect(report?.newPeople).toEqual([{ name: 'Zed', tagged: false }]);
    expect(graph.calls).toEqual(['setBlockText b1']);
  });
});
