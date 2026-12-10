// Marker Time: turns "@done(2026-11-25 17:07)" in a block into tag #done + property done-time.
// Same rule as the DEVONthink import: every marker gets its own tag and "<marker>-time" property.
const MARKERS = ['done', 'date', 'confirm', 'update', 'revert', 'drop']
const MARKER_RE = /\s*@(done|date|confirm|update|revert|drop)\(([^)]*)\)/g
const LOG = '[marker-time]'
// "@Dave" → "[@Dave]([[Dave]])". Name = letters/digits/_/- (incl. CJK); not preceded by a
// word char, "/", "[" or "@" (skips emails, URLs, existing links); not followed by "(" (markers).
const MENTION_RE = /(?<![\p{L}\p{N}_\/\[@.-])@([\p{L}\p{N}_][\p{L}\p{N}_-]*)(?![\p{L}\p{N}_(-])/gu
// Segments left untouched: inline code, [[page refs]], markdown links, URLs
const PROTECT_RE = /(`[^`]*`|\[\[[^\]]*\]\]|\[[^\]]*\]\([^)]*\)|[a-zA-Z][\w+.-]*:\/\/\S+)/

let propIdents = {}   // 'done' -> 'user.property/done-time-xxxx' (the imported property)
let tagIds = {}       // 'done' -> tag uuid
const queue = new Set()
let running = false

async function loadSchema () {
  propIdents = {}
  tagIds = {}
  const props = (await logseq.Editor.getAllProperties()) || []
  for (const p of props) {
    const title = String(p.title || p.name || '').toLowerCase()
    const m = title.match(/^(\w+)-time$/)
    if (m && MARKERS.includes(m[1])) {
      propIdents[m[1]] = String(p.ident || p['db/ident'] || '').replace(/^:+/, '')
    }
  }
  const tags = (await logseq.Editor.getAllTags()) || []
  for (const t of tags) {
    const title = String(t.title || t.name || '').toLowerCase()
    if (MARKERS.includes(title)) tagIds[title] = t.uuid
  }
  // Fallback: look each one up by page name
  for (const m of MARKERS) {
    if (!propIdents[m]) {
      const p = await logseq.Editor.getPage(`${m}-time`).catch(() => null)
      const ident = p && (p.ident || p['db/ident'])
      if (ident) propIdents[m] = String(ident).replace(/^:+/, '')
    }
    if (!tagIds[m]) {
      const list = (await logseq.Editor.getTagsByName(m).catch(() => null)) || []
      const t = list[0] || (await logseq.Editor.getPage(m).catch(() => null))
      if (t && t.uuid) tagIds[m] = t.uuid
    }
  }
  console.log(LOG, 'properties', JSON.stringify(propIdents), 'tags', JSON.stringify(tagIds))
  console.log(LOG, 'getAllProperties sample',
    JSON.stringify(props.slice(0, 5).map(p => ({ title: p.title, name: p.name, ident: p.ident, keys: Object.keys(p) }))))
  console.log(LOG, 'getAllTags titles', JSON.stringify(tags.map(t => t.title || t.name)))
}

// Strip markers outside inline code. Returns { text, found: [[marker, time], ...] }.
function extract (text) {
  const found = []
  const parts = text.split(/(`[^`]*`)/)
  for (let i = 0; i < parts.length; i += 2) {
    parts[i] = parts[i].replace(MARKER_RE, (_, marker, time) => {
      found.push([marker, time.trim()])
      return ''
    })
  }
  return { text: parts.join('').replace(/[ \t]+$/gm, ''), found }
}

// Wrap @mentions as links to the person's page. Returns { text, names: [...] }.
function linkMentions (text) {
  const names = []
  const parts = text.split(PROTECT_RE)
  for (let i = 0; i < parts.length; i += 2) {
    parts[i] = parts[i].replace(MENTION_RE, (_, name) => {
      names.push(name)
      return `[@${name}]([[${name}]])`
    })
  }
  return { text: parts.join(''), names }
}

function hasMention (text) {
  if (typeof text !== 'string' || !text.includes('@')) return false
  return text.split(PROTECT_RE).some((part, i) => i % 2 === 0 && new RegExp(MENTION_RE.source, 'u').test(part))
}

function hasMarker (text) {
  return typeof text === 'string' && /@(done|date|confirm|update|revert|drop)\(/.test(text)
}

async function convert (uuid, depth = 0) {
  const block = await logseq.Editor.getBlock(uuid)
  if (!block) return
  const raw = block.fullTitle ?? block.title ?? block.content ?? ''
  if (raw.includes('```')) return
  if (depth === 0 && hasMention(raw)) {
    const { text, names } = linkMentions(raw)
    if (names.length) {
      console.log(LOG, 'linking mentions', uuid, { raw, text, names })
      await logseq.Editor.updateBlock(uuid, text)
      await logseq.UI.showMsg('已链接：' + names.map(n => `@${n}`).join('，'), 'success', { timeout: 3000 })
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
    const what = missing.map(m => [!tagIds[m] && `标签 #${m}`, !propIdents[m] && `属性 ${m}-time`]
      .filter(Boolean).join(' 和 ')).join('、')
    const msg = `未转换：找不到 ${what}（详情见开发者工具 Console 中的 [marker-time] 日志）`
    console.warn(LOG, msg, { uuid, raw })
    await logseq.UI.showMsg(msg, 'warning', { timeout: 6000 })
    return
  }

  console.log(LOG, 'converting', uuid, { raw, text, found })
  await logseq.Editor.updateBlock(uuid, text)
  for (const [marker, time] of found) {
    await logseq.Editor.addBlockTag(uuid, tagIds[marker])
    await logseq.Editor.upsertBlockProperty(uuid, propIdents[marker], time)
  }
  await logseq.UI.showMsg(
    '已转换：' + found.map(([m, t]) => `#${m} ${t}`).join('，'),
    'success', { timeout: 3000 })
}

// Process queued blocks, but never the one still being edited.
async function drain () {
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
        await logseq.UI.showMsg(`转换失败：${e && e.message ? e.message : e}`, 'error', { timeout: 8000 })
      }
    }
  } finally {
    running = false
  }
}

// Right after Logseq starts the DB worker may not be ready yet (getAllProperties throws).
// Retry in the background instead of letting the whole plugin die.
async function loadSchemaWithRetry (attempt = 1) {
  try {
    await loadSchema()
  } catch (e) {
    console.warn(LOG, `loadSchema failed (attempt ${attempt})`, e)
    if (attempt < 10) setTimeout(() => loadSchemaWithRetry(attempt + 1), 3000)
  }
}

async function main () {
  // Readonly lock (readonly.js) is independent: start it first, and a failure there
  // must not stop the marker features
  try {
    await window.ReadonlyLock.init()
  } catch (e) {
    console.error('[readonly]', 'init failed', e)
    await logseq.UI.showMsg(`只读功能启动失败：${e && e.message ? e.message : e}`, 'error', { timeout: 8000 })
  }
  // Hover-preview workaround (preview-fix.js): also independent, must not stop anything else
  try {
    window.PreviewFix.init()
  } catch (e) {
    console.error('[preview-fix]', 'init failed', e)
  }
  // #drop strikethrough (drop.js): independent as well
  try {
    await window.DropStrike.init()
  } catch (e) {
    console.error('[drop]', 'init failed', e)
    await logseq.UI.showMsg(`删除线功能启动失败：${e && e.message ? e.message : e}`, 'error', { timeout: 8000 })
  }
  await loadSchemaWithRetry()
  logseq.DB.onChanged(({ blocks }) => {
    for (const b of blocks || []) {
      if (b && b.uuid && [b.title, b.fullTitle, b.content].some(t => hasMarker(t) || hasMention(t))) {
        queue.add(b.uuid)
      }
    }
  })
  // Tags/properties differ per graph: reload them when switching graphs
  logseq.App.onCurrentGraphChanged(async () => {
    await loadSchemaWithRetry()
    const graph = await logseq.App.getCurrentGraph().catch(() => null)
    await logseq.UI.showMsg(`Marker Time：已切换到图谱 ${graph && graph.name ? graph.name : ''}`, 'success', { timeout: 2000 })
  })
  setInterval(drain, 700)
  await logseq.UI.showMsg('Marker Time 已启动', 'success', { timeout: 2000 })
  console.log(LOG, 'ready')
}

logseq.ready(main).catch(e => console.error(LOG, e))
