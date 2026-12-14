import type { Entity } from '../src/model/entity';
import type { Snapshot } from '../src/model/plan';

import { describe, expect, it } from 'vitest';

import { ENABLED_PROPERTY } from '../src/model/markers';
import { planFeature } from '../src/model/plan';

import { enabledProperty, entity, healthyMarker, pluginProperty, pluginTag } from './fixtures';

// A snapshot of `entities` for the marker "done", the way readSnapshot builds it
function snapshot(entities: Entity[]): Snapshot {
  const named = (name: string): Entity[] => entities.filter((e) => e.title.toLowerCase() === name);
  const own = (ident: string): Entity | null => entities.find((e) => e.ident === ident) ?? null;
  return {
    feature: 'done',
    named: { tag: named('done'), time: named('done-time'), enabled: named(ENABLED_PROPERTY) },
    own: {
      tag: own(pluginTag('done')),
      time: own(pluginProperty('done-time')),
      enabled: own(pluginProperty(ENABLED_PROPERTY)),
    },
  };
}

function healthy(): Entity[] {
  return [...healthyMarker('done'), enabledProperty()];
}

describe('planFeature', () => {
  it('has nothing to do when everything is in place', () => {
    expect(planFeature(snapshot(healthy()))).toEqual({ blockers: [], steps: [] });
  });

  it('creates the properties, then the tag, in an empty graph', () => {
    expect(planFeature(snapshot([])).steps.map((s) => `${s.kind} ${s.role}`)).toEqual([
      'createProperty time',
      'createProperty enabled',
      'createTag tag',
    ]);
  });

  it('links the time property only once it exists', () => {
    const [time, tag] = healthyMarker('done');
    if (!time || !tag) throw new Error('fixture');
    tag.tagPropertyIds = [];
    expect(planFeature(snapshot([tag, enabledProperty()])).steps.map((s) => s.kind)).toEqual(['createProperty']);
    expect(planFeature(snapshot([time, tag, enabledProperty()])).steps).toEqual([
      expect.objectContaining({ kind: 'fixTagProperties', tagUuid: tag.uuid, propertyId: time.id }),
    ]);
  });

  it('removes extra tag properties', () => {
    const entities = healthy();
    const tag = entities.find((e) => e.kind === 'tag');
    if (!tag) throw new Error('fixture');
    tag.tagPropertyIds.push(4242);
    expect(planFeature(snapshot(entities)).steps.map((s) => s.kind)).toEqual(['fixTagProperties']);
  });

  it('lists every property setting that is wrong', () => {
    const entities = healthy();
    const time = entities.find((e) => e.title === 'done-time');
    if (!time) throw new Error('fixture');
    Object.assign(time, { type: 'default', cardinality: 'many', hidden: false });
    expect(planFeature(snapshot(entities)).steps).toEqual([
      expect.objectContaining({ kind: 'fixSchema', role: 'time', fields: ['type', 'cardinality', 'hidden'] }),
    ]);
  });

  it('renames the plugin’s own entities back', () => {
    const entities = healthy();
    for (const e of entities) e.title = e.title === 'done' ? 'Finished' : e.title;
    expect(planFeature(snapshot(entities)).steps).toEqual([
      expect.objectContaining({ kind: 'rename', role: 'tag', from: 'Finished', to: 'done' }),
    ]);
  });

  it('accepts its own entity under a different case only after renaming it back', () => {
    const entities = healthy();
    for (const e of entities) if (e.title === 'done') e.title = 'Done';
    const plan = planFeature(snapshot(entities));
    expect(plan.blockers).toEqual([]);
    expect(plan.steps).toEqual([expect.objectContaining({ kind: 'rename', from: 'Done', to: 'done' })]);
  });

  describe('stops, and changes nothing, when', () => {
    it.each([
      ['a page has the tag’s name', entity({ title: 'Done', kind: 'page' })],
      ['a user tag has the tag’s name', entity({ title: 'done', kind: 'tag', ident: ':user.class/done-Ab3dEfgh' })],
      [
        'another plugin’s tag has the name',
        entity({ title: 'done', kind: 'tag', ident: ':plugin.class.marker-time/done' }),
      ],
      [
        'a property has the time property’s name',
        entity({ title: 'done-time', kind: 'property', ident: ':user.property/done-time' }),
      ],
      [
        'a user property has the switch property’s name',
        entity({ title: 'Marker-Enabled', kind: 'property', ident: ':user.property/marker-enabled' }),
      ],
      ['a page in the recycle bin has the name', entity({ title: 'done', kind: 'page', deleted: true })],
    ])('%s', (_, other) => {
      const plan = planFeature(snapshot([...healthy(), other]));
      expect(plan.steps).toEqual([]);
      expect(plan.blockers).toEqual([
        expect.objectContaining({
          kind: 'conflict',
          entity: { uuid: other.uuid, title: other.title, kind: other.kind, deleted: other.deleted },
        }),
      ]);
    });

    it('its own entity is in the recycle bin', () => {
      const entities = healthy();
      const time = entities.find((e) => e.title === 'done-time');
      if (!time) throw new Error('fixture');
      time.deleted = true;
      expect(planFeature(snapshot(entities)).blockers).toEqual([
        { kind: 'ownDeleted', role: 'time', name: 'done-time' },
      ]);
    });

    it('its own entity is no longer a tag', () => {
      const entities = healthy();
      const tag = entities.find((e) => e.kind === 'tag');
      if (!tag) throw new Error('fixture');
      tag.kind = 'page';
      expect(planFeature(snapshot(entities)).blockers).toEqual([{ kind: 'ownWrongKind', role: 'tag', name: 'done' }]);
    });
  });

  it('reports every blocker at once', () => {
    const plan = planFeature(
      snapshot([entity({ title: 'done', kind: 'page' }), entity({ title: 'done-time', kind: 'page' })]),
    );
    expect(plan.blockers.map((b) => b.role).sort()).toEqual(['tag', 'time']);
  });
});
