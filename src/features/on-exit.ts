// When to convert: once, right after the user leaves a block's editor (see MEMORY.md, section 5.2).
import type { Graph } from '../logseq/graph';

import type { ConversionReport } from './convert';

import { findMarkers } from '../model/marker-text';
import { findMentions } from '../model/mention';

import { convertBlock } from './convert';

export interface ExitDeps {
  graph: Graph;
  sleep(ms: number): Promise<void>;
  report(report: ConversionReport): Promise<void>;
  fail(error: unknown): Promise<void>;
}

// The textarea also loses focus when Logseq's window does, while the block stays in edit mode.
// Moving to another block may switch the edit state a moment after the focus.
const LEFT_TIMEOUT = 1500;
// Logseq saves the editor's text when leaving it
const SAVED_TIMEOUT = 3000;
const POLL = 100;

async function waitFor(deps: ExitDeps, timeout: number, test: () => Promise<boolean>): Promise<boolean> {
  for (let waited = 0; ; waited += POLL) {
    if (await test()) return true;
    if (waited >= timeout) return false;
    await deps.sleep(POLL);
  }
}

export type ExitOutcome = 'nothing-to-do' | 'still-editing' | 'not-saved' | 'handled';

export async function handleExit(deps: ExitDeps, uuid: string, editorText: string): Promise<ExitOutcome> {
  const text = editorText.trim();
  // What converting looks for, as written: "@done(…)", "@Dave"
  const found = [...findMarkers(text), ...findMentions(text)].map((o) => o.raw);
  if (!found.length) return 'nothing-to-do';

  const left = await waitFor(deps, LEFT_TIMEOUT, async () => (await deps.graph.editingBlock()) !== uuid);
  if (!left) return 'still-editing';

  // Saved when the stored text matches the editor's. With two pages of the same name the editor
  // shows one as [[uuid]] while the stored text names it, so they never match: then settle for the
  // markers and mentions being stored.
  const stored = async (): Promise<string> => (await deps.graph.readBlock(uuid))?.text.trim() ?? '';
  const exact = await waitFor(deps, SAVED_TIMEOUT, async () => (await stored()) === text);
  const saved = exact || (await stored().then((s) => found.every((raw) => s.includes(raw))));
  if (!saved) return 'not-saved';

  try {
    const report = await convertBlock(deps.graph, uuid, text);
    if (report) await deps.report(report);
  } catch (e) {
    await deps.fail(e);
  }
  return 'handled';
}
