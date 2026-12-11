// Entry point of the plugin.
import '@logseq/libs';

import { startDropStrike } from './features/drop-strike';
import { handleExit } from './features/on-exit';
import { startPreviewFix } from './features/preview-fix';
import { errorText } from './lib/error';
import { watchEditorExit } from './logseq/editor-exit';
import { logseqGraph } from './logseq/graph';
import { currentMessages } from './logseq/locale';
import { NO_FAILURE, recordFailure } from './model/failures';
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
        if (outcome !== 'nothing-to-do') console.info(LOG, 'left block', uuid, outcome);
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

// Strikes through blocks tagged #drop. Re-reads them when the graph changes: a tag may have been
// added or removed anywhere.
function startDrop(): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failures = NO_FAILURE;
  const strike = startDropStrike(logseqGraph);
  async function refresh(): Promise<void> {
    const result = await strike.refresh();
    if (result.ok) {
      failures = NO_FAILURE;
      return;
    }
    // Right after a cold start Logseq's database is not ready yet: retried silently for a while
    const { state, warn } = recordFailure(failures, result.error, Date.now());
    failures = state;
    console.warn(LOG, 'reading the #drop blocks failed, retrying', result.error);
    schedule(3000);
    if (warn) {
      const m = await currentMessages();
      await logseq.UI.showMsg(m.dropFailed(errorText(result.error)), 'error', { timeout: 8000 });
    }
  }
  function schedule(delay: number): void {
    clearTimeout(timer);
    timer = setTimeout(() => void refresh(), delay);
  }
  logseq.DB.onChanged(() => {
    schedule(300);
  });
  logseq.App.onCurrentGraphChanged(() => {
    schedule(0);
  });
  logseq.beforeunload(() => {
    clearTimeout(timer);
    strike.stop();
    return Promise.resolve();
  });
  schedule(0);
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
  startDrop();
  try {
    const stopPreviewFix = startPreviewFix();
    logseq.beforeunload(() => {
      stopPreviewFix();
      return Promise.resolve();
    });
  } catch (e) {
    // A workaround: if it cannot start, Logseq works as it does without it
    console.error(LOG, 'the preview fix failed to start', e);
  }
  console.info(LOG, 'ready');
  await logseq.UI.showMsg(m.started, 'success', { timeout: 2000 });
}

logseq.ready(main).catch(async (e: unknown) => {
  console.error(LOG, 'failed to start', e);
  const m = await currentMessages();
  await logseq.UI.showMsg(m.startFailed(errorText(e)), 'error', { timeout: 8000 });
});
