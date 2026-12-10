// Entry point. Each feature starts on its own: a failure in one must not stop the others.
import '@logseq/libs'
import { type Messages, messages } from './i18n'
import { errorText } from './lib/host'
import * as convert from './features/convert'
import * as drop from './features/drop'
import * as previewFix from './features/preview-fix'
import * as readonly from './features/readonly'

async function start (name: string, feature: keyof Messages['features'], init: () => void | Promise<void>): Promise<void> {
  try {
    await init()
  } catch (e) {
    console.error(`[${name}]`, 'init failed', e)
    const m = await messages()
    await logseq.UI.showMsg(m.startFailed(m.features[feature], errorText(e)), 'error', { timeout: 8000 })
  }
}

async function main (): Promise<void> {
  await start('readonly', 'readonly', readonly.init)
  // Hover-preview workaround: log only, no message (it was silent before too)
  try {
    previewFix.init()
  } catch (e) {
    console.error('[preview-fix]', 'init failed', e)
  }
  await start('drop', 'drop', drop.init)
  await start('marker-time', 'convert', convert.init)
  await logseq.UI.showMsg((await messages()).started, 'success', { timeout: 2000 })
}

logseq.ready(main).catch(e => console.error('[marker-time]', e))
