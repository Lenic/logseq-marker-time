// Readonly lock.
// A block is read-only when the nearest node on its chain (itself → parent blocks → its page)
// that has a `readonly` property says true. `readonly: false` unlocks that node and everything
// below it. Nobody on the chain sets it → editable.
// Read-only blocks don't enter edit mode on click, so text can be drag-selected and copied.
// Option+Enter edits the selected (or else the hovered) read-only block.
// This is a guard against accidental edits, not write protection.
import { editShortcut, messages } from '../i18n'
import { getHost } from '../lib/host'

const LOG = '[readonly]'
// Plugin API returns user properties as ":user.property/<name>-<suffix>"
const KEY_RE = /^:?user\.property\/readonly(?:-[\w-]+)?$/i
// On .block-content elements: "true" locked block | "page" title of a locked page
// (badge only, stays editable) | "false"
const ATTR = 'data-mt-readonly'
const FOR_ATTR = 'data-mt-for'           // "<uuid>@<gen>": which block / cache generation ATTR is for
const CONTENT_SEL = '.block-content[blockid]'
// Clicks here keep their normal behaviour (property panel, links, buttons, inputs)
const PASS_SEL = '.ls-properties-area, a, button, input, select, textarea, [role="button"], [contenteditable="true"]'
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const BADGE = 20   // px: size of the 🔒 hit area in the top-right corner (matches STYLE)

type Key = string | number   // block uuid or db id
type Node = Record<string, unknown>
interface State { readonly: boolean, page: boolean }

let host: Window
let doc: Document
let cache = new Map<Key, Promise<State>>()
let gen = 0              // bumped on every invalidation; marks from older gens are stale
let hoverUuid: string | null = null
let allowUuid: string | null = null     // block opened with Option+Enter: the edit guard lets it through
let lastHint = 0
let scanTimer: ReturnType<typeof setTimeout> | null = null
let invalidateTimer: ReturnType<typeof setTimeout> | undefined
let allowTimer: ReturnType<typeof setInterval> | undefined
let observer: MutationObserver | null = null

// ---------- resolving the readonly state ----------

function toBool (v: unknown): boolean | null {
  if (v === true || v === false) return v
  if (typeof v === 'string') {
    const s = v.trim().toLowerCase()
    if (s === 'true') return true
    if (s === 'false') return false
    return null
  }
  if (v && typeof v === 'object') {
    for (const f of ['value', 'title', 'content']) {
      if (f in v) {
        const r = toBool((v as Node)[f])
        if (r !== null) return r
      }
    }
  }
  return null
}

// true / false when this node sets readonly itself, null when it doesn't
function ownSetting (b: Node): boolean | null {
  for (const k of Object.keys(b)) {
    if (!KEY_RE.test(k)) continue
    const v = toBool(b[k])
    if (v !== null) return v
  }
  return null
}

async function fetchNode (key: Key): Promise<Node | null> {
  // includePage isn't in the typings, but the API honours it
  const b = await logseq.Editor.getBlock(key, { includePage: true } as never).catch(() => null)
  if (b) return b as unknown as Node
  return (await logseq.Editor.getPage(key).catch(() => null)) as unknown as Node | null
}

function idOf (ref: unknown): Key | null {
  const id = ref && typeof ref === 'object' ? (ref as Node).id : null
  return typeof id === 'number' || typeof id === 'string' ? id : null
}

function stateOf (key: Key, depth = 0): Promise<State> {
  const c = cache            // results land in the cache that was current when asked
  const hit = c.get(key)
  if (hit) return hit
  const p = (async (): Promise<State> => {
    const b = depth > 200 ? null : await fetchNode(key)
    if (!b) return { readonly: false, page: false }
    const page = b.name != null    // pages carry block/name, blocks don't
    let readonly = ownSetting(b)
    if (readonly === null) {
      // Stop at the page: namespace parents of pages are not part of the chain
      const parentId = page ? null : (idOf(b.parent) ?? idOf(b.page))
      readonly = parentId ? (await stateOf(parentId, depth + 1)).readonly : false
    }
    const st: State = { readonly, page }
    if (typeof b.id === 'number') c.set(b.id, Promise.resolve(st))
    if (b.uuid) c.set(String(b.uuid), Promise.resolve(st))
    return st
  })().catch(e => {
    console.error(LOG, 'resolve failed', key, e)
    return { readonly: false, page: false }
  })
  c.set(key, p)
  return p
}

// Page titles stay editable even when the page is read-only
async function isLocked (uuid: string): Promise<boolean> {
  const st = await stateOf(uuid)
  return st.readonly && !st.page
}

// ---------- marking the DOM ----------

function stamp (el: Element): string {
  return `${el.getAttribute('blockid')}@${gen}`
}

function isStale (el: Element): boolean {
  return el.getAttribute(FOR_ATTR) !== stamp(el)
}

async function mark (el: Element): Promise<void> {
  const uuid = el.getAttribute('blockid')
  if (!uuid) return
  const s = stamp(el)
  el.setAttribute(FOR_ATTR, s)
  const st = await stateOf(uuid)
  const v = !st.readonly ? 'false' : st.page ? 'page' : 'true'
  if (el.getAttribute(FOR_ATTR) !== s) return   // element reused or re-marked meanwhile
  if (el.getAttribute(ATTR) !== v) el.setAttribute(ATTR, v)
}

function inViewport (el: Element): boolean {
  const r = el.getBoundingClientRect()
  return r.bottom > 0 && r.top < host.innerHeight && r.width > 0
}

// Only blocks on screen; the rest get marked when scrolled into view or hovered
function scan (): void {
  for (const el of doc.querySelectorAll(CONTENT_SEL)) {
    if (isStale(el) && inViewport(el)) mark(el)
  }
}

function scheduleScan (): void {
  if (scanTimer) return
  scanTimer = setTimeout(() => {
    scanTimer = null
    scan()
  }, 150)
}

function invalidate (): void {
  cache = new Map()
  gen++
  scheduleScan()
}

// DB changes come in bursts (e.g. while typing): recompute once they settle
function scheduleInvalidate (delay = 250): void {
  clearTimeout(invalidateTimer)
  invalidateTimer = setTimeout(invalidate, delay)
}

function closestContent (target: EventTarget | null): Element | null {
  const t = target as Element | null
  return t && typeof t.closest === 'function' ? t.closest(CONTENT_SEL) : null
}

function lockedContent (target: EventTarget | null): Element | null {
  const el = closestContent(target)
  return el && el.getAttribute(ATTR) === 'true' ? el : null
}

// ---------- event handlers (registered on the main window) ----------

// Logseq enters edit mode on pointerdown (and preventDefaults it, which kills text
// selection). Swallowing it in the capture phase keeps native selection working.
function onPointerDown (e: PointerEvent): void {
  if (e.button !== 0 || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return
  const el = lockedContent(e.target)
  if (!el) return
  // Click on the 🔒 badge (a ::after pseudo-element: the event target is the block content
  // itself, so hit-test the badge's corner) → edit this block
  if (e.target === el && onLockBadge(el, e)) {
    e.preventDefault()
    e.stopPropagation()
    editLocked(el.getAttribute('blockid'))
    return
  }
  if ((e.target as Element).closest(PASS_SEL)) return
  e.stopPropagation()
  // While blocks are selected (highlighted) Logseq wipes any text selection;
  // drop the block selection first (synchronously, via the host API) so dragging selects text
  if (doc.querySelector('.ls-block.selected')) {
    try {
      (host as unknown as { logseq: { api: { clear_selected_blocks: () => void } } })
        .logseq.api.clear_selected_blocks()
    } catch (err) { console.warn(LOG, err) }
  }
}

function onPointerOver (e: PointerEvent): void {
  const el = closestContent(e.target)
  hoverUuid = el ? el.getAttribute('blockid') : null
  if (el && isStale(el)) mark(el)
}

function onScroll (): void {
  scheduleScan()
}

function onLockBadge (el: Element, e: PointerEvent): boolean {
  const r = el.getBoundingClientRect()
  return e.clientX >= r.right - BADGE - 2 && e.clientX <= r.right &&
    e.clientY >= r.top && e.clientY <= r.top + BADGE + 2
}

function editLocked (uuid: string | null): void {
  if (!uuid) return
  grantPass(uuid)
  logseq.Editor.editBlock(uuid).catch(err => console.error(LOG, 'editBlock failed', err))
}

function hint (): void {
  const now = Date.now()
  if (now - lastHint < 3000) return
  lastHint = now
  messages().then(m => logseq.UI.showMsg(m.readonlyHint(editShortcut()), 'warning', { timeout: 2000 }))
}

// Backstop for every other way into the editor (Enter on a selection, arrow keys, ...)
async function onFocusIn (e: FocusEvent): Promise<void> {
  const t = e.target as HTMLElement | null
  if (!t || t.tagName !== 'TEXTAREA' || !String(t.id || '').startsWith('edit-block-')) return
  const m = t.id.match(UUID_RE)
  if (!m) return
  const uuid = m[0]
  if (allowUuid === uuid) return
  allowUuid = null
  if (!(await isLocked(uuid))) return
  const editing = await logseq.Editor.checkEditing()
  if (!editing || String(editing) !== uuid || (allowUuid as string | null) === uuid) return
  await logseq.Editor.exitEditingMode(true)
  hint()
}

// The Option+Enter pass is for one editing session: drop it once that block stops editing.
// Polled, because Logseq removes the editor textarea on exit and Chrome fires no blur then.
function grantPass (uuid: string): void {
  allowUuid = uuid
  clearInterval(allowTimer)
  let seenEditing = false
  let ticks = 0
  allowTimer = setInterval(async () => {
    ticks++
    const editing = String(await logseq.Editor.checkEditing().catch(() => null))
    if (editing === uuid) seenEditing = true
    // give editBlock ~3s to actually open the editor before giving up
    if (allowUuid !== uuid || (editing !== uuid && (seenEditing || ticks > 6))) {
      if (allowUuid === uuid) allowUuid = null
      clearInterval(allowTimer)
    }
  }, 500)
}

function onKeyDown (e: KeyboardEvent): void {
  if (e.key !== 'Enter' || !e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return
  const active = doc.activeElement as HTMLElement | null
  if (active && (active.tagName === 'TEXTAREA' || active.tagName === 'INPUT' || active.isContentEditable)) return
  const selected = doc.querySelector('.ls-block.selected[blockid]')
  const uuid = (selected && selected.getAttribute('blockid')) || hoverUuid
  if (!uuid) return
  const el = doc.querySelector(`.block-content[blockid="${uuid}"]`)
  if (!el || el.getAttribute(ATTR) !== 'true') return
  e.preventDefault()
  e.stopPropagation()
  editLocked(uuid)
}

const STYLE = `
  .block-content[${ATTR}="true"] { position: relative; cursor: text; }
  .block-content[${ATTR}="true"]::after {
    content: "🔒";
    position: absolute; top: 2px; right: 2px;
    width: ${BADGE}px; height: ${BADGE}px;
    display: flex; align-items: center; justify-content: center;
    font-size: 10px; line-height: 1;
    border-radius: 4px;
    opacity: .3; cursor: pointer;
  }
  .block-content[${ATTR}="true"]:hover::after {
    opacity: .8;
    background: var(--ls-tertiary-background-color, rgba(127, 127, 127, .15));
  }
  /* Locked page: badge on the title as a hint only (no click, title stays editable) */
  .block-content[${ATTR}="page"] { position: relative; }
  .block-content[${ATTR}="page"]::after {
    content: "🔒";
    position: absolute; top: 50%; right: 2px; transform: translateY(-50%);
    font-size: 14px; line-height: 1;
    opacity: .4; pointer-events: none;
  }
  /* Logseq sets user-select: none on selected (highlighted) blocks; keep text copyable */
  .block-content[${ATTR}="true"],
  .block-content[${ATTR}="true"] * { user-select: text !important; }
`

// Async focus handler wrapped so addEventListener gets a void listener
const focusListener = (e: FocusEvent): void => { onFocusIn(e) }

function teardown (): void {
  if (!host) return
  host.removeEventListener('pointerdown', onPointerDown, true)
  host.removeEventListener('pointerover', onPointerOver, true)
  host.removeEventListener('keydown', onKeyDown, true)
  doc.removeEventListener('focusin', focusListener, true)
  clearInterval(allowTimer)
  doc.removeEventListener('scroll', onScroll, true)
  if (observer) observer.disconnect()
  for (const el of doc.querySelectorAll(`[${ATTR}]`)) {
    el.removeAttribute(ATTR)
    el.removeAttribute(FOR_ATTR)
  }
}

export function init (): void {
  host = getHost()
  doc = host.document     // throws if the main window isn't reachable
  teardown()              // drop listeners from a previous load of this plugin
  logseq.provideStyle({ key: 'mt-readonly', style: STYLE })
  host.addEventListener('pointerdown', onPointerDown, true)
  host.addEventListener('pointerover', onPointerOver, true)
  host.addEventListener('keydown', onKeyDown, true)
  doc.addEventListener('focusin', focusListener, true)
  doc.addEventListener('scroll', onScroll, true)   // capture: the main container scrolls, not window

  const HostObserver = (host as unknown as { MutationObserver: typeof MutationObserver }).MutationObserver
  observer = new HostObserver(muts => {
    let added = false
    let props = false
    for (const m of muts) {
      if (m.type === 'childList' && m.addedNodes.length) added = true
      const t = m.target
      const el = t && (t.nodeType === 1 ? t as Element : t.parentElement)
      if (el && el.closest && el.closest('.ls-properties-area')) props = true
    }
    // A property row / checkbox changed on screen: recompute even if no DB event reached us
    if (props) scheduleInvalidate(300)
    else if (added) scheduleScan()
  })
  observer.observe(doc.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-state', 'aria-checked', 'checked']
  })

  // Any change (a readonly value, a block moved under another parent, ...) may flip
  // the state of on-screen blocks: drop the cache and recompute what's visible.
  logseq.DB.onChanged(() => scheduleInvalidate())
  logseq.App.onCurrentGraphChanged(() => invalidate())
  logseq.beforeunload(async () => teardown())

  scan()
  console.log(LOG, 'ready')
}

export const debug = () => ({ allowUuid, gen, hoverUuid, cacheSize: cache.size })
