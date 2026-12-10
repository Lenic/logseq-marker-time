// The plugin runs in an iframe; DOM features work on the main Logseq window.
export function getHost (): Window {
  const host = window.top
  if (!host) throw new Error('main Logseq window is not reachable')
  return host
}

export function errorText (e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}
