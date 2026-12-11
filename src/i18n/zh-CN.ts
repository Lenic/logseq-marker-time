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
};
