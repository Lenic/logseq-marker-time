import type { Messages } from './en';

export const ja: Messages = {
  started: 'Marker Time を起動しました',
  startFailed: (error) => `Marker Time の起動に失敗しました：${error}`,

  settings: {
    command: 'Marker Time：設定',
    title: 'Marker Time · 設定',
    all: 'すべてのマーカー',
    close: '閉じる',
    busy: '処理中…',
    show: '表示',
    loadFailed: (error) => `設定を読み込めませんでした：${error}`,
  },

  blocker: {
    page: (name) => `同じ名前のページ「${name}」があります。名前を変更してから、もう一度オンにしてください。`,
    tag: (name) =>
      `このプラグインが作成していない同じ名前のタグ #${name} があります。削除してから、もう一度オンにしてください。`,
    property: (name) =>
      `このプラグインが作成していない同じ名前のプロパティ ${name} があります。削除してから、もう一度オンにしてください。`,
    other: (name) =>
      `「${name}」という名前のものがあります。名前を変更するか削除してから、もう一度オンにしてください。`,
    inTrash: (name) => `ゴミ箱に同じ名前の「${name}」があります。完全に削除してから、もう一度オンにしてください。`,
    ownDeleted: (name) =>
      `このプラグインの ${name} がゴミ箱にあります。復元するか完全に削除してから、もう一度オンにしてください。`,
    ownWrongKind: (name) =>
      `このプラグインの ${name} が別のものに変更されています。削除してから、もう一度オンにしてください。`,
  },
  unfixable: (changes) =>
    `自動修正できませんでした：${changes.join('、')}。手動で修正してから、もう一度オンにしてください。`,
  failed: (error) => `エラー：${error}`,

  change: {
    createProperty: (name) => `プロパティ ${name} を作成`,
    createTag: (name) => `タグ #${name} を作成`,
    rename: (from, to) => `${from} の名前を ${to} に戻す`,
    type: (name, type) => `${name} の種類を${type}に戻す`,
    cardinality: (name) => `${name} を単一値に戻す`,
    hidden: (name) => `${name} を既定で非表示に戻す`,
    tagProperties: (tag, property) => `#${tag} のタグプロパティを ${property} だけに戻す`,
  },
  typeNames: {
    datetime: '日時',
    checkbox: 'チェックボックス',
  },
  created: (marker) => `#${marker}：タグとプロパティを作成しました`,
  fixed: (marker, changes) => `#${marker}：自動修正しました——${changes.join('、')}`,
  missing: (names) => `${names.join('、')} が見つかりません。設定でこのマーカーをもう一度オンにすると作成されます。`,

  linked: (names) => `リンクしました：${names.map((n) => `@${n}`).join('、')}`,
  converted: (items) => `変換しました：${items.join('、')}`,
  duplicate: (items) => `変換しませんでした（ブロックにすでにタグがあります）：${items.join('、')}`,
  badTime: (items) => `変換しませんでした（日時が正しくありません）：${items.join('、')}`,
  switchedOff: (marker, reason) => `#${marker} の変換をオフにしました。${reason}`,
  convertFailed: (error) => `変換に失敗しました：${error}`,
  dropFailed: (error) => `#drop の取り消し線でエラーが発生しました：${error}`,
};
