// Switching a marker on and off. Switching on creates the marker's tag and properties when they
// are missing and fixes them when they are wrong, but stops at anything it must not touch: an
// entity of the same name that the plugin did not create (see MEMORY.md, section 5.1).
import type { Graph } from '../logseq/graph';
import type { Marker, Role } from '../model/markers';
import type { Blocker, Snapshot, Step } from '../model/plan';

import { errorText } from '../lib/error';
import { roleIdent, roleName } from '../model/markers';
import { planMarker } from '../model/plan';

const ROLES: readonly Role[] = ['tag', 'time', 'enabled'];
// Creating, then linking and fixing, then checking that nothing is left: more rounds than that
// mean a fix did not take
const MAX_ROUNDS = 3;

export type SwitchOnResult =
  // created / fixed: what was done, for a toast; both empty when everything was in place
  | { ok: true; created: Step[]; fixed: Step[] }
  | { ok: false; reason: 'blocked'; blockers: Blocker[] }
  | { ok: false; reason: 'unfixable'; steps: Step[] }
  // Only with { create: false }: the steps that would create what is missing
  | { ok: false; reason: 'missing'; steps: Step[] }
  | { ok: false; reason: 'failed'; error: string };

export async function readSnapshot(graph: Graph, marker: Marker): Promise<Snapshot> {
  const named = {} as Snapshot['named'];
  const own = {} as Snapshot['own'];
  for (const role of ROLES) {
    named[role] = await graph.findByName(roleName(marker, role));
    own[role] = await graph.findByIdent(roleIdent(marker, role));
  }
  return { marker, named, own };
}

async function apply(graph: Graph, step: Step): Promise<void> {
  switch (step.kind) {
    case 'createProperty':
    case 'fixSchema':
      return graph.upsertProperty(step.name, step.schema);
    case 'createTag':
      return graph.createTag(step.name);
    case 'rename':
      return graph.rename(step.uuid, step.to);
    case 'fixTagProperties':
      return graph.setTagProperties(step.tagUuid, [step.propertyId]);
  }
}

export interface SwitchOnOptions {
  // false: report missing tags and properties instead of creating them (when converting)
  create?: boolean;
}

function isCreate(step: Step): boolean {
  return step.kind === 'createProperty' || step.kind === 'createTag';
}

export async function switchOn(graph: Graph, marker: Marker, options: SwitchOnOptions = {}): Promise<SwitchOnResult> {
  const create = options.create ?? true;
  const created: Step[] = [];
  const fixed: Step[] = [];
  const createdRoles = new Set<Role>();
  try {
    for (let round = 1; ; round++) {
      const snapshot = await readSnapshot(graph, marker);
      const { blockers, steps } = planMarker(snapshot);
      if (blockers.length) return { ok: false, reason: 'blocked', blockers };
      const tag = snapshot.own.tag;
      if (!steps.length && tag) {
        if (!tag.enabled) await graph.setBlockProperty(tag.uuid, roleIdent(marker, 'enabled'), true);
        return { ok: true, created, fixed };
      }
      if (!create && steps.some(isCreate)) return { ok: false, reason: 'missing', steps: steps.filter(isCreate) };
      if (round >= MAX_ROUNDS) return { ok: false, reason: 'unfixable', steps };
      for (const step of steps) {
        await apply(graph, step);
        if (isCreate(step)) {
          created.push(step);
          createdRoles.add(step.role);
        } else if (!createdRoles.has(step.role)) {
          // Setting up what was just created is part of creating it, not a fix
          fixed.push(step);
        }
      }
    }
  } catch (e) {
    return { ok: false, reason: 'failed', error: errorText(e) };
  }
}

// Only clears the switch: nothing is deleted
export async function switchOff(graph: Graph, marker: Marker): Promise<void> {
  const tag = await graph.findByIdent(roleIdent(marker, 'tag'));
  if (tag && !tag.deleted) await graph.setBlockProperty(tag.uuid, roleIdent(marker, 'enabled'), false);
}

export async function isSwitchedOn(graph: Graph, marker: Marker): Promise<boolean> {
  const tag = await graph.findByIdent(roleIdent(marker, 'tag'));
  return tag !== null && !tag.deleted && tag.enabled;
}
