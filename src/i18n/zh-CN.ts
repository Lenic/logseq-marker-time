import type { Messages } from './en';

export const zhCN: Messages = {
  started: 'Marker Time 已启动',
  startFailed: (error) => `Marker Time 启动失败：${error}`,

  settings: {
    command: 'Marker Time：设置',
    title: 'Marker Time · 设置',
    all: '全部标记',
    close: '关闭',
    busy: '处理中…',
    show: '查看',
    lock: '只读锁',
    loadFailed: (error) => `读取设置失败：${error}`,
  },

  blocker: {
    page: (name) => `已有同名的页面「${name}」，请先给它改名，再打开。`,
    tag: (name) => `已有同名的标签 #${name}（不是本插件建的），请先删除它，再打开。`,
    property: (name) => `已有同名的属性 ${name}（不是本插件建的），请先删除它，再打开。`,
    other: (name) => `已有名为「${name}」的内容，请先改名或删除它，再打开。`,
    inTrash: (name) => `回收站里有同名的「${name}」，请先彻底删除它，再打开。`,
    ownDeleted: (name) => `本插件的 ${name} 在回收站里，请先恢复或彻底删除它，再打开。`,
    ownWrongKind: (name) => `本插件的 ${name} 被改成了别的东西，请先删除它，再打开。`,
  },
  unfixable: (changes) => `自动修正失败：${changes.join('；')}。请手动修改后再打开。`,
  failed: (error) => `出错：${error}`,

  change: {
    createProperty: (name) => `创建属性 ${name}`,
    createTag: (name) => `创建标签 #${name}`,
    rename: (from, to) => `把 ${from} 改名回 ${to}`,
    type: (name, type) => `把 ${name} 的类型改回${type}`,
    cardinality: (name) => `把 ${name} 改回单值`,
    hidden: (name) => `把 ${name} 恢复为默认隐藏`,
    tagProperties: (tag, property) => `把 #${tag} 的标签属性改回只有 ${property}`,
  },
  typeNames: {
    datetime: '日期时间',
    checkbox: '复选框',
  },
  created: (marker) => `#${marker}：已创建标签和属性`,
  fixed: (marker, changes) => `#${marker}：已自动修正——${changes.join('；')}`,
  missing: (names) => `找不到 ${names.join('、')}。在设置中重新打开这个标记，会自动补建。`,

  linked: (items) => `已链接：${items.join('，')}`,
  newPerson: (name) => `@${name}（新建页面，已加 #Person）`,
  newPage: (name) => `@${name}（新建页面，没有加标签：图谱里找不到唯一的 Person 标签）`,
  converted: (items) => `已转换：${items.join('，')}`,
  duplicate: (items) => `未转换，块上已经有这个标签：${items.join('，')}`,
  badTime: (items) => `未转换，时间无效：${items.join('，')}`,
  switchedOff: (marker, reason) => `#${marker} 的转换已关闭。${reason}`,
  convertFailed: (error) => `转换失败：${error}`,
  completeHint: '↑↓ 或 ⌃N ⌃P 选择 · Enter / Tab 确认 · Esc 关闭',
  dropFailed: (error) => `#drop 删除线出错：${error}`,

  lock: {
    created: '只读锁：已创建属性',
    fixed: (changes) => `只读锁：已自动修正——${changes.join('；')}`,
    switchedOff: (reason) => `只读锁已关闭。${reason}`,
    hint: '这个块是只读的，点它的锁图标才能编辑。',
    noOwn: '锁来自父块或页面，这个块自己没有 readonly 属性。请先添加（在圆点上点右键）。',
    menuAdd: '添加只读属性',
    menuRemove: '移除只读属性',
    added: '已添加只读属性：已锁定',
    removed: '已移除只读属性',
    already: '已经有 readonly 属性了。',
    none: '没有 readonly 属性。',
    off: '只读锁没有打开，请先在 Marker Time 的设置里打开。',
    failed: (error) => `只读锁出错：${error}`,
  },
};
