// The read-only lock on Logseq's window (see MEMORY.md, section 5.5): marks each rendered block's
// row with the icon it shows, keeps clicks on a locked block from starting the editor (text can
// still be selected and copied), and handles clicks on the icon. A guard against accidental edits,
// not write protection.
import type { Graph } from '../logseq/graph';
import type { ChainNode, LockMark } from '../model/lock';

import type { SwitchOnResult } from './switch';

import { hostWindow } from '../logseq/host';
import {
  BLOCK_SELECTOR,
  blocksEditing,
  DOUBLE_CLICK_MS,
  EDITOR_ID,
  iconAction,
  LOCK_ATTR,
  LOCK_STYLE,
  lockMark,
  lockState,
  onIcon,
  PAGE_BLOCKS_SELECTOR,
  PAGE_SELECTOR,
  PAGE_TITLE_SELECTOR,
  PASS_SELECTOR,
  ROW_SELECTOR,
  toValues,
  valuesQuery,
} from '../model/lock';
import { LOCK, roleIdent } from '../model/markers';
import { SCHEMAS } from '../model/plan';

import { switchOff, switchOn } from './switch';

const LOG = '[marker-time]';
const TEARDOWN_KEY = '__markerTimeLockTeardown';
const VALUE = roleIdent(LOCK, 'lock');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
// The guard's hint is shown at most this often
const HINT_MS = 3000;
// An opened block that has not started editing after this long is locked again
const OPEN_WAIT_MS = 3000;
const POLL_MS = 500;

type HostWindow = Window & typeof globalThis & { [TEARDOWN_KEY]?: () => void };
// Logseq's own API on its window (not the plugin's)
interface HostApi {
  logseq?: { api?: { clear_selected_blocks?: () => void } };
}

export type Notice =
  | { kind: 'hint' } // a locked block was entered some other way than its icon
  | { kind: 'noOwn' } // a double click on a lock that comes from elsewhere
  | { kind: 'switchedOff'; failure: Exclude<SwitchOnResult, { ok: true }> }
  | { kind: 'fixed'; result: Extract<SwitchOnResult, { ok: true }> }
  | { kind: 'failed'; error: unknown };

export interface LockDeps {
  graph: Graph;
  notify: (notice: Notice) => void;
}

export type RefreshResult = { ok: true } | { ok: false; error: unknown };

// What the block menu items found
export type OwnChange = 'off' | 'done' | 'already' | 'none';

export interface Lock {
  // Reads the switch and the values again, e.g. after the graph changed
  refresh: () => Promise<RefreshResult>;
  // The block menu items: give a node its own value (true), or take it away
  addOwn: (uuid: string) => Promise<OwnChange>;
  removeOwn: (uuid: string) => Promise<OwnChange>;
  stop: () => void;
}

export function startLock({ graph, notify }: LockDeps): Lock {
  const host = hostWindow() as HostWindow;
  const doc = host.document;
  host[TEARDOWN_KEY]?.();

  let active = false;
  let values = new Map<string, boolean>();
  // The block opened for one edit by clicking its icon
  let opened: string | null = null;
  let openTimer: ReturnType<typeof setInterval> | undefined;
  let pending: { uuid: string; timer: ReturnType<typeof setTimeout> } | null = null;
  // Set by a press on an icon: the mouse events that follow it are Logseq's business no more
  let iconPress = false;
  let applyQueued = false;
  let lastHint = 0;

  // The node a node is drawn inside: the enclosing block, or for a page's own blocks the page's
  // title. A zoomed-in block has no title above it and is a root.
  function drawnInside(el: Element): Element | null {
    const up = el.parentElement?.closest(`${BLOCK_SELECTOR}, ${PAGE_BLOCKS_SELECTOR}`) ?? null;
    if (!up?.matches(PAGE_BLOCKS_SELECTOR)) return up;
    return up.closest(PAGE_SELECTOR)?.querySelector(`${PAGE_TITLE_SELECTOR} ${BLOCK_SELECTOR}`) ?? drawnInside(up);
  }

  function isTitle(el: Element): boolean {
    return (
      el.parentElement?.closest(`${PAGE_TITLE_SELECTOR}, ${BLOCK_SELECTOR}`)?.matches(PAGE_TITLE_SELECTOR) ?? false
    );
  }

  function chainOf(el: Element): ChainNode[] {
    const chain: ChainNode[] = [];
    for (let node: Element | null = el; node && chain.length < 1000; node = drawnInside(node)) {
      const uuid = node.getAttribute('blockid');
      if (uuid) chain.push({ uuid, title: isTitle(node) });
    }
    return chain;
  }

  function markOf(el: Element): { mark: LockMark | null; own: boolean | undefined; title: boolean } {
    const chain = chainOf(el);
    const state = lockState(chain, values);
    const title = chain[0]?.title ?? false;
    return { mark: lockMark(state, title, opened !== null && chain[0]?.uuid === opened), own: state.own, title };
  }

  // The row of the block itself, not of a block drawn inside it
  function rowOf(el: Element): Element | null {
    const row = el.querySelector(ROW_SELECTOR);
    return row?.closest(BLOCK_SELECTOR) === el ? row : null;
  }

  function apply(): void {
    const marked = new Set<Element>();
    if (active) {
      for (const el of doc.querySelectorAll(BLOCK_SELECTOR)) {
        const row = rowOf(el);
        const { mark } = markOf(el);
        if (!row || !mark) continue;
        marked.add(row);
        if (row.getAttribute(LOCK_ATTR) !== mark) row.setAttribute(LOCK_ATTR, mark);
      }
    }
    for (const row of doc.querySelectorAll(`[${LOCK_ATTR}]`)) if (!marked.has(row)) row.removeAttribute(LOCK_ATTR);
  }

  function scheduleApply(): void {
    if (applyQueued) return;
    applyQueued = true;
    host.requestAnimationFrame(() => {
      applyQueued = false;
      apply();
    });
  }

  // Switched on, and the property set up right: fixed first when it is not, as converting does
  async function readSwitch(): Promise<boolean> {
    const property = await graph.findByIdent(VALUE);
    if (!property || property.deleted || !property.enabled) return false;
    const schema = SCHEMAS.lock;
    const right =
      property.title === LOCK &&
      property.type === schema.type &&
      property.cardinality === schema.cardinality &&
      property.hidden === schema.hidden;
    if (right) return true;
    const result = await switchOn(graph, LOCK, { create: false });
    if (result.ok) {
      notify({ kind: 'fixed', result });
      return true;
    }
    await switchOff(graph, LOCK);
    notify({ kind: 'switchedOff', failure: result });
    return false;
  }

  async function refresh(): Promise<RefreshResult> {
    try {
      active = await readSwitch();
      values = active ? toValues(await graph.queryRows(valuesQuery())) : new Map<string, boolean>();
      if (!active) close();
      apply();
      return { ok: true };
    } catch (error) {
      return { ok: false, error };
    }
  }

  // ---- opening a locked block for one edit ----

  function close(): void {
    opened = null;
    clearInterval(openTimer);
  }

  // Logseq removes the editor without a blur event the plugin could rely on: watch for the block
  // to stop being edited
  function open(uuid: string): void {
    close();
    opened = uuid;
    let seen = false;
    const since = Date.now();
    openTimer = setInterval(() => {
      void graph.editingBlock().then((editing) => {
        if (opened !== uuid) return;
        if (editing === uuid) seen = true;
        else if (seen || Date.now() - since > OPEN_WAIT_MS) {
          close();
          scheduleApply();
        }
      });
    }, POLL_MS);
  }

  function blockFor(uuid: string, el: Element): Element | null {
    if (el.isConnected) return el;
    return doc.querySelector(`${BLOCK_SELECTOR}[blockid="${uuid}"]`);
  }

  async function runIcon(clicks: 1 | 2, uuid: string, element: Element): Promise<void> {
    const el = blockFor(uuid, element);
    if (!el || !active) return;
    const { mark, own } = markOf(el);
    if (!mark) return;
    const editing = (await graph.editingBlock()) === uuid;
    const action = iconAction(clicks, mark, own, editing);
    switch (action.kind) {
      case 'edit':
        open(uuid);
        apply();
        await graph.editBlock(uuid);
        return;
      case 'exit':
        close();
        await graph.exitEditing(true);
        apply();
        return;
      case 'set':
        // Locking the block being edited keeps it open until the edit ends
        if (action.value && editing) open(uuid);
        await graph.setBlockProperty(uuid, VALUE, action.value);
        values.set(uuid, action.value);
        apply();
        return;
      case 'noOwn':
        notify({ kind: 'noOwn' });
        return;
      case 'none':
        return;
    }
  }

  function clickIcon(uuid: string, el: Element): void {
    const run = (clicks: 1 | 2): void => {
      runIcon(clicks, uuid, el).catch((error: unknown) => {
        notify({ kind: 'failed', error });
      });
    };
    if (pending?.uuid === uuid) {
      clearTimeout(pending.timer);
      pending = null;
      run(2);
      return;
    }
    if (pending) clearTimeout(pending.timer);
    pending = {
      uuid,
      timer: setTimeout(() => {
        pending = null;
        run(1);
      }, DOUBLE_CLICK_MS),
    };
  }

  // ---- events on Logseq's window ----

  // The block whose icon is under the point, if any
  function iconAt(target: Element, x: number, y: number): Element | null {
    const el = target.closest(BLOCK_SELECTOR);
    const row = el && rowOf(el);
    if (!el || !row?.hasAttribute(LOCK_ATTR) || !row.contains(target)) return null;
    return onIcon(row.getBoundingClientRect(), x, y, isTitle(el)) ? el : null;
  }

  // Logseq starts editing on pointerdown: stopping it in the capture phase keeps the block out of
  // the editor, and lets a drag select its text
  function onPointerDown(e: PointerEvent): void {
    iconPress = false;
    if (!active || e.button !== 0) return;
    const target = e.target as Element | null;
    if (!target || typeof target.closest !== 'function') return;
    const icon = iconAt(target, e.clientX, e.clientY);
    if (icon) {
      iconPress = true;
      e.preventDefault();
      e.stopPropagation();
      const uuid = icon.getAttribute('blockid');
      if (uuid) clickIcon(uuid, icon);
      return;
    }
    if (e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return;
    const el = target.closest(BLOCK_SELECTOR);
    if (!el || !target.closest('.block-content') || target.closest(PASS_SELECTOR)) return;
    if (!blocksEditing(markOf(el).mark)) return;
    e.stopPropagation();
    // Logseq clears a text selection while blocks are selected: drop the block selection first
    if (doc.querySelector('.ls-block.selected')) {
      try {
        (host as unknown as HostApi).logseq?.api?.clear_selected_blocks?.();
      } catch (error) {
        console.warn(LOG, 'clearing the block selection failed', error);
      }
    }
  }

  // The rest of a press on an icon: no focus change (the editor stays open), no click for Logseq
  function onIconFollowUp(e: MouseEvent): void {
    if (!iconPress) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'click') iconPress = false;
  }

  // Every other way into the editor (keyboard, a new block, Logseq's own commands): leave it again
  function onFocusIn(e: FocusEvent): void {
    if (!active) return;
    const target = e.target as Element | null;
    const uuid = target?.tagName === 'TEXTAREA' ? EDITOR_ID.exec(target.id)?.[1] : undefined;
    if (!target || !uuid || uuid === opened) return;
    const el = target.closest(BLOCK_SELECTOR);
    if (!el || !blocksEditing(markOf(el).mark)) return;
    void graph.exitEditing(false).then(() => {
      const now = Date.now();
      if (now - lastHint < HINT_MS) return;
      lastHint = now;
      notify({ kind: 'hint' });
    });
  }

  // ---- the block menu ----

  async function ownValue(uuid: string): Promise<boolean | undefined> {
    if (!UUID.test(uuid)) throw new Error(`not a uuid: ${uuid}`);
    const rows = await graph.queryRows(`[:find ?v :where [?b :block/uuid #uuid "${uuid}"] [?b ${VALUE} ?v]]`);
    const value = rows[0]?.[0];
    return typeof value === 'boolean' ? value : undefined;
  }

  async function addOwn(uuid: string): Promise<OwnChange> {
    await refresh();
    if (!active) return 'off';
    if ((await ownValue(uuid)) !== undefined) return 'already';
    await graph.setBlockProperty(uuid, VALUE, true);
    values.set(uuid, true);
    apply();
    return 'done';
  }

  async function removeOwn(uuid: string): Promise<OwnChange> {
    await refresh();
    if (!active) return 'off';
    if ((await ownValue(uuid)) === undefined) return 'none';
    await graph.removeBlockProperty(uuid, VALUE);
    values.delete(uuid);
    if (opened === uuid) close();
    apply();
    return 'done';
  }

  // ---- start and stop ----

  const focusListener = (e: FocusEvent): void => {
    onFocusIn(e);
  };
  const FOLLOW_UPS = ['mousedown', 'mouseup', 'click'] as const;
  host.addEventListener('pointerdown', onPointerDown, true);
  for (const type of FOLLOW_UPS) host.addEventListener(type, onIconFollowUp, true);
  doc.addEventListener('focusin', focusListener, true);
  const observer = new host.MutationObserver((mutations) => {
    if (mutations.some((m) => m.addedNodes.length)) scheduleApply();
  });
  observer.observe(doc.body, { childList: true, subtree: true });
  logseq.provideStyle({ key: 'marker-time-lock', style: LOCK_STYLE });

  function stop(): void {
    host.removeEventListener('pointerdown', onPointerDown, true);
    for (const type of FOLLOW_UPS) host.removeEventListener(type, onIconFollowUp, true);
    doc.removeEventListener('focusin', focusListener, true);
    observer.disconnect();
    close();
    if (pending) clearTimeout(pending.timer);
    for (const row of doc.querySelectorAll(`[${LOCK_ATTR}]`)) row.removeAttribute(LOCK_ATTR);
    if (host[TEARDOWN_KEY] === stop) host[TEARDOWN_KEY] = undefined;
  }
  host[TEARDOWN_KEY] = stop;

  console.info(LOG, 'read-only lock started');
  return { refresh, addOwn, removeOwn, stop };
}
