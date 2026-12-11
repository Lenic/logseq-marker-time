// Keeps a page reference's hover preview open while the mouse rests on the link (see MEMORY.md,
// section 8). Logseq 2.0.4 bug: when the preview opens above the link, its first frame is drawn
// under the cursor, so the link gets a mouseleave and starts a 300 ms hide timer. Only another
// mousemove on the link (or entering the preview) cancels it; a still mouse sends none, so the
// preview closes on its own.
// Fix: when a preview appears and the cursor is still on its link, send the link one mousemove, so
// Logseq's own handler cancels the timer. Remove once Logseq fixes the bug.
import { hostWindow } from '../logseq/host';

const LOG = '[marker-time]';
const POPUP_SELECTOR = '.ls-preview-popup';
const LINK_SELECTOR = '.preview-ref-link';
// After the preview appears: once its first frame is drawn, and once it has been positioned
const NUDGE_DELAYS = [60, 200];
const TEARDOWN_KEY = '__markerTimePreviewFixTeardown';

type HostWindow = Window & typeof globalThis & { [TEARDOWN_KEY]?: () => void };

export function startPreviewFix(): () => void {
  const host = hostWindow() as HostWindow;
  const doc = host.document;
  host[TEARDOWN_KEY]?.();

  let x = -1;
  let y = -1;
  let seen = new WeakSet<Element>(); // previews already handled
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const onPointerMove = (e: PointerEvent): void => {
    x = e.clientX;
    y = e.clientY;
  };

  // Only when the cursor really is on a preview link: nothing else is touched
  function nudge(): void {
    if (x < 0) return;
    const link = doc.elementFromPoint(x, y)?.closest(LINK_SELECTOR);
    if (!link) return;
    link.dispatchEvent(
      new host.MouseEvent('mousemove', { bubbles: true, cancelable: true, view: host, clientX: x, clientY: y }),
    );
  }

  function check(): void {
    for (const popup of doc.querySelectorAll(POPUP_SELECTOR)) {
      if (seen.has(popup)) continue;
      seen.add(popup);
      for (const delay of NUDGE_DELAYS) {
        const timer = setTimeout(() => {
          timers.delete(timer);
          nudge();
        }, delay);
        timers.add(timer);
      }
    }
  }

  host.addEventListener('pointermove', onPointerMove, true);
  // Previews are portals appended to <body>: its direct children are enough
  const observer = new host.MutationObserver(check);
  observer.observe(doc.body, { childList: true });

  function stop(): void {
    host.removeEventListener('pointermove', onPointerMove, true);
    observer.disconnect();
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    seen = new WeakSet();
    if (host[TEARDOWN_KEY] === stop) host[TEARDOWN_KEY] = undefined;
  }
  host[TEARDOWN_KEY] = stop;

  console.info(LOG, 'preview fix started');
  return stop;
}
