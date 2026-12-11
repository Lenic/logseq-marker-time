// The plugin runs in an iframe; features that change how Logseq draws work on its main window.
export function hostWindow(): Window {
  const host = window.top;
  if (!host) throw new Error('the Logseq window is not reachable');
  return host;
}
