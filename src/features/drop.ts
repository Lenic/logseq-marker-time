// Drop strikethrough.
// A block tagged #drop, and every block rendered inside it (children at any depth, embeds),
// shows its text struck through and its media in grayscale. Purely a rendering effect, decided
// by where a block is drawn on screen (DOM nesting), not by its parent in the data:
//  - a child of a #drop block shown elsewhere (embed, reference, zoomed in) → normal
//  - any block, or ((block ref)), drawn inside a #drop block → struck through
// Editing is untouched: the editor replaces the rendered content, so the style no longer applies.
// Property areas are left alone.
import { messages } from '../i18n'
import { errorText, getHost } from '../lib/host'

const LOG = '[drop]'
const TAG = 'drop'
const ATTR = 'data-mt-drop'
const BLOCK_SEL = '.ls-block[blockid]'
const NOT_PROPS = ':not(.ls-properties-area *, .block-properties *)'
// The block's own text: title line and multi-line body (not its properties)
const TEXT = `.ls-block[${ATTR}] :is(.block-content-inner, .block-body)${NOT_PROPS}`
const MEDIA = `.ls-block[${ATTR}] .block-content :is(img, video, iframe, canvas, object, embed)${NOT_PROPS}`
const STYLE = `
  ${TEXT} { text-decoration: line-through; }
  ${MEDIA} { filter: grayscale(1); }
`

type HostWindow = Window & {
  MutationObserver: typeof MutationObserver
  __mtDropTeardown?: () => void
}

let host: HostWindow | null = null
let doc: Document
let observer: MutationObserver | null = null
let dropped = new Set<string>()   // uuids of blocks tagged #drop
let applyQueued = false
let refreshTimer: ReturnType<typeof setTimeout> | undefined
let warned = false

// Every tag page named "drop" (normally one)
async function tagIds (): Promise<number[]> {
  const ids = new Set<number>()
  const list = (await logseq.Editor.getTagsByName(TAG).catch(() => null)) || []
  for (const t of list) if (t && Number.isInteger(t.id)) ids.add(t.id)
  if (!ids.size) {
    const p = await logseq.Editor.getPage(TAG).catch(() => null)
    if (p && Number.isInteger(p.id)) ids.add(p.id)
  }
  return [...ids]
}

// One query for all blocks carrying the tag, instead of a lookup per rendered block
async function refresh (): Promise<void> {
  try {
    const next = new Set<string>()
    for (const id of await tagIds()) {
      const rows = (await logseq.DB.datascriptQuery<unknown[]>(
        `[:find ?u :where [?b :block/tags ${id}] [?b :block/uuid ?u]]`)) || []
      for (const r of rows) {
        const u = Array.isArray(r) ? r[0] : r
        if (u) next.add(String(u))
      }
    }
    dropped = next
    apply()
  } catch (e) {
    console.error(LOG, 'refresh failed', e)
    scheduleRefresh(3000)   // e.g. the DB worker is not ready right after startup
    if (!warned) {
      warned = true
      await logseq.UI.showMsg((await messages()).dropFailed(errorText(e)), 'error', { timeout: 8000 })
    }
  }
}

function scheduleRefresh (delay = 300): void {
  clearTimeout(refreshTimer)
  refreshTimer = setTimeout(refresh, delay)
}

function apply (): void {
  for (const el of doc.querySelectorAll(BLOCK_SEL)) {
    const on = dropped.has(el.getAttribute('blockid') ?? '')
    if (on !== el.hasAttribute(ATTR)) {
      if (on) el.setAttribute(ATTR, '')
      else el.removeAttribute(ATTR)
    }
  }
}

// Newly rendered blocks: mark them before the next paint
function scheduleApply (): void {
  if (applyQueued || !host) return
  applyQueued = true
  host.requestAnimationFrame(() => {
    applyQueued = false
    apply()
  })
}

function teardown (): void {
  if (!host) return
  if (observer) observer.disconnect()
  observer = null
  clearTimeout(refreshTimer)
  for (const el of doc.querySelectorAll(`[${ATTR}]`)) el.removeAttribute(ATTR)
}

export async function init (): Promise<void> {
  const h = getHost() as HostWindow
  host = h
  doc = h.document   // throws if the main window isn't reachable
  if (typeof h.__mtDropTeardown === 'function') {
    try { h.__mtDropTeardown() } catch (e) { console.warn(LOG, e) }
  }
  logseq.provideStyle({ key: 'mt-drop', style: STYLE })
  observer = new h.MutationObserver(muts => {
    if (muts.some(m => m.addedNodes.length)) scheduleApply()
  })
  observer.observe(doc.body, { childList: true, subtree: true })
  h.__mtDropTeardown = teardown

  // A tag added or removed anywhere may change the set
  logseq.DB.onChanged(() => scheduleRefresh())
  logseq.App.onCurrentGraphChanged(() => scheduleRefresh(0))
  logseq.beforeunload(async () => {
    teardown()
    if (h.__mtDropTeardown === teardown) delete h.__mtDropTeardown
  })

  await refresh()
  console.log(LOG, 'ready', dropped.size, 'blocks tagged #' + TAG)
}

export const debug = () => ({ dropped: [...dropped] })
