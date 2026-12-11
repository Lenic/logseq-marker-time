// Converting the markers of one block (see MEMORY.md, section 5.2): "@done(2026-12-11 11:49)"
// becomes the tag #done plus the property done-time, and the marker text goes.
import type { Graph } from '../logseq/graph';
import type { Conversion, Occurrence } from '../model/marker-text';
import type { Marker } from '../model/markers';
import type { Step } from '../model/plan';

import type { SwitchOnResult } from './switch';

import { findMarkers, planConversion } from '../model/marker-text';
import { roleIdent } from '../model/markers';

import { switchOff, switchOn } from './switch';

export type Failure = Extract<SwitchOnResult, { ok: false }>;

export interface ConversionReport {
  converted: Conversion[];
  duplicates: Occurrence[];
  badTimes: Occurrence[];
  // Markers whose tag or properties were fixed on the way
  fixed: { marker: Marker; steps: Step[] }[];
  // Markers that could not be made ready: their switch has been turned off
  switchedOff: { marker: Marker; failure: Failure }[];
}

interface ReadyTag {
  id: number;
  uuid: string;
}

// Is the marker switched on, with its tag and properties in order? Fixes what it can; when it
// cannot, switches the marker off so the settings show it, and reports why.
async function prepare(graph: Graph, marker: Marker, report: ConversionReport): Promise<ReadyTag | null> {
  const tag = await graph.findByIdent(roleIdent(marker, 'tag'));
  if (!tag || tag.deleted || !tag.enabled) return null;
  const result = await switchOn(graph, marker, { create: false });
  if (!result.ok) {
    await switchOff(graph, marker);
    report.switchedOff.push({ marker, failure: result });
    return null;
  }
  if (result.fixed.length) report.fixed.push({ marker, steps: result.fixed });
  return { id: tag.id, uuid: tag.uuid };
}

// `text` is what the editor held when the block was left, already saved by Logseq. It is written
// back without the converted markers: the same text Logseq just saved, so every other reference in
// it is resolved exactly as Logseq resolved it. null when the text has no markers.
export async function convertBlock(graph: Graph, uuid: string, text: string): Promise<ConversionReport | null> {
  const markers = [...new Set(findMarkers(text).map((o) => o.marker))];
  if (!markers.length) return null;
  const report: ConversionReport = { converted: [], duplicates: [], badTimes: [], fixed: [], switchedOff: [] };

  const ready = new Map<Marker, ReadyTag>();
  for (const marker of markers) {
    const tag = await prepare(graph, marker, report);
    if (tag) ready.set(marker, tag);
  }
  if (!ready.size) return report;

  const block = await graph.readBlock(uuid);
  if (!block) return report;
  const tagged = new Set([...ready].filter(([, tag]) => block.tagIds.includes(tag.id)).map(([marker]) => marker));
  const plan = planConversion(text, { active: new Set(ready.keys()), tagged });
  report.duplicates = plan.duplicates;
  report.badTimes = plan.badTimes;

  // Tag and time first, marker text last: if anything fails, the marker stays in the block
  for (const c of plan.convert) {
    const tag = ready.get(c.marker);
    if (!tag) continue;
    await graph.addBlockTag(uuid, tag.uuid);
    await graph.setBlockProperty(uuid, roleIdent(c.marker, 'time'), c.ms);
    report.converted.push(c);
  }
  if (plan.convert.length) await graph.setBlockText(uuid, plan.text);
  return report;
}
