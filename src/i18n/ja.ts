import type { Messages } from './en'

export const ja: Messages = {
  started: 'Marker Time を起動しました',
  features: {
    readonly: '読み取り専用機能',
    drop: '取り消し線機能',
    convert: 'マーカー変換機能'
  },
  startFailed: (feature, error) => `${feature}の起動に失敗しました：${error}`,

  linked: names => `リンクしました：${names.map(n => `@${n}`).join('、')}`,
  converted: items => `変換しました：${items.map(([m, t]) => `#${m} ${t}`).join('、')}`,
  notConverted: missing =>
    `変換しませんでした：${missing.map(({ tag, prop }) =>
      [tag && `タグ #${tag}`, prop && `プロパティ ${prop}`].filter(Boolean).join(' と ')).join('、')
    } が見つかりません（詳細は開発者ツールの Console にある [marker-time] のログを参照）`,
  convertFailed: error => `変換に失敗しました：${error}`,
  graphSwitched: name => `Marker Time：グラフ ${name} に切り替えました`,

  readonlyHint: key => `読み取り専用ブロック：${key} で編集`,
  dropFailed: error => `取り消し線機能でエラーが発生しました：${error}`
}
