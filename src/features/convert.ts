// Converts blocks once they leave edit mode:
//   @Name                  → [@Name]([[Name]])
//   @done(2026-11-25 17:07) → tag #done + property done-time
import type { BlockEntity, PageEntity } from '@logseq/libs/dist/LSPlugin'
import { type Missing, messages } from '../i18n'
import { errorText } from '../lib/host'
import { MARKERS, type Marker, extract, hasMarker, isMarker } from './marker'
import { hasMention, linkMentions } from './mention'

const LOG = '[marker-time]'

// Entity fields the API returns but the typings don't list
type Loose = Record<string, unknown>

let propIdents: Partial<Record<Marker, string>> = {}   // 'done' -> 'user.property/done-time-xxxx'
let tagIds: Partial<Record<Marker, string>> = {}       // 'done' -> tag uuid
const queue = new Set<string>()
let running = false

function lowerTitle (e: PageEntity): string {
  const l = e as unknown as Loose
  return String(l.title || l.name || '').toLowerCase()
}

function identOf (e: PageEntity | null | undefined): string {
  const l = (e ?? {}) as Loose
  const ident = l.ident || l['db/ident']
  return ident ? String(ident).replace(/^:+/, '') : ''
}

async function loadSchema (): Promise<void> {
  propIdents = {}
  tagIds = {}
  const props = (await logseq.Editor.getAllProperties()) || []
  for (const p of props) {
    const m = lowerTitle(p).match(/^(\w+)-time$/)
    if (m && isMarker(m[1])) propIdents[m[1]] = identOf(p)
  }
  const tags = (await logseq.Editor.getAllTags()) || []
  for (const t of tags) {
    const title = lowerTitle(t)
    if (isMarker(title)) tagIds[title] = t.uuid
  }
  // Fallback: look each one up by page name
  for (const m of MARKERS) {
    if (!propIdents[m]) {
      const ident = identOf(await logseq.Editor.getPage(`${m}-time`).catch(() => null))
      if (ident) propIdents[m] = ident
    }
    if (!tagIds[m]) {
      const list = (await logseq.Editor.getTagsByName(m).catch(() => null)) || []
      const t = list[0] || (await logseq.Editor.getPage(m).catch(() => null))
      if (t && t.uuid) tagIds[m] = t.uuid
    }
  }
  console.log(LOG, 'properties', JSON.stringify(propIdents), 'tags', JSON.stringify(tagIds))
  console.log(LOG, 'getAllProperties sample',
    JSON.stringify(props.slice(0, 5).map(p => {
      const l = p as unknown as Loose
      return { title: l.title, name: l.name, ident: l.ident, keys: Object.keys(p) }
    })))
  console.log(LOG, 'getAllTags titles', JSON.stringify(tags.map(t => {
    const l = t as unknown as Loose
    return l.title || l.name
  })))
}

function rawText (b: BlockEntity): string {
  const l = b as unknown as Loose
  return String(l.fullTitle ?? l.title ?? b.content ?? '')
}

async function convert (uuid: string, depth = 0): Promise<void> {
  const block = await logseq.Editor.getBlock(uuid)
  if (!block) return
  const raw = rawText(block)
  if (raw.includes('```')) return
  if (depth === 0 && hasMention(raw)) {
    const { text, names } = linkMentions(raw)
    if (names.length) {
      console.log(LOG, 'linking mentions', uuid, { raw, text, names })
      await logseq.Editor.updateBlock(uuid, text)
      await logseq.UI.showMsg((await messages()).linked(names), 'success', { timeout: 3000 })
      return convert(uuid, 1)   // re-read, then handle any markers in the same block
    }
  }
  if (!hasMarker(raw)) return
  const { text, found } = extract(raw)
  if (!found.length) return

  // Missing tag/property → reload once (it may have been created after startup)
  if (found.some(([m]) => !propIdents[m] || !tagIds[m])) await loadSchema()
  const missing = [...new Set(found.map(([m]) => m))]
    .filter(m => !propIdents[m] || !tagIds[m])
  if (missing.length) {
    const what: Missing[] = missing.map(m => ({
      tag: tagIds[m] ? undefined : m,
      prop: propIdents[m] ? undefined : `${m}-time`
    }))
    console.warn(LOG, 'not converted, missing tag/property', what, { uuid, raw })
    await logseq.UI.showMsg((await messages()).notConverted(what), 'warning', { timeout: 6000 })
    return
  }

  console.log(LOG, 'converting', uuid, { raw, text, found })
  await logseq.Editor.updateBlock(uuid, text)
  for (const [marker, time] of found) {
    await logseq.Editor.addBlockTag(uuid, tagIds[marker]!)
    await logseq.Editor.upsertBlockProperty(uuid, propIdents[marker]!, time)
  }
  await logseq.UI.showMsg((await messages()).converted(found), 'success', { timeout: 3000 })
}

// Process queued blocks, but never the one still being edited.
async function drain (): Promise<void> {
  if (running || !queue.size) return
  running = true
  try {
    const editing = await logseq.Editor.checkEditing()
    for (const uuid of [...queue]) {
      if (editing && String(editing) === String(uuid)) continue
      queue.delete(uuid)
      try {
        await convert(uuid)
      } catch (e) {
        console.error(LOG, 'failed', uuid, e)
        await logseq.UI.showMsg((await messages()).convertFailed(errorText(e)), 'error', { timeout: 8000 })
      }
    }
  } finally {
    running = false
  }
}

// Right after Logseq starts the DB worker may not be ready yet (getAllProperties throws).
// Retry in the background instead of letting the whole plugin die.
async function loadSchemaWithRetry (attempt = 1): Promise<void> {
  try {
    await loadSchema()
  } catch (e) {
    console.warn(LOG, `loadSchema failed (attempt ${attempt})`, e)
    if (attempt < 10) setTimeout(() => loadSchemaWithRetry(attempt + 1), 3000)
  }
}

export async function init (): Promise<void> {
  await loadSchemaWithRetry()
  logseq.DB.onChanged(({ blocks }) => {
    for (const b of blocks || []) {
      const l = b as unknown as Loose
      if (b && b.uuid && [l.title, l.fullTitle, b.content].some(t => hasMarker(t) || hasMention(t))) {
        queue.add(b.uuid)
      }
    }
  })
  // Tags/properties differ per graph: reload them when switching graphs
  logseq.App.onCurrentGraphChanged(async () => {
    await loadSchemaWithRetry()
    const graph = await logseq.App.getCurrentGraph().catch(() => null)
    await logseq.UI.showMsg((await messages()).graphSwitched(graph && graph.name ? graph.name : ''), 'success', { timeout: 2000 })
  })
  setInterval(drain, 700)
  console.log(LOG, 'ready')
}
