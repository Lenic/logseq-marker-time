// Entry point. Each feature starts on its own: a failure in one must not stop the others.
import '@logseq/libs'
import { errorText } from './lib/host'
import * as convert from './features/convert'
import * as drop from './features/drop'
import * as previewFix from './features/preview-fix'
import * as readonly from './features/readonly'

async function start (name: string, label: string, init: () => void | Promise<void>): Promise<void> {
  try {
    await init()
  } catch (e) {
    console.error(`[${name}]`, 'init failed', e)
    await logseq.UI.showMsg(`${label}启动失败：${errorText(e)}`, 'error', { timeout: 8000 })
  }
}

async function main (): Promise<void> {
  await start('readonly', '只读功能', readonly.init)
  // Hover-preview workaround: log only, no message (it was silent before too)
  try {
    previewFix.init()
  } catch (e) {
    console.error('[preview-fix]', 'init failed', e)
  }
  await start('drop', '删除线功能', drop.init)
  await start('marker-time', '标记转换功能', convert.init)
  await logseq.UI.showMsg('Marker Time 已启动', 'success', { timeout: 2000 })
}

logseq.ready(main).catch(e => console.error('[marker-time]', e))
