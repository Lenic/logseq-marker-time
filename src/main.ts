// Entry point of the plugin.
import type { Messages } from './i18n';

import '@logseq/libs';

import { messagesFor, pickLocale } from './i18n';
import { errorText } from './lib/error';

const LOG = '[marker-time]';

// Messages in the current Logseq language; English when the setting can't be read
async function currentMessages(): Promise<Messages> {
  try {
    const configs = await logseq.App.getUserConfigs();
    return messagesFor(pickLocale(configs.preferredLanguage));
  } catch (e) {
    console.warn(LOG, 'reading the language failed', e);
    return messagesFor('en');
  }
}

async function main(): Promise<void> {
  const m = await currentMessages();
  console.info(LOG, 'ready');
  await logseq.UI.showMsg(m.started, 'success', { timeout: 2000 });
}

logseq.ready(main).catch(async (e: unknown) => {
  console.error(LOG, 'failed to start', e);
  const m = await currentMessages();
  await logseq.UI.showMsg(m.startFailed(errorText(e)), 'error', { timeout: 8000 });
});
