// Converting one block when the user leaves it: "@Dave" becomes a link to the page Dave, which is
// created and tagged #Person when there is none yet (see MEMORY.md, sections 5.4 and 7), then "@done(2026-12-11 11:49)" becomes the tag #done plus the property
// done-time and the marker text goes (section 5.2). The text is written back once.
import type { Graph } from '../logseq/graph';
import type { Conversion, Occurrence } from '../model/marker-text';
import type { Marker } from '../model/markers';
import type { Step } from '../model/plan';

import type { SwitchOnResult } from './switch';

import { findMarkers, planConversion } from '../model/marker-text';
import { roleIdent } from '../model/markers';
import { linkMentions } from '../model/mention';

import { findPersonTag } from './person';
import { switchOff, switchOn } from './switch';

export type Failure = Extract<SwitchOnResult, { ok: false }>;

export interface ConversionReport {
  linked: string[]; // names of the mentions turned into links
  // Mentioned people whose page did not exist: Logseq created it; tagged: #Person was added
  newPeople: { name: string; tagged: boolean }[];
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
// back with the mentions linked and without the converted markers: otherwise the same text Logseq
// just saved, so every other reference in it is resolved exactly as Logseq resolved it. null when
// the text has neither mentions nor markers.
export async function convertBlock(graph: Graph, uuid: string, text: string): Promise<ConversionReport | null> {
  const linked = linkMentions(text);
  const markers = [...new Set(findMarkers(linked.text).map((o) => o.marker))];
  if (!markers.length && !linked.names.length) return null;
  const report: ConversionReport = {
    linked: linked.names,
    newPeople: [],
    converted: [],
    duplicates: [],
    badTimes: [],
    fixed: [],
    switchedOff: [],
  };

  const ready = new Map<Marker, ReadyTag>();
  for (const marker of markers) {
    const tag = await prepare(graph, marker, report);
    if (tag) ready.set(marker, tag);
  }

  const block = ready.size ? await graph.readBlock(uuid) : null;
  if (ready.size && !block) return report;
  const tagged = new Set([...ready].filter(([, tag]) => block?.tagIds.includes(tag.id)).map(([marker]) => marker));
  const plan = planConversion(linked.text, { active: new Set(ready.keys()), tagged });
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
  const missing = await missingPages(graph, linked.names);
  if (plan.convert.length || linked.names.length) await graph.setBlockText(uuid, plan.text);
  if (missing.length) report.newPeople = await tagNewPeople(graph, missing);
  return report;
}

// The mentioned names no page goes by yet: writing the links creates their pages
async function missingPages(graph: Graph, names: readonly string[]): Promise<string[]> {
  const missing: string[] = [];
  for (const name of new Set(names)) {
    const named = await graph.findByName(name.toLowerCase());
    if (!named.some((e) => !e.deleted)) missing.push(name);
  }
  return missing;
}

// Tags the pages just created for these names with #Person, when the graph has one Person tag
async function tagNewPeople(graph: Graph, names: readonly string[]): Promise<ConversionReport['newPeople']> {
  const tag = await findPersonTag(graph);
  const result: ConversionReport['newPeople'] = [];
  for (const name of names) {
    const page = (await graph.findByName(name.toLowerCase())).find((e) => e.kind === 'page' && !e.deleted);
    if (!page) continue;
    if (tag) await graph.addBlockTag(page.uuid, tag.uuid);
    result.push({ name, tagged: tag !== null });
  }
  return result;
}
