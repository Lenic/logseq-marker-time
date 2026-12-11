// Draws blocks tagged #drop struck through (see MEMORY.md, section 5.3). Only changes how Logseq
// draws them: a mark attribute on the rendered block, styled by DROP_STYLE.
import type { Graph } from '../logseq/graph';

import { hostWindow } from '../logseq/host';
import { BLOCK_SELECTOR, DROP_ATTR, DROP_STYLE, droppedBlocksQuery, markChanges } from '../model/drop';

const LOG = '[marker-time]';
// Left on Logseq's window by a plugin instance, so a reload that skipped beforeunload can still
// clean up after the previous one
const TEARDOWN_KEY = '__markerTimeDropTeardown';

type HostWindow = Window & typeof globalThis & { [TEARDOWN_KEY]?: () => void };

export type RefreshResult = { ok: true } | { ok: false; error: unknown };

export interface DropStrike {
  // Reads the tagged blocks again, e.g. after the graph changed
  refresh(): Promise<RefreshResult>;
  stop(): void;
}

export function startDropStrike(graph: Graph): DropStrike {
  const host = hostWindow() as HostWindow;
  const doc = host.document;
  host[TEARDOWN_KEY]?.();

  let dropped = new Set<string>();
  let applyQueued = false;

  function apply(): void {
    const elements = [...doc.querySelectorAll(BLOCK_SELECTOR)];
    const rendered = elements.map((el) => ({
      uuid: el.getAttribute('blockid') ?? '',
      marked: el.hasAttribute(DROP_ATTR),
    }));
    const { mark, unmark } = markChanges(rendered, dropped);
    for (const i of mark) elements[i]?.setAttribute(DROP_ATTR, '');
    for (const i of unmark) elements[i]?.removeAttribute(DROP_ATTR);
  }

  // Newly drawn blocks are marked before the next paint
  function scheduleApply(): void {
    if (applyQueued) return;
    applyQueued = true;
    host.requestAnimationFrame(() => {
      applyQueued = false;
      apply();
    });
  }

  async function refresh(): Promise<RefreshResult> {
    try {
      dropped = new Set(await graph.queryUuids(droppedBlocksQuery()));
      apply();
      return { ok: true };
    } catch (error) {
      return { ok: false, error };
    }
  }

  const observer = new host.MutationObserver((mutations) => {
    if (mutations.some((m) => m.addedNodes.length)) scheduleApply();
  });
  observer.observe(doc.body, { childList: true, subtree: true });
  logseq.provideStyle({ key: 'marker-time-drop', style: DROP_STYLE });

  function stop(): void {
    observer.disconnect();
    for (const el of doc.querySelectorAll(`[${DROP_ATTR}]`)) el.removeAttribute(DROP_ATTR);
    if (host[TEARDOWN_KEY] === stop) host[TEARDOWN_KEY] = undefined;
  }
  host[TEARDOWN_KEY] = stop;

  console.info(LOG, 'drop strikethrough started');
  return { refresh, stop };
}
