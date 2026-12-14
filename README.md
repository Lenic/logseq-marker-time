# Marker Time

English | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

A plugin for Logseq's DB version. Its main job: turn time markers like `@done(2026-12-11 11:49)` into a tag plus a date-and-time property. It also:

- suggests people tagged `#Person` as you type `@`, and turns `@Name` into a link to that person's page;
- strikes through blocks tagged `#drop`;
- adds a read-only lock that guards blocks and pages against accidental edits;
- fixes page-reference previews that close on their own.

The design notes and development log are in [`MEMORY.md`](MEMORY.md) (in Chinese).

## Requirements

- Logseq **DB version** (database graphs). Built and tested on 2.0.4. File-based (Markdown) graphs are not supported.
- Messages are available in English, Simplified Chinese and Japanese.

## Features

### Settings

Open the settings from the clock icon in the toolbar, or run **Marker Time: Settings** from the command palette.

- Each of the six markers (`done`, `date`, `confirm`, `update`, `revert`, `drop`) has its own switch. **All markers** turns them all on or off, and shows a dash when only some are on.
- Switches are stored in the graph itself (a hidden `marker-enabled` property on each marker tag), so every graph has its own settings.
- When you **turn a marker on**, the plugin checks its tag (e.g. `#done`) and property (e.g. `done-time`):
  - Anything missing is created. `done-time` is a single-value date-and-time property, hidden by default, and the only tag property of `#done`.
  - Settings that have been changed are put back, and a message tells you what was fixed.
  - If the graph already has a page, tag or property of the same name that this plugin didn't create, the switch stays off and the row explains why in red. Click **Show** to jump to it, rename or delete it, then try again.
- **Turning a marker off** only flips the switch. Nothing is deleted.
- Below the markers is a separate **Read-only lock** switch. It works the same way for the `readonly` property, and its state is stored on that property. **All markers** leaves it alone.

### Marker conversion

Write `@done(2026-12-11 11:49)` in a block. It is converted **when you leave the block** (press Esc, click elsewhere or move to another block):

| You write | You get |
|---|---|
| `Fixed it @done(2026-12-11 11:49)` | The text becomes `Fixed it`, the block gets `#done`, and `done-time` is 2026-12-11 11:49 |
| `@date(2026-12-11)` | `#date`, with `date-time` set to 2026-12-11 00:00 |
| `@confirm(…)`, `@update(…)`, `@revert(…)`, `@drop(…)` | Same idea |

- Times can be written as `2026-12-11 11:49`, `2026-12-11` (midnight) or `2026-12-11T11:49:05`, and are read in your computer's time zone.
- Only markers that are switched on are converted. The others are left as they are, silently.
- If the block already has `#done`, another `@done(…)` is left in place and you get a warning. With two `@done(…)` in one block, the first one wins.
- Invalid times (say `2026-13-45`) are left in place with a warning.
- Markers inside inline code or code blocks are ignored.
- Before converting, the plugin checks the marker's tag and property. Changed settings are put back. If that fails, or something is missing or clashes with another name, nothing is converted and **the marker is switched off**, with a message saying why. Fix the problem and turn it back on in the settings.
- The tag and time are added first; the marker text is removed last, so an error halfway never loses your text.
- Other references in the block stay exactly as they were: the plugin writes back what was in the editor, minus the markers, just as Logseq does when it saves.

### @Name links

When you leave the block, `@Dave` becomes `[@Dave]([[Dave]])`, a link to the page with that name. Markers in the same block are handled in the same pass.

- If there is no such page yet, Logseq creates it and the plugin tags it `#Person`; the message says "new page, tagged #Person". Pages that already exist are never touched, tag or no tag.
  - `#Person` means the one tag in the graph named `Person`. If there is none, or more than one, the page is created untagged and the message tells you why.
- What counts as a name:
  - The first character after the `@` is an **uppercase letter** (accented ones like `É` included), or a **Chinese** or **Japanese** character (kanji, hiragana, katakana). Letters, digits, `_` and `-` may follow. So `@mini`, `@me` and `@002` are not names.
  - The `@` sits at the **start of a line**, after a **space**, or after **Chinese or Japanese punctuation** (`，。、「」（）“”…` and the like). ASCII punctuation doesn't count, so `问@Jay` and `(@Jay)` stay as they are.
- Anything that isn't a name is left as written. Also left alone: email addresses (`me@example.com`), `@` inside URLs, package names like `@types/node` (a name followed by `/`), inline code and code blocks, existing links and page references, and markers such as `@done(…)`.
- Always on; there is no switch for it.

### @ autocomplete

Type `@` in a block and a list of the people in your graph (pages tagged `#Person`) opens under it. Keep typing to narrow it down:

- Names that start with what you typed come first; names that merely contain it follow, below a thin line. Within each group, the people mentioned most recently (by any block that references them) come first, then the rest by name. Up to eight are shown, each with the day they were last mentioned in gray.
- Matching ignores case: `@ja` lists Jay too, and picking him inserts a proper `@Jay`. Chinese and Japanese names match character by character. `#Person` pages whose names break the rule above are not listed.
- Use ↑ and ↓, or ⌃N and ⌃P (Ctrl-N, Ctrl-P) as in Emacs, to move; Enter or Tab to pick; Esc to close. Or just click a name. When the list isn't open, these keys do what they always do.
- Picking inserts `@Name` and a space, so whatever you type next doesn't run into the name. It inserts plain text only; the link is made when you leave the block, as described above.
- No match, no list: just keep typing. When you leave the block, a valid name is treated as a new person (a new page tagged `#Person`); anything else stays as written. So a lowercase `@ja` you typed out without picking from the list is not converted.
- The list opens only when the `@` is at the start of a line or follows a space or Chinese or Japanese punctuation, and never in email addresses, URLs, inline code or code blocks. While a Chinese or Japanese input method is still composing, the list steps aside and leaves Enter to the input method.

### #drop strikethrough

A block tagged `#drop`, and every block **shown inside it**, is drawn struck through, with images and videos in grayscale. What counts is where a block is displayed, not where it lives in the outline:

| Where the block is shown | Struck through? |
|---|---|
| The `#drop` block and its children, in place | Yes |
| One of those children opened in the sidebar, referenced elsewhere, or zoomed into | No |
| Any block embedded inside a `#drop` block | Yes |
| The block you are editing | No, shown as is |

- Only the plugin's own `#drop` tag counts, not a user tag of the same name.
- The `drop` switch in the settings only controls conversion. A block with `#drop` is always struck through.
- Properties are never struck through. This only changes how blocks look; your data is untouched.

### Read-only lock

Stops you from editing a block by accident: clicking a locked block doesn't open the editor, but you can still select and copy its text. It is a safety net, not access control.

- Any block or page can have a hidden checkbox property, `readonly`:
  - checked (`true`): locked;
  - unchecked (`false`): unlocked, even if something above it is locked;
  - not set: the block follows the block it is shown in, and top-level blocks follow their page. If nothing sets it, the block is editable.
- As with `#drop`, what counts is **where a block is displayed**: references and embeds follow the block around them, a zoomed-in block starts fresh (it ignores the page), and a page's lock doesn't reach its Linked references or the right sidebar.
- Page titles can always be edited.
- An icon at the right end of the block's first line shows the state:

| Icon | Meaning | Click | Double-click |
|---|---|---|---|
| Orange lock | Locked by the block itself | Unlock for one edit and start editing | Switch to unlocked |
| Faint gray lock (darker on hover) | Locked from above | Unlock for one edit and start editing | Explains that the block needs its own property first |
| Blue open lock | Unlocked for this edit | Stop editing (like Esc) and lock again | Flips the block's own value, if it has one |
| Green pencil | Unlocked by the block itself | Stop editing, if you are | Switch to locked |
| None | Not locked | — | — |

- Unlocking lasts for one edit. The block locks again as soon as you leave it. A click waits about 0.3 seconds to make sure it isn't the start of a double-click.
- A page shows its own state next to its title. Clicking that icon does nothing; double-clicking it switches the page.
- To add or remove the property, right-click a block's bullet and choose **Add read-only property** (locks it) or **Remove read-only property** (back to following its surroundings). For a page, use the same items in the **…** menu at the top right. Logseq's own **Add property** works too, but it starts the box unchecked (unlocked).
- If you get into a locked block some other way, say with the keyboard, the plugin closes the editor and reminds you to use the lock icon. That includes a new block you create by pressing Enter inside an unlocked-for-one-edit block: it is locked too, so click its icon to edit it.
- Switching the lock off in the settings hides the icons and stops all locking. The `readonly` values stay where they are.

### Preview fix

In Logseq 2.0.4, when you rest the mouse on a page reference and the preview opens **above** the link (which happens when the link is in the lower half of the window), the preview closes by itself after about 0.6 seconds (confirmed on 2026-12-11). The plugin keeps it open. Once Logseq fixes this, the workaround can go (`src/features/preview-fix.ts`).

## Installation

1. Build the plugin (see Development below).
2. In Logseq, go to **Settings → Advanced** and turn on **Developer mode**.
3. On the Plugins page, click **Load unpacked plugin** and pick **the root folder of this project**.

Logseq loads `dist/index.html` (the `main` field of `package.json`), so you have to build first.

The plugin ID is `b0509291-1519-4e1c-92cf-b0a8a4e79b4c` (`logseq.id` in `package.json`). The internal names of every tag and property are derived from it, so **don't change it**.

Once it's installed, open the settings and turn on the markers and the read-only lock you want. That is when the plugin creates their tags and properties in the current graph.

### Upgrading from the old version

The old plugin's ID was `marker-time`. Uninstall it in Logseq before loading this one.

This version **doesn't reuse the old data**. The old plugin created its tags and properties in the user namespace (for example the user tag `#done` and the properties `done-time` and `Readonly`); this one keeps them in its own namespace. While the old tags or properties are still in the graph, the matching switches won't turn on and you'll see a name clash. Convert the old data first, or delete the old tags and properties.

## Development

### Setup

- Node.js 26. The `.node-version` file pins it, and `fnm` switches to it when you enter the folder.
- pnpm, managed by corepack and pinned in the `packageManager` field of `package.json`. Node no longer ships corepack since version 25: run `npm install -g corepack`, then `corepack enable`.

```bash
pnpm install
```

### Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Rebuild on every change (unminified, with source maps) |
| `pnpm build` | Type-check, then build for production into `dist/` |
| `pnpm typecheck` | Type-check only |
| `pnpm lint` | ESLint, including Prettier formatting and import order |
| `pnpm lint:fix` | Fix what ESLint can fix |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm check` | Type-check, lint and test, in that order |
| `pnpm release` | Build and pack `release/logseq-marker-time-<version>.zip` |

While working, keep `pnpm dev` running and reload the plugin from Logseq's Plugins page after each save. Open Logseq's developer tools (⌥⌘I) to debug; the plugin's log lines start with `[marker-time]`.

### Code style

- Strict TypeScript, linted with typescript-eslint's `strictTypeChecked` and `stylisticTypeChecked` rule sets.
- Prettier decides the formatting (see `.prettierrc`) and is checked through ESLint.
- ESLint also checks imports: type imports go on their own `import type` lines, first, with a blank line between groups. `pnpm lint:fix` sorts them for you.
- Keep logic in pure functions covered by unit tests, behind a thin layer that talks to the Logseq API.

### Project layout

```
├── index.html              # Entry page that Vite builds from
├── src/
│   ├── main.ts             # Entry point: toolbar button, command, menus; starts each feature
│   ├── model/              # Pure logic, no Logseq API calls
│   │   ├── markers.ts      # The six markers and the lock: names and internal names of tags and properties
│   │   ├── marker-text.ts  # Finds markers in text, parses times, computes the converted text
│   │   ├── mention.ts      # Finds @Name and turns it into a link
│   │   ├── mention-complete.ts  # @ autocomplete: the @ being typed, ranking people, the text to insert
│   │   ├── drop.ts         # #drop strikethrough: style, query, which blocks to mark or unmark
│   │   ├── lock.ts         # Read-only lock: state along what is displayed, icons, what a click does
│   │   ├── entity.ts       # Normalises query results into entities
│   │   ├── plan.ts         # What turning a marker or the lock on takes: blockers, or steps to create and fix
│   │   └── switches.ts     # State of the "All markers" checkbox
│   ├── logseq/             # Thin layer over the Logseq API
│   │   ├── graph.ts        # Reads and writes the graph (swapped for an in-memory fake in tests)
│   │   ├── editor-exit.ts  # Notices the editor losing focus in Logseq's main window
│   │   ├── host.ts         # Gets Logseq's main window (the plugin runs in an iframe)
│   │   └── locale.ts       # Reads Logseq's language setting
│   ├── features/
│   │   ├── switch.ts       # Turns markers and the lock on and off: read → plan → apply until nothing is left
│   │   ├── convert.ts      # Converts one block: @Name links (new people get #Person), marker checks, tag and time, writes the text back
│   │   ├── drop-strike.ts  # #drop strikethrough: marks the blocks on screen
│   │   ├── lock.ts         # Read-only lock: icons, blocking clicks, click and double-click, menu actions
│   │   ├── mention-complete.ts  # @ autocomplete: the list, keys and mouse, inserting the name
│   │   ├── person.ts       # Finds the Person tag and the people tagged with it
│   │   ├── preview-fix.ts  # Preview fix
│   │   └── on-exit.ts      # When to convert: the block was really left and its text saved
│   ├── ui/
│   │   ├── settings-dialog.ts   # Settings dialog
│   │   ├── settings-dialog.css
│   │   └── describe.ts     # Turns plan steps and blockers into sentences
│   ├── i18n/
│   │   ├── index.ts        # Picks the messages for Logseq's language code (pure)
│   │   ├── en.ts           # English (the reference: defines every key and its parameters)
│   │   ├── zh-CN.ts        # Simplified Chinese
│   │   └── ja.ts           # Japanese
│   └── lib/
│       └── error.ts        # Formats error messages
├── test/                   # Unit tests; fixtures.ts has a fake graph that behaves like Logseq
├── scripts/
│   └── pack.ts             # Packs the zip (TypeScript run directly by Node)
└── dist/                   # Build output (not in git)
```

### Languages

The plugin follows Logseq's language setting (**Settings → General → Language**): Simplified and Traditional Chinese get Simplified Chinese, 日本語 gets Japanese, and everything else gets English. The setting is read again before each message, so switching languages needs no reload. Console logs are always in English.

To add or change a message:

1. Add the key to `src/i18n/en.ts`. Messages with parameters are functions, e.g. ``startFailed: (error: string) => `...` ``.
2. Add the translations to `zh-CN.ts` and `ja.ts`. A missing language or a mismatched parameter is a type error.
3. Add the message to `test/i18n.test.ts`.

## Releasing

For personal use only; it isn't published to the Logseq marketplace.

1. Bump `version` in `package.json`.
2. Run `pnpm release`.
3. Unzip the result and load the folder as described under Installation.
