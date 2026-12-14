// The thin layer between the plugin's logic and the Logseq plugin API. Everything that reads or
// writes the graph goes through this interface, so the logic can be tested against a fake graph.
import type { Entity } from '../model/entity';
import type { PropertySchema } from '../model/plan';

import { ENTITY_PULL, toEntities } from '../model/entity';

export interface BlockInfo {
  tagIds: number[];
  // The text with references shown by name, as the editor shows it (fullTitle)
  text: string;
}

export interface Graph {
  // Every entity whose name (the lower-cased title) is `name`
  findByName(name: string): Promise<Entity[]>;
  // The entity with this internal name, e.g. ":plugin.class.<id>/done"
  findByIdent(ident: string): Promise<Entity | null>;
  // Creates the plugin's property `name`, or updates its settings when it exists
  upsertProperty(name: string, schema: PropertySchema): Promise<void>;
  // Creates the plugin's tag `name`; returns the existing one when it exists
  createTag(name: string): Promise<void>;
  rename(uuid: string, title: string): Promise<void>;
  setTagProperties(tagUuid: string, propertyIds: number[]): Promise<void>;
  setBlockProperty(uuid: string, ident: string, value: unknown): Promise<void>;
  removeBlockProperty(uuid: string, ident: string): Promise<void>;
  readBlock(uuid: string): Promise<BlockInfo | null>;
  addBlockTag(uuid: string, tagUuid: string): Promise<void>;
  // Saves text the way the editor does: references are written by name (never as #[[uuid]],
  // which Logseq 2.0.4 turns into a new tag named after the uuid)
  setBlockText(uuid: string, text: string): Promise<void>;
  // The block being edited, or null
  editingBlock(): Promise<string | null>;
  // Uuids of the blocks a datascript query `[:find ?u …]` returns
  queryUuids(query: string): Promise<string[]>;
  // The rows a datascript query returns, each as an array of its cells
  queryRows(query: string): Promise<unknown[][]>;
  editBlock(uuid: string): Promise<void>;
  // Leaves the editor; `select` selects the block, as Escape does
  exitEditing(select: boolean): Promise<void>;
  open(uuid: string): void;
}

const TAG_PROPERTIES = ':logseq.property.class/properties';

// A string literal for a datascript query. Names come from the plugin's own constants, but are
// escaped anyway.
function ednString(s: string): string {
  return JSON.stringify(s);
}

async function query(q: string): Promise<Entity[]> {
  return toEntities(await logseq.DB.datascriptQuery(q));
}

export const logseqGraph: Graph = {
  findByName: (name) =>
    query(`[:find (pull ?e ${ENTITY_PULL}) :where [?e :block/name ${ednString(name.toLowerCase())}]]`),

  async findByIdent(ident) {
    if (!/^:[\w.-]+\/[\w-]+$/.test(ident)) throw new Error(`not an internal name: ${ident}`);
    const [entity] = await query(`[:find (pull ?e ${ENTITY_PULL}) :where [?e :db/ident ${ident}]]`);
    return entity ?? null;
  },

  async upsertProperty(name, schema) {
    // The short name resolves to the plugin's own namespace
    await logseq.Editor.upsertProperty(name, {
      type: schema.type,
      cardinality: schema.cardinality,
      hide: schema.hidden,
    });
  },

  async createTag(name) {
    await logseq.Editor.createTag(name);
  },

  async rename(uuid, title) {
    await logseq.Editor.renamePage(uuid, title);
  },

  async setTagProperties(tagUuid, propertyIds) {
    // addTagProperty fails on every tag in Logseq 2.0.4 ("Not a valid tag"); writing the
    // attribute works. Upserting only appends, so clear it first.
    await logseq.Editor.removeBlockProperty(tagUuid, TAG_PROPERTIES);
    await logseq.Editor.upsertBlockProperty(tagUuid, TAG_PROPERTIES, propertyIds);
  },

  async setBlockProperty(uuid, ident, value) {
    await logseq.Editor.upsertBlockProperty(uuid, ident, value);
  },

  async removeBlockProperty(uuid, ident) {
    await logseq.Editor.removeBlockProperty(uuid, ident);
  },

  async readBlock(uuid) {
    const block = (await logseq.Editor.getBlock(uuid)) as unknown;
    if (typeof block !== 'object' || block === null) return null;
    const { tags, fullTitle, title } = block as { tags?: unknown; fullTitle?: unknown; title?: unknown };
    const tagIds = (Array.isArray(tags) ? (tags as unknown[]) : []).flatMap((t) => {
      const id = typeof t === 'number' ? t : (t as { id?: unknown } | null)?.id;
      return typeof id === 'number' ? [id] : [];
    });
    const text = typeof fullTitle === 'string' ? fullTitle : typeof title === 'string' ? title : '';
    return { tagIds, text };
  },

  async addBlockTag(uuid, tagUuid) {
    await logseq.Editor.addBlockTag(uuid, tagUuid);
  },

  async setBlockText(uuid, text) {
    await logseq.Editor.updateBlock(uuid, text);
  },

  async editingBlock() {
    const editing = await logseq.Editor.checkEditing();
    return typeof editing === 'string' ? editing : null;
  },

  async queryUuids(q) {
    const rows = (await logseq.DB.datascriptQuery(q)) as unknown;
    if (!Array.isArray(rows)) return [];
    return (rows as unknown[]).flatMap((row) => {
      const cell = Array.isArray(row) ? (row as unknown[])[0] : row;
      return typeof cell === 'string' ? [cell] : [];
    });
  },

  async queryRows(q) {
    const rows = (await logseq.DB.datascriptQuery(q)) as unknown;
    if (!Array.isArray(rows)) return [];
    return (rows as unknown[]).map((row) => (Array.isArray(row) ? (row as unknown[]) : [row]));
  },

  async editBlock(uuid) {
    await logseq.Editor.editBlock(uuid);
  },

  async exitEditing(select) {
    await logseq.Editor.exitEditingMode(select);
  },

  open(uuid) {
    logseq.App.pushState('page', { name: uuid });
  },
};
