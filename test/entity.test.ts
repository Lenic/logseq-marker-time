import { describe, expect, it } from 'vitest';

import { toEntities, toEntity } from '../src/model/entity';
import { ENABLED_PROPERTY, PLUGIN_ID } from '../src/model/markers';

// Pull results as the plugin API returned them in the plugin-dev graph (2026-12-11)
const TAG = {
  ident: `:plugin.class.${PLUGIN_ID}/done`,
  [`:plugin.property.${PLUGIN_ID}/${ENABLED_PROPERTY}`]: true,
  tags: [{ ident: ':logseq.class/Tag' }],
  id: 199,
  name: 'done',
  uuid: '6b1b9c64-8e1c-48d6-bd07-fae2ccd7caa0',
  title: 'done',
  ':logseq.property.class/properties': [{ id: 197, ident: `:plugin.property.${PLUGIN_ID}/done-time` }],
};
const PROPERTY = {
  ident: `:plugin.property.${PLUGIN_ID}/done-time`,
  ':logseq.property/hide?': true,
  ':logseq.property/type': 'datetime',
  tags: [{ ident: ':logseq.class/Property' }],
  id: 197,
  name: 'done-time',
  uuid: '00000002-1901-4263-5600-000000000000',
  title: 'done-time',
  cardinality: ':db.cardinality/one',
};
const PAGE = { name: 'date', tags: [{ ident: ':logseq.class/Page' }], title: 'date', uuid: 'u-page', id: 201 };

describe('toEntity', () => {
  it('reads a tag with its tag properties and switch', () => {
    expect(toEntity(TAG)).toEqual({
      id: 199,
      uuid: '6b1b9c64-8e1c-48d6-bd07-fae2ccd7caa0',
      ident: `:plugin.class.${PLUGIN_ID}/done`,
      title: 'done',
      kind: 'tag',
      deleted: false,
      type: 'default',
      cardinality: 'one',
      hidden: false,
      tagPropertyIds: [197],
      enabled: true,
    });
  });

  it('reads the settings of a property', () => {
    expect(toEntity(PROPERTY)).toMatchObject({ kind: 'property', type: 'datetime', cardinality: 'one', hidden: true });
    expect(toEntity({ ...PROPERTY, cardinality: ':db.cardinality/many' })).toMatchObject({ cardinality: 'many' });
  });

  it('uses Logseq defaults for settings that are not set', () => {
    expect(toEntity(PAGE)).toMatchObject({
      kind: 'page',
      ident: null,
      type: 'default',
      cardinality: 'one',
      hidden: false,
      tagPropertyIds: [],
      enabled: false,
      deleted: false,
    });
  });

  it('accepts the full attribute names too', () => {
    expect(
      toEntity({
        ':db/id': 5,
        ':block/uuid': 'u5',
        ':block/title': 'x',
        ':block/tags': [{ ':db/ident': ':logseq.class/Journal' }],
      }),
    ).toMatchObject({ id: 5, uuid: 'u5', title: 'x', kind: 'page' });
  });

  it('marks entities in the recycle bin', () => {
    expect(toEntity({ ...PAGE, ':logseq.property/deleted-at': 1796971620000 })?.deleted).toBe(true);
  });

  it('calls anything without a known class "other"', () => {
    expect(toEntity({ id: 1, uuid: 'u', title: 'x' })?.kind).toBe('other');
  });

  it('rejects values that are not entities', () => {
    expect(toEntity(null)).toBeNull();
    expect(toEntity([])).toBeNull();
    expect(toEntity({ title: 'no id' })).toBeNull();
  });
});

describe('toEntities', () => {
  it('flattens query rows and drops what is not an entity', () => {
    expect(toEntities([[TAG], [PAGE], [42]]).map((e) => e.id)).toEqual([199, 201]);
    expect(toEntities(null)).toEqual([]);
  });
});
