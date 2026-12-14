// The read-only lock (see MEMORY.md, section 5.5): which rendered blocks are locked, which icon
// each one shows, and what clicking the icon does. Pure: no DOM, no API.
//
// A node's own `readonly` value: true locks it, false unlocks it, none (the property is absent)
// leaves it to the nodes it is drawn inside. Inheritance follows what is on screen, as the #drop
// strikethrough does: a reference or embed follows the block it is drawn in, a zoomed-in block is
// a root, and the blocks of a page follow the page's title, while its references do not.
import { LOCK, roleIdent } from './markers';

// On a block's row: which icon it shows (a LockMark)
export const LOCK_ATTR = 'data-mt-lock';
export const BLOCK_SELECTOR = '.ls-block[blockid]';
// Inside a page: the page's own blocks (not its references), and its title, itself a block
export const PAGE_BLOCKS_SELECTOR = '.ls-page-blocks';
export const PAGE_SELECTOR = '.page';
export const PAGE_TITLE_SELECTOR = '.ls-page-title';
// The row holding a block's content or editor; the icon sits at its right end
export const ROW_SELECTOR = '.block-row';
export const EDITOR_ID = /^edit-block-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
// Clicks here inside a locked block keep their normal behaviour (properties, links, buttons, inputs)
export const PASS_SELECTOR =
  '.ls-properties-area, .block-properties, a, button, input, select, textarea, [role="button"], [contenteditable="true"]';

// How long a first click waits for a second one before it counts as a single click
export const DOUBLE_CLICK_MS = 300;

export type LockMark =
  | 'own' // locked by its own value
  | 'inherited' // locked by a node it is drawn inside
  | 'open' // unlocked by its own value
  | 'temp' // locked, opened for this one edit by clicking its icon
  | 'page-locked' // a page title: the page's own value is true (the title itself stays editable)
  | 'page-open'; // a page title: the page's own value is false

// A rendered node and the nodes it is drawn inside, nearest first
export interface ChainNode {
  uuid: string;
  title: boolean; // a page title
}

export interface LockState {
  own: boolean | undefined;
  locked: boolean;
}

// The nearest value on the chain decides; none at all: editable
export function lockState(chain: readonly ChainNode[], values: ReadonlyMap<string, boolean>): LockState {
  const own = chain[0] ? values.get(chain[0].uuid) : undefined;
  for (const node of chain) {
    const value = values.get(node.uuid);
    if (value !== undefined) return { own, locked: value };
  }
  return { own, locked: false };
}

// The icon a node shows; null for none (editable without a value of its own)
export function lockMark(state: LockState, title: boolean, opened: boolean): LockMark | null {
  if (title) {
    if (state.own === undefined) return null;
    return state.own ? 'page-locked' : 'page-open';
  }
  if (state.locked) {
    if (opened) return 'temp';
    return state.own ? 'own' : 'inherited';
  }
  return state.own === false ? 'open' : null;
}

// Clicking into it must not start editing. Page titles always stay editable.
export function blocksEditing(mark: LockMark | null): boolean {
  return mark === 'own' || mark === 'inherited';
}

export type IconAction =
  | { kind: 'edit' } // open the locked block for one edit
  | { kind: 'exit' } // leave the editor, as Escape does: the block is locked again
  | { kind: 'set'; value: boolean } // change the node's own value for good
  | { kind: 'noOwn' } // a double click needs a value of the node's own
  | { kind: 'none' };

export function iconAction(clicks: 1 | 2, mark: LockMark, own: boolean | undefined, editing: boolean): IconAction {
  if (clicks === 2) return own === undefined ? { kind: 'noOwn' } : { kind: 'set', value: !own };
  switch (mark) {
    case 'own':
    case 'inherited':
      return { kind: 'edit' };
    case 'temp':
      return { kind: 'exit' };
    case 'open':
      return editing ? { kind: 'exit' } : { kind: 'none' };
    case 'page-locked':
    case 'page-open':
      return { kind: 'none' };
  }
}

// Uuid → own value of every node that has one
export function valuesQuery(): string {
  return `[:find ?u ?v :where [?b ${roleIdent(LOCK, 'lock')} ?v] [?b :block/uuid ?u]]`;
}

export function toValues(rows: readonly (readonly unknown[])[]): Map<string, boolean> {
  const values = new Map<string, boolean>();
  for (const [uuid, value] of rows) {
    if (typeof uuid === 'string' && typeof value === 'boolean') values.set(uuid, value);
  }
  return values;
}

// The icon: its size and where it sits at the right end of the row. A block's on its first line;
// a page title's centred on the title.
export const ICON = 16;
export const TITLE_ICON = 18;
const INSET = 3;

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

// Whether a point is on the icon of a row, with a few pixels to spare
export function onIcon(row: Rect, x: number, y: number, title: boolean): boolean {
  const size = (title ? TITLE_ICON : ICON) + 2 * INSET;
  const top = title ? (row.top + row.bottom - size) / 2 : row.top;
  return x >= row.right - size - INSET && x <= row.right && y >= top && y <= top + size;
}

// Tabler icons (MIT), the set Logseq's own icons come from
const PATHS = {
  lock:
    '<path d="M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-6z"/>' +
    '<path d="M11 16a1 1 0 1 0 2 0a1 1 0 0 0 -2 0"/><path d="M8 11v-4a4 4 0 1 1 8 0v4"/>',
  open:
    '<path d="M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2z"/>' +
    '<path d="M11 16a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M8 11v-5a4 4 0 0 1 8 0"/>',
  pencil: '<path d="M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4"/><path d="M13.5 6.5l4 4"/>',
};

function mask(paths: string): string {
  const svg =
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' " +
    `stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>${paths.replace(/"/g, "'")}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const ICONS: Readonly<Record<LockMark, { icon: keyof typeof PATHS; color: string; opacity: number }>> = {
  own: { icon: 'lock', color: '--mt-lock-orange', opacity: 1 },
  inherited: { icon: 'lock', color: '--mt-lock-gray', opacity: 0.35 },
  open: { icon: 'pencil', color: '--mt-lock-green', opacity: 1 },
  temp: { icon: 'open', color: '--mt-lock-blue', opacity: 1 },
  'page-locked': { icon: 'lock', color: '--mt-lock-orange', opacity: 1 },
  'page-open': { icon: 'pencil', color: '--mt-lock-green', opacity: 1 },
};

const row = (mark: LockMark): string => `${ROW_SELECTOR}[${LOCK_ATTR}="${mark}"]`;
const rows = (marks: readonly LockMark[]): string => marks.map(row).join(', ');
const BLOCK_MARKS: readonly LockMark[] = ['own', 'inherited', 'open', 'temp'];
const TITLE_MARKS: readonly LockMark[] = ['page-locked', 'page-open'];

export const LOCK_STYLE = `
:root {
  --mt-lock-orange: #c2410c;
  --mt-lock-green: #15803d;
  --mt-lock-blue: #1d4ed8;
  --mt-lock-gray: #4b5563;
}
html[data-theme="dark"] {
  --mt-lock-orange: #fb923c;
  --mt-lock-green: #4ade80;
  --mt-lock-blue: #60a5fa;
  --mt-lock-gray: #d4d4d4;
}
${rows([...BLOCK_MARKS, ...TITLE_MARKS])} {
  position: relative;
  padding-right: ${String(ICON + 2 * INSET + 4)}px;
}
${rows([...BLOCK_MARKS, ...TITLE_MARKS]).replace(/, /g, '::after, ')}::after {
  content: "";
  position: absolute;
  right: ${String(INSET)}px;
  width: ${String(ICON)}px;
  height: ${String(ICON)}px;
  cursor: pointer;
  -webkit-mask: var(--mt-lock-icon) center / contain no-repeat;
  mask: var(--mt-lock-icon) center / contain no-repeat;
  background-color: var(--mt-lock-color);
  opacity: var(--mt-lock-opacity);
  transition: opacity 0.15s;
}
${rows(BLOCK_MARKS).replace(/, /g, '::after, ')}::after {
  top: ${String(INSET + 2)}px;
}
${rows(TITLE_MARKS).replace(/, /g, '::after, ')}::after {
  top: calc(50% - ${String(TITLE_ICON / 2)}px);
  width: ${String(TITLE_ICON)}px;
  height: ${String(TITLE_ICON)}px;
}
${row('inherited')}:hover::after {
  opacity: 0.9;
}
${(Object.keys(ICONS) as LockMark[])
  .map((m) => {
    const { icon, color, opacity } = ICONS[m];
    return `${row(m)} { --mt-lock-icon: ${mask(PATHS[icon])}; --mt-lock-color: var(${color}); --mt-lock-opacity: ${String(opacity)}; }`;
  })
  .join('\n')}
/* Logseq sets user-select: none on selected blocks; keep a locked block's text copyable */
${rows(['own', 'inherited'])},
${rows(['own', 'inherited']).replace(/, /g, ' *, ')} * {
  user-select: text !important;
}
`;
