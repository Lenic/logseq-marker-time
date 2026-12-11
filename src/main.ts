// Entry point of the plugin.
import '@logseq/libs';

import { errorText } from './lib/error';
import { logseqGraph } from './logseq/graph';
import { currentMessages } from './logseq/locale';
import { createSettingsDialog } from './ui/settings-dialog';

const LOG = '[marker-time]';
const SETTINGS_KEY = 'marker-time-settings';

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${String(c.charCodeAt(0))};`);
}

async function main(): Promise<void> {
  const m = await currentMessages();
  const dialog = createSettingsDialog(logseqGraph);
  const openSettings = (): void => {
    dialog.open().catch((e: unknown) => {
      console.error(LOG, 'opening the settings failed', e);
    });
  };

  logseq.provideModel({ openSettings });
  logseq.App.registerUIItem('toolbar', {
    key: SETTINGS_KEY,
    template: `<a class="button" data-on-click="openSettings" title="${escapeHtml(m.settings.title)}"><i class="ti ti-clock-check"></i></a>`,
  });
  logseq.App.registerCommandPalette({ key: SETTINGS_KEY, label: m.settings.command }, openSettings);
  // The switches belong to the graph: a dialog left open would show the old graph's
  logseq.App.onCurrentGraphChanged(() => {
    dialog.close();
  });

  console.info(LOG, 'ready');
  await logseq.UI.showMsg(m.started, 'success', { timeout: 2000 });
}

logseq.ready(main).catch(async (e: unknown) => {
  console.error(LOG, 'failed to start', e);
  const m = await currentMessages();
  await logseq.UI.showMsg(m.startFailed(errorText(e)), 'error', { timeout: 8000 });
});
