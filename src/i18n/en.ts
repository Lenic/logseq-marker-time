// English messages: the reference locale. Its shape is the Messages type, so the other
// locales must provide exactly the same keys and parameters.
export const en = {
  started: 'Marker Time started',
  startFailed: (error: string) => `Marker Time failed to start: ${error}`,

  settings: {
    command: 'Marker Time: Settings',
    title: 'Marker Time · Settings',
    all: 'All markers',
    close: 'Close',
    busy: 'Working…',
    show: 'Show',
    lock: 'Read-only lock',
    loadFailed: (error: string) => `Could not read the settings: ${error}`,
  },

  // Why a marker cannot be switched on. `name` is shown as written: "#done", "done-time", "date"
  blocker: {
    page: (name: string) => `A page named “${name}” already exists. Rename it, then switch this on again.`,
    tag: (name: string) =>
      `A tag #${name} that this plugin did not create already exists. Delete it, then switch this on again.`,
    property: (name: string) =>
      `A property ${name} that this plugin did not create already exists. Delete it, then switch this on again.`,
    other: (name: string) =>
      `Something named “${name}” already exists. Rename or delete it, then switch this on again.`,
    inTrash: (name: string) => `The recycle bin holds “${name}”. Delete it for good, then switch this on again.`,
    ownDeleted: (name: string) =>
      `This plugin’s ${name} is in the recycle bin. Restore it or delete it for good, then switch this on again.`,
    ownWrongKind: (name: string) =>
      `This plugin’s ${name} was turned into something else. Delete it, then switch this on again.`,
  },
  unfixable: (changes: string[]) => `Could not fix: ${changes.join('; ')}. Fix it by hand, then switch this on again.`,
  failed: (error: string) => `Error: ${error}`,

  // What switching on did, or could not do
  change: {
    createProperty: (name: string) => `create property ${name}`,
    createTag: (name: string) => `create tag #${name}`,
    rename: (from: string, to: string) => `rename ${from} back to ${to}`,
    type: (name: string, type: string) => `set the type of ${name} back to ${type}`,
    cardinality: (name: string) => `make ${name} single-valued again`,
    hidden: (name: string) => `hide ${name} by default again`,
    tagProperties: (tag: string, property: string) => `make ${property} the only tag property of #${tag}`,
  },
  typeNames: {
    datetime: 'date & time',
    checkbox: 'checkbox',
  } as Record<string, string>,
  created: (marker: string) => `#${marker}: created its tag and properties`,
  fixed: (marker: string, changes: string[]) => `#${marker}: fixed automatically: ${changes.join('; ')}`,
  missing: (names: string[]) =>
    `Missing: ${names.join(', ')}. Switching the marker on again in the settings creates it.`,

  // Converting a block. Items: "#done 2026-12-11 11:49" or the marker as written
  // Items: "@Dave", or newPerson / newPage for a page the link created
  linked: (items: string[]) => `Linked: ${items.join(', ')}`,
  newPerson: (name: string) => `@${name} (new page, tagged #Person)`,
  newPage: (name: string) => `@${name} (new page, not tagged: the graph has no single tag named Person)`,
  converted: (items: string[]) => `Converted: ${items.join(', ')}`,
  duplicate: (items: string[]) => `Not converted, the block already has the tag: ${items.join(', ')}`,
  badTime: (items: string[]) => `Not converted, not a valid time: ${items.join(', ')}`,
  switchedOff: (marker: string, reason: string) => `Conversion of #${marker} has been switched off. ${reason}`,
  convertFailed: (error: string) => `Conversion failed: ${error}`,
  // The @mention list's footer
  completeHint: '↑↓ or ⌃N ⌃P select · Enter / Tab insert · Esc close',
  dropFailed: (error: string) => `The #drop strikethrough failed: ${error}`,

  // The read-only lock
  lock: {
    created: 'Read-only lock: created its property',
    fixed: (changes: string[]) => `Read-only lock: fixed automatically: ${changes.join('; ')}`,
    switchedOff: (reason: string) => `The read-only lock has been switched off. ${reason}`,
    hint: 'This block is read-only. Click its lock icon to edit it.',
    noOwn:
      'The lock comes from a parent block or the page: this block has no readonly property of its own. Add one first (right-click its bullet).',
    menuAdd: 'Add read-only property',
    menuRemove: 'Remove read-only property',
    added: 'Read-only property added: locked',
    removed: 'Read-only property removed',
    already: 'It already has a readonly property.',
    none: 'It has no readonly property.',
    off: 'The read-only lock is switched off. Switch it on in the Marker Time settings first.',
    failed: (error: string) => `Read-only lock: ${error}`,
  },
};

export type Messages = typeof en;
