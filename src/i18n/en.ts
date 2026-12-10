// English messages. This is the reference locale: its shape is the Messages type,
// so the other locales must provide exactly the same keys and parameters.

// A marker that could not be converted: the tag and/or property it needs is missing
export interface Missing {
  tag?: string    // e.g. "done" (shown as #done)
  prop?: string   // e.g. "done-time"
}

export const en = {
  started: 'Marker Time started',
  features: {
    readonly: 'Read-only lock',
    drop: 'Strikethrough',
    convert: 'Marker conversion'
  },
  startFailed: (feature: string, error: string) => `${feature} failed to start: ${error}`,

  linked: (names: string[]) => `Linked: ${names.map(n => `@${n}`).join(', ')}`,
  converted: (items: Array<[string, string]>) =>
    `Converted: ${items.map(([m, t]) => `#${m} ${t}`).join(', ')}`,
  notConverted: (missing: Missing[]) =>
    `Not converted: missing ${missing.map(({ tag, prop }) =>
      [tag && `tag #${tag}`, prop && `property ${prop}`].filter(Boolean).join(' and ')).join(', ')
    } (see the [marker-time] logs in the DevTools Console)`,
  convertFailed: (error: string) => `Conversion failed: ${error}`,
  graphSwitched: (name: string) => `Marker Time: switched to graph ${name}`,

  readonlyHint: (key: string) => `Read-only block: press ${key} to edit`,
  dropFailed: (error: string) => `Strikethrough error: ${error}`
}

export type Messages = typeof en
