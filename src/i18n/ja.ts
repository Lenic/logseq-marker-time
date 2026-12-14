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
    lock: '読み取り専用ロック',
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

  linked: (items) => `リンクしました：${items.join('、')}`,
  newPerson: (name) => `@${name}（ページを新規作成し、#Person を付けました）`,
  newPage: (name) =>
    `@${name}（ページを新規作成しました。Person という名前のタグが 1 つに決まらないため、タグは付けていません）`,
  converted: (items) => `変換しました：${items.join('、')}`,
  duplicate: (items) => `変換しませんでした（ブロックにすでにタグがあります）：${items.join('、')}`,
  badTime: (items) => `変換しませんでした（日時が正しくありません）：${items.join('、')}`,
  switchedOff: (marker, reason) => `#${marker} の変換をオフにしました。${reason}`,
  convertFailed: (error) => `変換に失敗しました：${error}`,
  completeHint: '↑↓ または ⌃N ⌃P で選択 · Enter / Tab 決定 · Esc 閉じる',
  dropFailed: (error) => `#drop の取り消し線でエラーが発生しました：${error}`,

  lock: {
    created: '読み取り専用ロック：プロパティを作成しました',
    fixed: (changes) => `読み取り専用ロック：自動で修正しました：${changes.join('、')}`,
    switchedOff: (reason) => `読み取り専用ロックをオフにしました。${reason}`,
    hint: 'このブロックは読み取り専用です。編集するには鍵アイコンをクリックしてください。',
    noOwn:
      'ロックは親ブロックかページから来ています。このブロック自身には readonly プロパティがありません。先に追加してください（箇条書きの点を右クリック）。',
    menuAdd: '読み取り専用プロパティを追加',
    menuRemove: '読み取り専用プロパティを削除',
    added: '読み取り専用プロパティを追加しました：ロック中',
    removed: '読み取り専用プロパティを削除しました',
    already: 'すでに readonly プロパティがあります。',
    none: 'readonly プロパティがありません。',
    off: '読み取り専用ロックがオフです。先に Marker Time の設定でオンにしてください。',
    failed: (error) => `読み取り専用ロック：${error}`,
  },
};
