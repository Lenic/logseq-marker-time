import type { Blocker, Step } from '../src/model/plan';

import { describe, expect, it } from 'vitest';

import { messagesFor } from '../src/i18n';
import { SCHEMAS } from '../src/model/plan';
import { describeBlocker, describeConversion, describeSteps } from '../src/ui/describe';

const ref = (title: string, kind: 'page' | 'tag' | 'property' | 'other', deleted = false) => ({
  uuid: 'u',
  title,
  kind,
  deleted,
});

const PAGE: Blocker = { kind: 'conflict', role: 'tag', name: 'date', entity: ref('date', 'page') };
const USER_TAG: Blocker = { kind: 'conflict', role: 'tag', name: 'confirm', entity: ref('confirm', 'tag') };
const IN_TRASH: Blocker = { kind: 'conflict', role: 'tag', name: 'revert', entity: ref('Revert', 'page', true) };
const OWN_DELETED: Blocker = { kind: 'ownDeleted', role: 'tag', name: 'done' };
const BLOCKERS: Blocker[] = [
  PAGE,
  USER_TAG,
  { kind: 'conflict', role: 'time', name: 'done-time', entity: ref('done-time', 'property') },
  { kind: 'conflict', role: 'tag', name: 'drop', entity: ref('drop', 'other') },
  IN_TRASH,
  OWN_DELETED,
  { kind: 'ownWrongKind', role: 'time', name: 'done-time' },
];

const CREATE_TIME: Step = { kind: 'createProperty', role: 'time', name: 'done-time', schema: SCHEMAS.time };
const STEPS: Step[] = [
  CREATE_TIME,
  { kind: 'createTag', role: 'tag', name: 'done' },
  { kind: 'rename', role: 'tag', uuid: 'u', from: 'Finished', to: 'done' },
  {
    kind: 'fixSchema',
    role: 'time',
    name: 'done-time',
    schema: SCHEMAS.time,
    fields: ['type', 'cardinality', 'hidden'],
  },
  { kind: 'fixTagProperties', role: 'tag', tagUuid: 'u', tagName: 'done', propertyId: 1, propertyName: 'done-time' },
];

describe('describe', () => {
  it('writes the Chinese texts from the design', () => {
    const m = messagesFor('zh-CN');
    expect(describeBlocker(m, PAGE)).toBe('已有同名的页面「date」，请先给它改名，再打开。');
    expect(describeBlocker(m, USER_TAG)).toBe('已有同名的标签 #confirm（不是本插件建的），请先删除它，再打开。');
    expect(describeBlocker(m, IN_TRASH)).toBe('回收站里有同名的「Revert」，请先彻底删除它，再打开。');
    expect(describeBlocker(m, OWN_DELETED)).toBe('本插件的 #done 在回收站里，请先恢复或彻底删除它，再打开。');
    expect(describeSteps(m, STEPS)).toEqual([
      '创建属性 done-time',
      '创建标签 #done',
      '把 #Finished 改名回 #done',
      '把 done-time 的类型改回日期时间',
      '把 done-time 改回单值',
      '把 done-time 恢复为默认隐藏',
      '把 #done 的标签属性改回只有 done-time',
    ]);
  });

  it.each(['en', 'zh-CN', 'ja'] as const)('%s has a text for every blocker and step', (locale) => {
    const m = messagesFor(locale);
    const texts = [...BLOCKERS.map((b) => describeBlocker(m, b)), ...describeSteps(m, STEPS)];
    expect(texts).toHaveLength(BLOCKERS.length + 7);
    for (const t of texts) expect(t).not.toMatch(/undefined|null|\[object/);
  });
});

describe('describeConversion', () => {
  it('warns when a new person could not be tagged', () => {
    const m = messagesFor('en');
    const report = { linked: ['Zed'], newPeople: [{ name: 'Zed', tagged: false }], converted: [], duplicates: [] };
    expect(describeConversion(m, { ...report, badTimes: [], fixed: [], switchedOff: [] })).toEqual([
      { text: m.linked([m.newPage('Zed')]), status: 'warning' },
    ]);
  });

  it('lists what was done, then what was not', () => {
    const m = messagesFor('zh-CN');
    expect(
      describeConversion(m, {
        linked: ['Dave', '小明'],
        newPeople: [{ name: '小明', tagged: true }],
        converted: [{ marker: 'done', time: '2026-12-11 11:49', ms: 0 }],
        duplicates: [{ marker: 'done', time: '2026-12-12', raw: '@done(2026-12-12)', start: 0, end: 0 }],
        badTimes: [{ marker: 'date', time: 'x', raw: '@date(x)', start: 0, end: 0 }],
        fixed: [],
        switchedOff: [{ marker: 'drop', failure: { ok: false, reason: 'missing', steps: [CREATE_TIME] } }],
      }),
    ).toEqual([
      { text: '已链接：@Dave，@小明（新建页面，已加 #Person）', status: 'success' },
      { text: '已转换：#done 2026-12-11 11:49', status: 'success' },
      { text: '未转换，块上已经有这个标签：@done(2026-12-12)', status: 'warning' },
      { text: '未转换，时间无效：@date(x)', status: 'warning' },
      {
        text: '#drop 的转换已关闭。找不到 done-time。在设置中重新打开这个标记，会自动补建。',
        status: 'warning',
      },
    ]);
  });
});
