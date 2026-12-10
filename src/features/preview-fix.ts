// Preview fix: keep the page-ref hover preview open while the mouse rests on the link.
// Logseq bug, present in 2.0.2–2.0.4 (popup-preview-impl): when the preview opens, its container is first rendered
// under the cursor for a moment, so the link gets a mouseleave, which starts a 300 ms hide timer.
// Only another mousemove on the link (or entering the popup) cancels that timer; a still mouse
// sends none, so the preview closes ~300 ms after it appears.
// Fix: when a preview popup appears and the cursor is still on its link, send that link one
// synthetic mousemove, so Logseq's own handler clears the timer. Remove once Logseq fixes it.
import { getHost } from '../lib/host'

const LOG = '[preview-fix]'
const POPUP_SEL = '.ls-preview-popup'
const LINK_SEL = '.preview-ref-link'
const DELAYS = [60, 200]   // ms after the popup appears: after Radix has positioned it

type HostWindow = Window & {
  MutationObserver: typeof MutationObserver
  MouseEvent: typeof MouseEvent
  __mtPreviewFixTeardown?: () => void
}

let host: HostWindow | null = null
let doc: Document
let observer: MutationObserver | null = null
let seen = new WeakSet<Element>()   // popups already handled
let px = -1
let py = -1

function onPointerMove (e: PointerEvent): void {
  px = e.clientX
  py = e.clientY
}

// Only if the cursor is really on a preview link: never touch anything else
function nudge (): void {
  if (px < 0 || !host) return
  const el = doc.elementFromPoint(px, py)
  const link = el && el.closest && el.closest(LINK_SEL)
  if (!link) return
  link.dispatchEvent(new host.MouseEvent('mousemove', {
    bubbles: true, cancelable: true, view: host, clientX: px, clientY: py
  }))
}

function check (): void {
  for (const popup of doc.querySelectorAll(POPUP_SEL)) {
    if (seen.has(popup)) continue
    seen.add(popup)
    for (const d of DELAYS) setTimeout(nudge, d)
  }
}

function teardown (): void {
  if (!host) return
  host.removeEventListener('pointermove', onPointerMove, true)
  if (observer) observer.disconnect()
  observer = null
  seen = new WeakSet()
}

export function init (): void {
  const h = getHost() as HostWindow
  host = h
  doc = h.document   // throws if the main window isn't reachable
  // A previous load of this plugin (reload without a clean unload) left its hooks on the host
  if (typeof h.__mtPreviewFixTeardown === 'function') {
    try { h.__mtPreviewFixTeardown() } catch (e) { console.warn(LOG, e) }
  }
  h.addEventListener('pointermove', onPointerMove, true)
  // Popups are portals appended to <body>: watching its direct children is enough
  observer = new h.MutationObserver(check)
  observer.observe(doc.body, { childList: true })
  h.__mtPreviewFixTeardown = teardown
  logseq.beforeunload(async () => {
    teardown()
    if (h.__mtPreviewFixTeardown === teardown) delete h.__mtPreviewFixTeardown
  })
  console.log(LOG, 'ready')
}
