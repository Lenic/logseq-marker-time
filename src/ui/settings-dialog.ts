import type { SwitchOnResult } from '../features/switch';
// The settings dialog: one checkbox per marker plus an "all markers" checkbox, and below them one
// for the read-only lock (see MEMORY.md, sections 5.1 and 5.5). It is drawn in the plugin's own iframe, shown over Logseq with showMainUI.
// Nothing here is stored: the switches live on the tags, errors only until the dialog closes.
import type { Messages } from '../i18n';
import type { Graph } from '../logseq/graph';
import type { Feature } from '../model/markers';

import './settings-dialog.css';

import { isSwitchedOn, switchOff, switchOn } from '../features/switch';
import { errorText } from '../lib/error';
import { currentMessages } from '../logseq/locale';
import { isMarker, LOCK, MARKERS } from '../model/markers';
import { masterState, masterTarget } from '../model/switches';

import { describeBlocker, describeFailure, describeSteps } from './describe';

const LOG = '[marker-time]';

interface Problem {
  text: string;
  uuid?: string; // the entity in the way, for the "show" link
}

interface Row {
  feature: Feature;
  on: boolean;
  busy: boolean;
  problems: Problem[];
  box: HTMLButtonElement;
  errors: HTMLUListElement;
}

export interface SettingsDialog {
  open(): Promise<void>;
  close(): void;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  children: (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...children);
  return e;
}

function checkbox(label: (Node | string)[], className: string): HTMLButtonElement {
  return el('button', { type: 'button', role: 'checkbox', class: `mt-check ${className}` }, [
    el('span', { class: 'mt-box', 'aria-hidden': 'true' }),
    ...label,
  ]);
}

// "logseq_db_plugin-dev" → "plugin-dev"
function graphLabel(name: string): string {
  return name.replace(/^logseq_db_/, '');
}

function problemsOf(m: Messages, r: SwitchOnResult): Problem[] {
  if (r.ok) return [];
  switch (r.reason) {
    case 'blocked':
      return r.blockers.map((b) => ({
        text: describeBlocker(m, b),
        ...(b.kind === 'conflict' && !b.entity.deleted ? { uuid: b.entity.uuid } : {}),
      }));
    case 'unfixable':
    case 'missing':
    case 'failed':
      return describeFailure(m, r).map((text) => ({ text }));
  }
}

export function createSettingsDialog(graph: Graph): SettingsDialog {
  let m: Messages;
  let rows: Row[] = [];
  let master: HTMLButtonElement | null = null;
  let masterBusy = false;
  let root: HTMLElement | null = null;

  function close(): void {
    if (!root) return;
    root.remove();
    root = null;
    rows = [];
    master = null;
    logseq.hideMainUI({ restoreEditingCursor: true });
  }

  function showEntity(uuid: string): void {
    close();
    graph.open(uuid);
  }

  function update(): void {
    for (const row of rows) {
      row.box.setAttribute('aria-checked', String(row.on));
      row.box.setAttribute('aria-busy', String(row.busy));
      row.box.disabled = row.busy || masterBusy;
      row.box.title = row.busy ? m.settings.busy : '';
      row.errors.replaceChildren(
        ...row.problems.map((p) => {
          const item = el('li', {}, [p.text]);
          if (p.uuid) {
            const uuid = p.uuid;
            const link = el('button', { type: 'button', class: 'mt-link' }, [m.settings.show]);
            link.addEventListener('click', () => {
              showEntity(uuid);
            });
            item.append(' ', link);
          }
          return item;
        }),
      );
    }
    if (master) {
      const ARIA = { on: 'true', off: 'false', mixed: 'mixed' } as const;
      master.setAttribute('aria-checked', ARIA[masterState(markerRows().map((r) => r.on))]);
      master.setAttribute('aria-busy', String(masterBusy));
      master.disabled = masterBusy || markerRows().some((r) => r.busy);
    }
  }

  // The rows the "all markers" checkbox covers: not the lock's
  function markerRows(): Row[] {
    return rows.filter((r) => isMarker(r.feature));
  }

  async function toggle(row: Row): Promise<void> {
    if (row.busy) return;
    row.busy = true;
    row.problems = [];
    update();
    try {
      if (row.on) {
        await switchOff(graph, row.feature);
        row.on = false;
      } else {
        const result = await switchOn(graph, row.feature);
        row.on = result.ok;
        row.problems = problemsOf(m, result);
        if (result.ok) await toast(row.feature, result);
        else console.warn(LOG, 'switching on failed', row.feature, result);
      }
    } catch (e) {
      console.error(LOG, 'switching failed', row.feature, e);
      row.problems = [{ text: m.failed(errorText(e)) }];
    } finally {
      row.busy = false;
      if (root) update();
    }
  }

  async function toast(feature: Feature, r: Extract<SwitchOnResult, { ok: true }>): Promise<void> {
    const lock = feature === LOCK;
    if (r.created.length)
      await logseq.UI.showMsg(lock ? m.lock.created : m.created(feature), 'success', { timeout: 3000 });
    if (r.fixed.length) {
      const changes = describeSteps(m, r.fixed);
      await logseq.UI.showMsg(lock ? m.lock.fixed(changes) : m.fixed(feature, changes), 'success', { timeout: 6000 });
    }
  }

  async function toggleAll(): Promise<void> {
    const target = masterTarget(masterState(markerRows().map((r) => r.on)));
    masterBusy = true;
    update();
    try {
      // One after another: they share the switch property
      for (const row of markerRows()) if (row.on !== target) await toggle(row);
    } finally {
      masterBusy = false;
      if (root) update();
    }
  }

  function build(graphName: string, theme: string, loadError: string | null): HTMLElement {
    const closeButton = el('button', { type: 'button', class: 'mt-close', 'aria-label': m.settings.close }, ['✕']);
    closeButton.addEventListener('click', close);

    master = checkbox([el('span', { class: 'mt-label' }, [m.settings.all])], 'mt-master');
    master.addEventListener('click', () => void toggleAll());

    const list = el('ul', { class: 'mt-rows' });
    const lockList = el('ul', { class: 'mt-rows' });
    for (const row of rows) {
      row.box.addEventListener('click', () => void toggle(row));
      (isMarker(row.feature) ? list : lockList).append(el('li', {}, [row.box, row.errors]));
    }

    const dialog = el(
      'div',
      { class: 'mt-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'mt-title' },
      [
        el('header', {}, [
          el('h2', { id: 'mt-title' }, [m.settings.title]),
          el('span', { class: 'mt-graph' }, [graphLabel(graphName)]),
          closeButton,
        ]),
        ...(loadError ? [el('p', { class: 'mt-load-error' }, [loadError])] : []),
        master,
        el('hr'),
        list,
        el('hr'),
        lockList,
      ],
    );

    const backdrop = el('div', { class: 'mt-backdrop', 'data-theme': theme }, [dialog]);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });
    backdrop.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
    });
    return backdrop;
  }

  function newRow(feature: Feature, on: boolean): Row {
    const label = isMarker(feature)
      ? [
          el('span', { class: 'mt-label' }, [feature]),
          el('code', {}, [`@${feature}(…)`]),
          el('span', { class: 'mt-arrow', 'aria-hidden': 'true' }, ['→']),
          el('code', {}, [`#${feature}`]),
        ]
      : [el('span', { class: 'mt-label' }, [m.settings.lock]), el('code', {}, [LOCK])];
    const box = checkbox(label, 'mt-row');
    return {
      feature,
      on,
      busy: false,
      problems: [],
      box,
      errors: el('ul', { class: 'mt-errors', 'aria-live': 'polite' }),
    };
  }

  async function open(): Promise<void> {
    if (root) return;
    m = await currentMessages();
    let loadError: string | null = null;
    const features: Feature[] = [...MARKERS, LOCK];
    const switches = new Map<Feature, boolean>();
    try {
      for (const feature of features) switches.set(feature, await isSwitchedOn(graph, feature));
    } catch (e) {
      console.error(LOG, 'reading the switches failed', e);
      loadError = m.settings.loadFailed(errorText(e));
    }
    const [current, theme] = await Promise.all([
      logseq.App.getCurrentGraph().catch(() => null),
      logseq.App.getStateFromStore<string>('ui/theme').catch(() => 'light'),
    ]);
    rows = features.map((feature) => newRow(feature, switches.get(feature) ?? false));
    root = build(current?.name ?? '', theme === 'dark' ? 'dark' : 'light', loadError);
    document.body.append(root);
    update();
    logseq.showMainUI({ autoFocus: true });
    (rows[0]?.box ?? root).focus();
  }

  return { open, close };
}
