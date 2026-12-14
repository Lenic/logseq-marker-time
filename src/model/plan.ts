// What it takes to switch a feature (a marker or the read-only lock) on: the problems that stop
// it, or the steps that create and fix its tag and properties. Pure: the caller reads the graph into a snapshot, applies the steps,
// reads again and plans again, until nothing is left to do.
import type { Cardinality, Entity, EntityKind } from './entity';
import type { Feature, PropertyRole, Role } from './markers';

import { featureRoles, roleIdent, roleName } from './markers';

export interface PropertySchema {
  type: string;
  cardinality: Cardinality;
  hidden: boolean;
}

export const SCHEMAS: Readonly<Record<PropertyRole, PropertySchema>> = {
  time: { type: 'datetime', cardinality: 'one', hidden: true },
  lock: { type: 'checkbox', cardinality: 'one', hidden: true },
  enabled: { type: 'checkbox', cardinality: 'one', hidden: true },
};

export interface Snapshot {
  feature: Feature;
  // For each of the feature's roles, every entity whose name (the lower-cased title) is the
  // role's name
  named: Partial<Record<Role, Entity[]>>;
  // The plugin's own entity for each of the feature's roles, found by its internal name; null
  // when missing
  own: Partial<Record<Role, Entity | null>>;
}

export interface EntityRef {
  uuid: string;
  title: string;
  kind: EntityKind;
  deleted: boolean;
}

export type Blocker =
  // Something else has the name: the user must rename or delete it
  | { kind: 'conflict'; role: Role; name: string; entity: EntityRef }
  // The plugin's own entity is in the recycle bin
  | { kind: 'ownDeleted'; role: Role; name: string }
  // The plugin's own entity is no longer a tag / property
  | { kind: 'ownWrongKind'; role: Role; name: string };

export type SchemaField = keyof PropertySchema;

export type Step =
  | { kind: 'createProperty'; role: PropertyRole; name: string; schema: PropertySchema }
  | { kind: 'createTag'; role: 'tag'; name: string }
  | { kind: 'rename'; role: Role; uuid: string; from: string; to: string }
  | { kind: 'fixSchema'; role: PropertyRole; name: string; schema: PropertySchema; fields: SchemaField[] }
  | {
      kind: 'fixTagProperties';
      role: 'tag';
      tagUuid: string;
      tagName: string;
      propertyId: number;
      propertyName: string;
    };

export interface Plan {
  blockers: Blocker[];
  steps: Step[];
}

const EXPECTED_KIND: Readonly<Record<Role, EntityKind>> = {
  tag: 'tag',
  time: 'property',
  lock: 'property',
  enabled: 'property',
};

function ref(e: Entity): EntityRef {
  return { uuid: e.uuid, title: e.title, kind: e.kind, deleted: e.deleted };
}

function blockersOf(s: Snapshot): Blocker[] {
  const blockers: Blocker[] = [];
  for (const role of featureRoles(s.feature)) {
    const name = roleName(s.feature, role);
    const ident = roleIdent(s.feature, role);
    for (const e of s.named[role] ?? []) {
      if (e.ident !== ident) blockers.push({ kind: 'conflict', role, name, entity: ref(e) });
    }
    const own = s.own[role];
    if (own?.deleted) blockers.push({ kind: 'ownDeleted', role, name });
    else if (own && own.kind !== EXPECTED_KIND[role]) blockers.push({ kind: 'ownWrongKind', role, name });
  }
  return blockers;
}

function propertySteps(s: Snapshot, role: PropertyRole): Step[] {
  const name = roleName(s.feature, role);
  const schema = SCHEMAS[role];
  const own = s.own[role];
  if (!own) return [{ kind: 'createProperty', role, name, schema }];
  const steps: Step[] = [];
  if (own.title !== name) steps.push({ kind: 'rename', role, uuid: own.uuid, from: own.title, to: name });
  const fields = (Object.keys(schema) as SchemaField[]).filter((f) => own[f] !== schema[f]);
  if (fields.length) steps.push({ kind: 'fixSchema', role, name, schema, fields });
  return steps;
}

function tagSteps(s: Snapshot): Step[] {
  const name = roleName(s.feature, 'tag');
  const tag = s.own.tag;
  if (!tag) return [{ kind: 'createTag', role: 'tag', name }];
  const steps: Step[] = [];
  if (tag.title !== name) steps.push({ kind: 'rename', role: 'tag', uuid: tag.uuid, from: tag.title, to: name });
  // Linking the time property waits until it exists (the next round, when it is created now)
  const time = s.own.time;
  const linked = tag.tagPropertyIds.length === 1 && tag.tagPropertyIds[0] === time?.id;
  if (time && !linked) {
    steps.push({
      kind: 'fixTagProperties',
      role: 'tag',
      tagUuid: tag.uuid,
      tagName: name,
      propertyId: time.id,
      propertyName: roleName(s.feature, 'time'),
    });
  }
  return steps;
}

function isPropertyRole(role: Role): role is PropertyRole {
  return role !== 'tag';
}

// Properties first: a marker's tag is linked to its time property once that exists
export function planFeature(s: Snapshot): Plan {
  const blockers = blockersOf(s);
  if (blockers.length) return { blockers, steps: [] };
  const roles = featureRoles(s.feature);
  const properties = roles.filter(isPropertyRole).flatMap((role) => propertySteps(s, role));
  return { blockers, steps: [...properties, ...(roles.includes('tag') ? tagSteps(s) : [])] };
}
