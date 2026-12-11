// The thin layer between the plugin's logic and the Logseq plugin API. Everything that reads or
// writes the graph goes through this interface, so the logic can be tested against a fake graph.
import type { Entity } from '../model/entity';
import type { PropertySchema } from '../model/plan';

import { ENTITY_PULL, toEntities } from '../model/entity';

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

  open(uuid) {
    logseq.App.pushState('page', { name: uuid });
  },
};
