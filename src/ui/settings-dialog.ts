import type { SwitchOnResult } from '../features/switch';
// The settings dialog: one checkbox per marker plus an "all markers" checkbox (see MEMORY.md,
// section 5.1). It is drawn in the plugin's own iframe, shown over Logseq with showMainUI.
// Nothing here is stored: the switches live on the tags, errors only until the dialog closes.
import type { Messages } from '../i18n';
import type { Graph } from '../logseq/graph';
import type { Marker } from '../model/markers';

import './settings-dialog.css';

import { isSwitchedOn, switchOff, switchOn } from '../features/switch';
import { errorText } from '../lib/error';
import { currentMessages } from '../logseq/locale';
import { MARKERS } from '../model/markers';
import { masterState, masterTarget } from '../model/switches';

import { describeBlocker, describeSteps } from './describe';

const LOG = '[marker-time]';

interface Problem {
  text: string;
  uuid?: string; // the entity in the way, for the "show" link
}

interface Row {
  marker: Marker;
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
      return [{ text: m.unfixable(describeSteps(m, r.steps)) }];
    case 'failed':
      return [{ text: m.failed(r.error) }];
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
      master.setAttribute('aria-checked', ARIA[masterState(rows.map((r) => r.on))]);
      master.setAttribute('aria-busy', String(masterBusy));
      master.disabled = masterBusy || rows.some((r) => r.busy);
    }
  }

  async function toggle(row: Row): Promise<void> {
    if (row.busy) return;
    row.busy = true;
    row.problems = [];
    update();
    try {
      if (row.on) {
        await switchOff(graph, row.marker);
        row.on = false;
      } else {
        const result = await switchOn(graph, row.marker);
        row.on = result.ok;
        row.problems = problemsOf(m, result);
        if (result.ok) await toast(row.marker, result);
        else console.warn(LOG, 'switching on failed', row.marker, result);
      }
    } catch (e) {
      console.error(LOG, 'switching failed', row.marker, e);
      row.problems = [{ text: m.failed(errorText(e)) }];
    } finally {
      row.busy = false;
      if (root) update();
    }
  }

  async function toast(marker: Marker, r: Extract<SwitchOnResult, { ok: true }>): Promise<void> {
    if (r.created.length) await logseq.UI.showMsg(m.created(marker), 'success', { timeout: 3000 });
    if (r.fixed.length)
      await logseq.UI.showMsg(m.fixed(marker, describeSteps(m, r.fixed)), 'success', { timeout: 6000 });
  }

  async function toggleAll(): Promise<void> {
    const target = masterTarget(masterState(rows.map((r) => r.on)));
    masterBusy = true;
    update();
    try {
      // One after another: they share the "enabled" property
      for (const row of rows) if (row.on !== target) await toggle(row);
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
    for (const row of rows) {
      row.box.addEventListener('click', () => void toggle(row));
      list.append(el('li', {}, [row.box, row.errors]));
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

  function newRow(marker: Marker, on: boolean): Row {
    const box = checkbox(
      [
        el('span', { class: 'mt-label' }, [marker]),
        el('code', {}, [`@${marker}(…)`]),
        el('span', { class: 'mt-arrow', 'aria-hidden': 'true' }, ['→']),
        el('code', {}, [`#${marker}`]),
      ],
      'mt-row',
    );
    return {
      marker,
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
    const switches = new Map<Marker, boolean>();
    try {
      for (const marker of MARKERS) switches.set(marker, await isSwitchedOn(graph, marker));
    } catch (e) {
      console.error(LOG, 'reading the switches failed', e);
      loadError = m.settings.loadFailed(errorText(e));
    }
    const [current, theme] = await Promise.all([
      logseq.App.getCurrentGraph().catch(() => null),
      logseq.App.getStateFromStore<string>('ui/theme').catch(() => 'light'),
    ]);
    rows = MARKERS.map((marker) => newRow(marker, switches.get(marker) ?? false));
    root = build(current?.name ?? '', theme === 'dark' ? 'dark' : 'light', loadError);
    document.body.append(root);
    update();
    logseq.showMainUI({ autoFocus: true });
    (rows[0]?.box ?? root).focus();
  }

  return { open, close };
}
