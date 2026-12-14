// The @mention autocomplete in Logseq's editor (see MEMORY.md, section 7): typing "@" in a block
// lists the people (pages tagged #Person) under the "@"; choosing one inserts "@Name " in place of
// what was typed. The list lives in Logseq's window, outside the page Logseq draws.
import type { Graph } from '../logseq/graph';
import type { Candidate, Person, Trigger } from '../model/mention-complete';

import { hostWindow } from '../logseq/host';
import { EDITOR_ID } from '../model/lock';
import { findTrigger, insertion, listKey, rankPeople, shortDate } from '../model/mention-complete';

import { readPeople } from './person';

const LOG = '[marker-time]';
const TEARDOWN_KEY = '__markerTimeMentionTeardown';
const POPUP_CLASS = 'mt-mention-popup';
// Gap between the line of the "@" and the list, and from the window's edges
const GAP = 4;
const MARGIN = 8;

type HostWindow = Window & typeof globalThis & { [TEARDOWN_KEY]?: () => void };

export interface MentionCompleteDeps {
  graph: Graph;
  // The footer under the list, in the current language
  hint: () => Promise<string>;
}

interface Open {
  editor: HTMLTextAreaElement;
  trigger: Trigger;
  candidates: Candidate[];
  selected: number;
}

const STYLE = `
.${POPUP_CLASS} {
  position: fixed;
  z-index: 9999;
  width: 240px;
  padding: 4px;
  border: 1px solid var(--ls-border-color, #e5e7eb);
  border-radius: 8px;
  background: var(--ls-primary-background-color, #fff);
  color: var(--ls-primary-text-color, #1f2328);
  box-shadow: 0 8px 24px rgb(0 0 0 / 15%);
  font-size: 14px;
  user-select: none;
}
.${POPUP_CLASS} .mt-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 8px;
  border-radius: 6px;
  cursor: pointer;
}
.${POPUP_CLASS} .mt-item[aria-selected="true"] {
  background: var(--ls-quaternary-background-color, #eef2ff);
}
.${POPUP_CLASS} .mt-avatar {
  flex: none;
  width: 20px;
  height: 20px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--ls-tertiary-background-color, #e0e7ff);
  font-size: 11px;
  font-weight: 600;
}
.${POPUP_CLASS} .mt-name {
  flex: 1;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.${POPUP_CLASS} .mt-name b {
  color: var(--ls-link-text-color, #1d4ed8);
}
.${POPUP_CLASS} .mt-when {
  color: var(--ls-secondary-text-color, #6b7280);
  font-size: 12px;
}
.${POPUP_CLASS} .mt-divider {
  height: 1px;
  margin: 4px 6px;
  background: var(--ls-border-color, #e5e7eb);
}
.${POPUP_CLASS} .mt-hint {
  margin-top: 4px;
  padding: 6px 8px 3px;
  border-top: 1px solid var(--ls-border-color, #e5e7eb);
  color: var(--ls-secondary-text-color, #6b7280);
  font-size: 11.5px;
}
`;

// The editor the event happened in, if it is a block's
function editorOf(target: EventTarget | null): HTMLTextAreaElement | null {
  const el = target as HTMLTextAreaElement | null;
  return el?.tagName === 'TEXTAREA' && EDITOR_ID.test(el.id) ? el : null;
}

export function startMentionComplete({ graph, hint }: MentionCompleteDeps): () => void {
  const host = hostWindow() as HostWindow;
  const doc = host.document;
  host[TEARDOWN_KEY]?.();

  let open: Open | null = null;
  let popup: HTMLElement | null = null;
  let hintText = '';
  // People are read when an "@" starts a list, and kept while it stays open
  let people: Person[] | null = null;
  let loading: Promise<void> | null = null;
  // Escape closes the list for this "@" until another one is typed
  let dismissed: { editor: HTMLTextAreaElement; start: number } | null = null;
  let composing = false;

  // Hides the list; the people stay read while the same "@" is being typed
  function close(): void {
    open = null;
    popup?.remove();
    popup = null;
  }

  function load(): Promise<void> {
    loading ??= Promise.all([readPeople(graph), hint()])
      .then(([list, text]) => {
        people = list;
        hintText = text;
      })
      .catch((error: unknown) => {
        console.error(LOG, 'reading the people failed', error);
        people = [];
      })
      .finally(() => {
        loading = null;
      });
    return loading;
  }

  // Where the character at `index` is drawn: a copy of the editor, laid out the same way
  function caretBox(editor: HTMLTextAreaElement, index: number): { left: number; top: number; bottom: number } {
    const style = host.getComputedStyle(editor);
    const mirror = doc.createElement('div');
    for (const prop of [
      'boxSizing',
      'width',
      'paddingTop',
      'paddingRight',
      'paddingBottom',
      'paddingLeft',
      'borderTopWidth',
      'borderRightWidth',
      'borderBottomWidth',
      'borderLeftWidth',
      'fontFamily',
      'fontSize',
      'fontWeight',
      'fontStyle',
      'letterSpacing',
      'lineHeight',
      'textTransform',
      'wordSpacing',
      'tabSize',
    ] as const) {
      mirror.style[prop] = style[prop];
    }
    Object.assign(mirror.style, {
      position: 'absolute',
      visibility: 'hidden',
      top: '0',
      left: '-9999px',
      whiteSpace: 'pre-wrap',
      overflowWrap: 'break-word',
    });
    mirror.textContent = editor.value.slice(0, index);
    const marker = doc.createElement('span');
    marker.textContent = editor.value.slice(index) || '.';
    mirror.append(marker);
    doc.body.append(mirror);
    const rect = editor.getBoundingClientRect();
    const left = rect.left + marker.offsetLeft - editor.scrollLeft;
    const top = rect.top + marker.offsetTop - editor.scrollTop;
    const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5;
    mirror.remove();
    return { left, top, bottom: top + lineHeight };
  }

  function choose(index: number): void {
    if (!open) return;
    const { editor, trigger } = open;
    const candidate = open.candidates[index];
    if (!candidate) return;
    const ins = insertion(editor.value, trigger, editor.selectionStart, candidate.name);
    close();
    editor.focus();
    editor.setSelectionRange(ins.from, ins.to);
    // As if typed: Logseq sees the change, and undo takes it back in one step. Nothing newer does
    // both for a textarea.
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    doc.execCommand('insertText', false, ins.text);
    editor.setSelectionRange(ins.caret, ins.caret);
  }

  function itemOf(c: Candidate, i: number): HTMLElement {
    const name = doc.createElement('span');
    name.className = 'mt-name';
    const hit = doc.createElement('b');
    hit.textContent = c.name.slice(c.matchStart, c.matchEnd);
    name.append(c.name.slice(0, c.matchStart), hit, c.name.slice(c.matchEnd));
    const avatar = doc.createElement('span');
    avatar.className = 'mt-avatar';
    avatar.textContent = Array.from(c.name)[0]?.toUpperCase() ?? '';
    const when = doc.createElement('span');
    when.className = 'mt-when';
    when.textContent = shortDate(c.lastMentioned);
    const item = doc.createElement('div');
    item.className = 'mt-item';
    item.setAttribute('role', 'option');
    item.append(avatar, name, when);
    // mousedown, not click: the editor must keep the focus
    item.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      choose(i);
    });
    item.addEventListener('mousemove', () => {
      if (open && open.selected !== i) {
        open.selected = i;
        render();
      }
    });
    return item;
  }

  function render(): void {
    if (!open) return;
    popup ??= doc.createElement('div');
    popup.className = POPUP_CLASS;
    popup.setAttribute('role', 'listbox');
    const children: HTMLElement[] = [];
    open.candidates.forEach((c, i) => {
      if (c.firstInner) {
        const divider = doc.createElement('div');
        divider.className = 'mt-divider';
        children.push(divider);
      }
      const item = itemOf(c, i);
      item.setAttribute('aria-selected', String(i === open?.selected));
      children.push(item);
    });
    const footer = doc.createElement('div');
    footer.className = 'mt-hint';
    footer.textContent = hintText;
    children.push(footer);
    popup.replaceChildren(...children);
    if (!popup.isConnected) {
      // Clicks in the list must not take the focus from the editor
      popup.addEventListener('mousedown', (e) => {
        e.preventDefault();
      });
      doc.body.append(popup);
    }
    // Under the "@", or above it when there is no room below
    const at = caretBox(open.editor, open.trigger.start);
    const { width, height } = popup.getBoundingClientRect();
    const below = at.bottom + GAP;
    const top = below + height > host.innerHeight - MARGIN ? Math.max(MARGIN, at.top - GAP - height) : below;
    const left = Math.min(Math.max(MARGIN, at.left), host.innerWidth - width - MARGIN);
    popup.style.top = `${String(top)}px`;
    popup.style.left = `${String(left)}px`;
  }

  // Reads the editor again: opens, updates or closes the list
  function update(editor: HTMLTextAreaElement): void {
    if (composing) return;
    const caret = editor.selectionStart;
    const trigger = editor.selectionEnd === caret ? findTrigger(editor.value, caret) : null;
    if (!trigger) {
      dismissed = null;
      people = null;
      close();
      return;
    }
    if (dismissed?.editor === editor && dismissed.start === trigger.start) return;
    dismissed = null;
    const show = (): void => {
      if (doc.activeElement !== editor) return;
      const candidates = rankPeople(people ?? [], trigger.query);
      if (!candidates.length) {
        close();
        return;
      }
      // The same "@" and the same name typed so far: keep the selection
      const prev = open;
      const same =
        prev?.editor === editor && prev.trigger.start === trigger.start && prev.trigger.query === trigger.query;
      const selected = same ? prev.selected : 0;
      open = { editor, trigger, candidates, selected: Math.min(selected, candidates.length - 1) };
      render();
    };
    if (people) show();
    else
      void load().then(() => {
        // Still at the same "@" once the people have been read?
        const now = findTrigger(editor.value, editor.selectionStart);
        if (now?.start === trigger.start) show();
      });
  }

  // ---- events on Logseq's window ----

  function onInput(e: Event): void {
    const editor = editorOf(e.target);
    if (editor && !(e as InputEvent).isComposing) update(editor);
  }

  function onCompositionStart(e: CompositionEvent): void {
    if (!editorOf(e.target)) return;
    composing = true;
    if (popup) popup.style.visibility = 'hidden';
  }

  function onCompositionEnd(e: CompositionEvent): void {
    const editor = editorOf(e.target);
    if (!editor) return;
    composing = false;
    if (popup) popup.style.visibility = '';
    update(editor);
  }

  // The list's keys, ahead of Logseq's. Never while an input method is composing: its Enter
  // commits the text.
  function onKeyDown(e: KeyboardEvent): void {
    if (!open || e.isComposing || e.key === 'Process' || e.target !== open.editor) return;
    const action = listKey(e);
    if (!action) return;
    const count = open.candidates.length;
    switch (action) {
      case 'down':
        open.selected = (open.selected + 1) % count;
        render();
        break;
      case 'up':
        open.selected = (open.selected - 1 + count) % count;
        render();
        break;
      case 'choose':
        choose(open.selected);
        break;
      case 'close':
        dismissed = { editor: open.editor, start: open.trigger.start };
        close();
        break;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  // The caret moved without typing (arrow keys, a click in the editor)
  function onCaretMove(e: Event): void {
    const editor = editorOf(e.target);
    if (editor && (open || e.type === 'click')) update(editor);
  }

  function onFocusOut(e: FocusEvent): void {
    if (open?.editor === e.target) close();
  }

  function onScroll(e: Event): void {
    if (open && !popup?.contains(e.target as Node)) close();
  }

  const listeners: [EventTarget, string, EventListener][] = [
    [doc, 'input', onInput],
    [doc, 'compositionstart', onCompositionStart as EventListener],
    [doc, 'compositionend', onCompositionEnd as EventListener],
    [host, 'keydown', onKeyDown as EventListener],
    [doc, 'keyup', onCaretMove],
    [doc, 'click', onCaretMove],
    [doc, 'focusout', onFocusOut as EventListener],
    [doc, 'scroll', onScroll],
  ];
  for (const [target, type, fn] of listeners) target.addEventListener(type, fn, true);
  logseq.provideStyle({ key: 'marker-time-mention', style: STYLE });

  function stop(): void {
    for (const [target, type, fn] of listeners) target.removeEventListener(type, fn, true);
    close();
    if (host[TEARDOWN_KEY] === stop) host[TEARDOWN_KEY] = undefined;
  }
  host[TEARDOWN_KEY] = stop;
  console.info(LOG, 'mention autocomplete started');
  return stop;
}
