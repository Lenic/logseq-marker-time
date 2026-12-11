// Entry point of the plugin.
import '@logseq/libs';

import { handleExit } from './features/on-exit';
import { errorText } from './lib/error';
import { watchEditorExit } from './logseq/editor-exit';
import { logseqGraph } from './logseq/graph';
import { currentMessages } from './logseq/locale';
import { describeConversion } from './ui/describe';
import { createSettingsDialog } from './ui/settings-dialog';

const LOG = '[marker-time]';
const SETTINGS_KEY = 'marker-time-settings';

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${String(c.charCodeAt(0))};`);
}

// Converts markers when the user leaves a block. One block at a time: the blocks share tags.
function startConversion(): void {
  let queue = Promise.resolve();
  const deps = {
    graph: logseqGraph,
    sleep: (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
    async report(report: Parameters<typeof describeConversion>[1]) {
      const m = await currentMessages();
      for (const { text, status } of describeConversion(m, report)) {
        await logseq.UI.showMsg(text, status, { timeout: status === 'success' ? 3000 : 8000 });
      }
    },
    async fail(e: unknown) {
      console.error(LOG, 'conversion failed', e);
      const m = await currentMessages();
      await logseq.UI.showMsg(m.convertFailed(errorText(e)), 'error', { timeout: 8000 });
    },
  };
  const stop = watchEditorExit((uuid, text) => {
    queue = queue
      .then(() => handleExit(deps, uuid, text))
      .then((outcome) => {
        if (outcome !== 'no-markers') console.info(LOG, 'left block', uuid, outcome);
      })
      .catch((e: unknown) => {
        console.error(LOG, 'handling the block failed', uuid, e);
      });
  });
  // Reloading the plugin must not leave a second listener in Logseq's window
  logseq.beforeunload(() => {
    stop();
    return Promise.resolve();
  });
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

  startConversion();
  console.info(LOG, 'ready');
  await logseq.UI.showMsg(m.started, 'success', { timeout: 2000 });
}

logseq.ready(main).catch(async (e: unknown) => {
  console.error(LOG, 'failed to start', e);
  const m = await currentMessages();
  await logseq.UI.showMsg(m.startFailed(errorText(e)), 'error', { timeout: 8000 });
});
