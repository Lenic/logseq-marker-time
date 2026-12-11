import type { ConversionReport } from '../src/features/convert';
import type { ExitDeps } from '../src/features/on-exit';

import type { FakeGraph } from './fixtures';

import { describe, expect, it } from 'vitest';

import { handleExit } from '../src/features/on-exit';

import { addBlock, readyGraph } from './fixtures';

function deps(graph: FakeGraph, onSleep: (slept: number) => void = () => undefined) {
  const reports: ConversionReport[] = [];
  const errors: unknown[] = [];
  let slept = 0;
  const d: ExitDeps = {
    graph,
    sleep: (ms) => {
      slept += ms;
      onSleep(slept);
      return Promise.resolve();
    },
    report: (r) => {
      reports.push(r);
      return Promise.resolve();
    },
    fail: (e) => {
      errors.push(e);
      return Promise.resolve();
    },
  };
  return { d, reports, errors };
}

describe('handleExit', () => {
  it('converts once the block has been left and saved', async () => {
    const graph = readyGraph('done');
    const block = addBlock(graph, 'b1', 'old text');
    graph.editing = 'b1';
    // Logseq leaves the editor and saves a moment later
    const { d, reports } = deps(graph, (slept) => {
      if (slept >= 200) graph.editing = null;
      if (slept >= 400) block.text = 'fix @done(2026-12-11)';
    });
    expect(await handleExit(d, 'b1', 'fix @done(2026-12-11) ')).toBe('handled');
    expect(reports).toHaveLength(1);
    expect(block.text).toBe('fix');
  });

  it('links a mention once the block has been left and saved', async () => {
    const graph = readyGraph('done');
    const block = addBlock(graph, 'b1', 'ask @Dave');
    const { d, reports } = deps(graph);
    expect(await handleExit(d, 'b1', 'ask @Dave')).toBe('handled');
    expect(reports[0]?.linked).toEqual(['Dave']);
    expect(block.text).toBe('ask [@Dave]([[Dave]])');
  });

  it('ignores text without markers or mentions, without reading anything', async () => {
    const graph = readyGraph('done');
    const { d } = deps(graph);
    expect(await handleExit(d, 'b1', 'plain text')).toBe('nothing-to-do');
  });

  it('does nothing while the block is still being edited (the window lost focus)', async () => {
    const graph = readyGraph('done');
    const block = addBlock(graph, 'b1', 'fix @done(2026-12-11)');
    graph.editing = 'b1';
    const { d, reports } = deps(graph);
    expect(await handleExit(d, 'b1', block.text)).toBe('still-editing');
    expect(reports).toEqual([]);
    expect(block.text).toBe('fix @done(2026-12-11)');
  });

  it('gives up when the text never reaches the graph', async () => {
    const graph = readyGraph('done');
    addBlock(graph, 'b1', 'something else');
    const { d, reports } = deps(graph);
    expect(await handleExit(d, 'b1', 'fix @done(2026-12-11)')).toBe('not-saved');
    expect(reports).toEqual([]);
  });

  it('accepts stored text that names a page the editor showed as [[uuid]]', async () => {
    const graph = readyGraph('done');
    const block = addBlock(graph, 'b1', 'see [[Dave]] @done(2026-12-11)');
    const { d, reports } = deps(graph);
    const editorText = 'see [[6b1b9c7c-db8c-451a-8253-8ea8eb7043dd]] @done(2026-12-11)';
    expect(await handleExit(d, 'b1', editorText)).toBe('handled');
    expect(reports[0]?.converted).toHaveLength(1);
    // Written back from the editor's text, as Logseq itself saves it
    expect(block.text).toBe('see [[6b1b9c7c-db8c-451a-8253-8ea8eb7043dd]]');
  });

  it('reports an error from Logseq', async () => {
    const graph = readyGraph('done');
    addBlock(graph, 'b1', '@done(2026-12-11)');
    graph.addBlockTag = () => Promise.reject(new Error('boom'));
    const { d, errors } = deps(graph);
    expect(await handleExit(d, 'b1', '@done(2026-12-11)')).toBe('handled');
    expect(errors).toEqual([new Error('boom')]);
  });
});
