import type { Messages } from './en'

export const zhCN: Messages = {
  started: 'Marker Time 已启动',
  features: {
    readonly: '只读功能',
    drop: '删除线功能',
    convert: '标记转换功能'
  },
  startFailed: (feature, error) => `${feature}启动失败：${error}`,

  linked: names => `已链接：${names.map(n => `@${n}`).join('，')}`,
  converted: items => `已转换：${items.map(([m, t]) => `#${m} ${t}`).join('，')}`,
  notConverted: missing =>
    `未转换：找不到 ${missing.map(({ tag, prop }) =>
      [tag && `标签 #${tag}`, prop && `属性 ${prop}`].filter(Boolean).join(' 和 ')).join('、')
    }（详情见开发者工具 Console 中的 [marker-time] 日志）`,
  convertFailed: error => `转换失败：${error}`,
  graphSwitched: name => `Marker Time：已切换到图谱 ${name}`,

  readonlyHint: key => `只读块：按 ${key} 编辑`,
  dropFailed: error => `删除线功能出错：${error}`
}
