// A page, tag or property as the plugin sees it, normalised from a datascript pull result.
import { ENABLED_PROPERTY, PLUGIN_ID } from './markers';

export type EntityKind = 'tag' | 'property' | 'page' | 'other';
export type Cardinality = 'one' | 'many';

export interface Entity {
  id: number;
  uuid: string;
  ident: string | null; // e.g. ":plugin.class.<id>/done"; pages have none
  title: string;
  kind: EntityKind;
  deleted: boolean; // in the recycle bin
  // Property settings (Logseq's defaults when not set)
  type: string; // "default" is a text property
  cardinality: Cardinality;
  hidden: boolean;
  // Tag settings
  tagPropertyIds: number[];
  enabled: boolean; // the marker switch stored on the tag
}

// Attributes to pull for an Entity
export const ENTITY_PULL =
  '[:db/id :block/uuid :db/ident :block/title :db/cardinality :logseq.property/type ' +
  ':logseq.property/hide? :logseq.property/deleted-at {:block/tags [:db/ident]} ' +
  `{:logseq.property.class/properties [:db/id]} :plugin.property.${PLUGIN_ID}/${ENABLED_PROPERTY}]`;

type Raw = Record<string, unknown>;

function isRaw(v: unknown): v is Raw {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

// The plugin API renames some pulled keys ("block/title" → "title") and keeps others in full
// (":logseq.property/type"); accept every spelling.
function field(raw: Raw, ...keys: string[]): unknown {
  for (const key of keys) {
    for (const k of [key, `:${key}`]) if (k in raw) return raw[k];
  }
  return undefined;
}

function text(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

function refs(v: unknown): Raw[] {
  return Array.isArray(v) ? v.filter(isRaw) : [];
}

const KIND_BY_CLASS: readonly [string, EntityKind][] = [
  [':logseq.class/Tag', 'tag'],
  [':logseq.class/Property', 'property'],
  [':logseq.class/Page', 'page'],
  [':logseq.class/Journal', 'page'],
];

function kindOf(classes: string[]): EntityKind {
  for (const [cls, kind] of KIND_BY_CLASS) if (classes.includes(cls)) return kind;
  return 'other';
}

// null when the value is not a pulled entity
export function toEntity(raw: unknown): Entity | null {
  if (!isRaw(raw)) return null;
  const id = field(raw, 'id', 'db/id');
  const uuid = field(raw, 'uuid', 'block/uuid');
  if (typeof id !== 'number' || typeof uuid !== 'string') return null;
  const ident = text(field(raw, 'ident', 'db/ident'));
  const classes = refs(field(raw, 'tags', 'block/tags')).map((t) => text(field(t, 'ident', 'db/ident')));
  const type = text(field(raw, 'logseq.property/type'));
  return {
    id,
    uuid,
    ident: ident || null,
    title: text(field(raw, 'title', 'block/title')),
    kind: kindOf(classes),
    deleted: field(raw, 'logseq.property/deleted-at') !== undefined,
    type: type || 'default',
    cardinality: text(field(raw, 'cardinality', 'db/cardinality')).endsWith('many') ? 'many' : 'one',
    hidden: field(raw, 'logseq.property/hide?') === true,
    tagPropertyIds: refs(field(raw, 'logseq.property.class/properties'))
      .map((p) => field(p, 'id', 'db/id'))
      .filter((pid): pid is number => typeof pid === 'number'),
    enabled: field(raw, `plugin.property.${PLUGIN_ID}/${ENABLED_PROPERTY}`) === true,
  };
}

// Rows of `[:find (pull ?e …) …]` → entities
export function toEntities(rows: unknown): Entity[] {
  if (!Array.isArray(rows)) return [];
  // Array.isArray narrows to any[]: keep the elements unknown
  const cells = rows.flatMap((row: unknown): unknown[] => (Array.isArray(row) ? (row as unknown[]) : [row]));
  return cells.flatMap((cell) => toEntity(cell) ?? []);
}
