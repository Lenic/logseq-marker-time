import type { Graph } from '../src/logseq/graph';
// Test helpers: entities and an in-memory graph that behaves like Logseq 2.0.4 does for the
// calls the plugin makes (measured in the plugin-dev graph, see MEMORY.md, section 8).
import type { Entity } from '../src/model/entity';
import type { PropertySchema } from '../src/model/plan';

import { ENABLED_PROPERTY, PLUGIN_ID } from '../src/model/markers';

let nextId = 1000;

export function entity(fields: Partial<Entity> & Pick<Entity, 'title' | 'kind'>): Entity {
  const id = fields.id ?? nextId++;
  return {
    id,
    uuid: `uuid-${String(id)}`,
    ident: null,
    deleted: false,
    type: 'default',
    cardinality: 'one',
    hidden: false,
    tagPropertyIds: [],
    enabled: false,
    ...fields,
  };
}

export const pluginProperty = (name: string): string => `:plugin.property.${PLUGIN_ID}/${name}`;
export const pluginTag = (name: string): string => `:plugin.class.${PLUGIN_ID}/${name}`;

export interface FakeBlock {
  text: string; // as the editor shows it
  tagIds: number[];
  properties: Record<string, unknown>;
}

export interface FakeGraph extends Graph {
  entities: Entity[];
  blocks: Map<string, FakeBlock>;
  editing: string | null;
  calls: string[];
  byIdent(ident: string): Entity | undefined;
}

export interface FakeOptions {
  // Schema fields the graph silently refuses to change (a fix that does not take)
  stuck?: (keyof PropertySchema)[];
  // Makes every write throw
  failWrites?: boolean;
}

export function fakeGraph(entities: Entity[] = [], options: FakeOptions = {}): FakeGraph {
  const calls: string[] = [];
  const byIdent = (ident: string): Entity | undefined => graph.entities.find((e) => e.ident === ident);
  const write = (call: string): void => {
    calls.push(call);
    if (options.failWrites) throw new Error('write refused');
  };
  const graph: FakeGraph = {
    entities,
    blocks: new Map(),
    editing: null,
    calls,
    byIdent,
    findByName: (name) => Promise.resolve(graph.entities.filter((e) => e.title.toLowerCase() === name)),
    findByIdent: (ident) => Promise.resolve(byIdent(ident) ?? null),
    upsertProperty(name, schema) {
      write(`upsertProperty ${name}`);
      const ident = pluginProperty(name);
      let p = byIdent(ident);
      if (!p) {
        p = entity({ title: name, kind: 'property', ident });
        graph.entities.push(p);
      }
      for (const f of ['type', 'cardinality', 'hidden'] as const) {
        if (!options.stuck?.includes(f)) Object.assign(p, { [f]: schema[f] });
      }
      return Promise.resolve();
    },
    createTag(name) {
      write(`createTag ${name}`);
      const ident = pluginTag(name);
      if (!byIdent(ident)) graph.entities.push(entity({ title: name, kind: 'tag', ident }));
      return Promise.resolve();
    },
    rename(uuid, title) {
      write(`rename ${uuid} ${title}`);
      const e = graph.entities.find((x) => x.uuid === uuid);
      if (e) e.title = title;
      return Promise.resolve();
    },
    setTagProperties(tagUuid, propertyIds) {
      write(`setTagProperties ${tagUuid}`);
      const e = graph.entities.find((x) => x.uuid === tagUuid);
      if (e) e.tagPropertyIds = [...propertyIds];
      return Promise.resolve();
    },
    setBlockProperty(uuid, ident, value) {
      write(`setBlockProperty ${uuid} ${ident} ${String(value)}`);
      const e = graph.entities.find((x) => x.uuid === uuid);
      if (e && ident === pluginProperty(ENABLED_PROPERTY)) e.enabled = value === true;
      const block = graph.blocks.get(uuid);
      if (block) block.properties[ident] = value;
      return Promise.resolve();
    },
    removeBlockProperty(uuid, ident) {
      write(`removeBlockProperty ${uuid} ${ident}`);
      const block = graph.blocks.get(uuid);
      if (block) Reflect.deleteProperty(block.properties, ident);
      return Promise.resolve();
    },
    readBlock(uuid) {
      const block = graph.blocks.get(uuid);
      return Promise.resolve(block ? { tagIds: [...block.tagIds], text: block.text } : null);
    },
    addBlockTag(uuid, tagUuid) {
      write(`addBlockTag ${uuid} ${tagUuid}`);
      const block = graph.blocks.get(uuid);
      const tag = graph.entities.find((x) => x.uuid === tagUuid);
      if (block && tag && !block.tagIds.includes(tag.id)) block.tagIds.push(tag.id);
      return Promise.resolve();
    },
    setBlockText(uuid, text) {
      write(`setBlockText ${uuid}`);
      const block = graph.blocks.get(uuid);
      if (block) block.text = text;
      // As Logseq does: a [[page]] reference to a name nothing goes by creates the page
      for (const [, title = ''] of text.matchAll(/\[\[([^\]]+)\]\]/g)) {
        if (!graph.entities.some((e) => e.title.toLowerCase() === title.toLowerCase()))
          graph.entities.push(entity({ title, kind: 'page' }));
      }
      return Promise.resolve();
    },
    editingBlock() {
      return Promise.resolve(graph.editing);
    },
    queryUuids() {
      return Promise.resolve([]);
    },
    queryRows() {
      return Promise.resolve([]);
    },
    editBlock(uuid) {
      calls.push(`editBlock ${uuid}`);
      graph.editing = uuid;
      return Promise.resolve();
    },
    exitEditing() {
      calls.push('exitEditing');
      graph.editing = null;
      return Promise.resolve();
    },
    open() {
      /* navigation is not part of these tests */
    },
  };
  return graph;
}

export function addBlock(graph: FakeGraph, uuid: string, text: string, tagIds: number[] = []): FakeBlock {
  const block = { text, tagIds, properties: {} };
  graph.blocks.set(uuid, block);
  return block;
}

// A graph where these markers are switched on and set up correctly
export function readyGraph(...markers: string[]): FakeGraph {
  return fakeGraph([...markers.flatMap((m) => healthyMarker(m, true)), enabledProperty()]);
}

// A marker set up correctly: tag, time property (and the shared switch property)
export function healthyMarker(marker: string, enabled = false): Entity[] {
  const time = entity({
    title: `${marker}-time`,
    kind: 'property',
    ident: pluginProperty(`${marker}-time`),
    type: 'datetime',
    hidden: true,
  });
  const tag = entity({ title: marker, kind: 'tag', ident: pluginTag(marker), tagPropertyIds: [time.id], enabled });
  return [time, tag];
}

export function enabledProperty(): Entity {
  return entity({
    title: ENABLED_PROPERTY,
    kind: 'property',
    ident: pluginProperty(ENABLED_PROPERTY),
    type: 'checkbox',
    hidden: true,
  });
}
