import type { Notice, OwnChange } from './features/lock';
import type { Messages } from './i18n';

// Entry point of the plugin.
import '@logseq/libs';

import { startDropStrike } from './features/drop-strike';
import { startLock } from './features/lock';
import { startMentionComplete } from './features/mention-complete';
import { handleExit } from './features/on-exit';
import { startPreviewFix } from './features/preview-fix';
import { errorText } from './lib/error';
import { watchEditorExit } from './logseq/editor-exit';
import { logseqGraph } from './logseq/graph';
import { currentMessages } from './logseq/locale';
import { NO_FAILURE, recordFailure } from './model/failures';
import { describeConversion, describeFailure, describeSteps } from './ui/describe';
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

type Refresh = () => Promise<{ ok: true } | { ok: false; error: unknown }>;

// Runs `refresh` now, again whenever the graph changes, and on a failure again after a while
function keepFresh(what: string, refresh: Refresh, failedText: (m: Messages, error: string) => string): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failures = NO_FAILURE;
  async function run(): Promise<void> {
    const result = await refresh();
    if (result.ok) {
      failures = NO_FAILURE;
      return;
    }
    // Right after a cold start Logseq's database is not ready yet: retried silently for a while
    const { state, warn } = recordFailure(failures, result.error, Date.now());
    failures = state;
    console.warn(LOG, `reading ${what} failed, retrying`, result.error);
    schedule(3000);
    if (warn) {
      const m = await currentMessages();
      await logseq.UI.showMsg(failedText(m, errorText(result.error)), 'error', { timeout: 8000 });
    }
  }
  function schedule(delay: number): void {
    clearTimeout(timer);
    timer = setTimeout(() => void run(), delay);
  }
  logseq.DB.onChanged(() => {
    schedule(300);
  });
  logseq.App.onCurrentGraphChanged(() => {
    schedule(0);
  });
  schedule(0);
  return () => {
    clearTimeout(timer);
  };
}

// Strikes through blocks tagged #drop. Re-reads them when the graph changes: a tag may have been
// added or removed anywhere.
function startDrop(): void {
  const strike = startDropStrike(logseqGraph);
  const stop = keepFresh(
    'the #drop blocks',
    () => strike.refresh(),
    (m, e) => m.dropFailed(e),
  );
  logseq.beforeunload(() => {
    stop();
    strike.stop();
    return Promise.resolve();
  });
}

async function showNotice(notice: Notice): Promise<void> {
  const m = await currentMessages();
  switch (notice.kind) {
    case 'hint':
      await logseq.UI.showMsg(m.lock.hint, 'warning', { timeout: 2500 });
      return;
    case 'noOwn':
      await logseq.UI.showMsg(m.lock.noOwn, 'warning', { timeout: 5000 });
      return;
    case 'fixed':
      await logseq.UI.showMsg(m.lock.fixed(describeSteps(m, notice.result.fixed)), 'success', { timeout: 6000 });
      return;
    case 'switchedOff': {
      const reason = describeFailure(m, notice.failure).join(' ');
      await logseq.UI.showMsg(m.lock.switchedOff(reason), 'warning', { timeout: 8000 });
      return;
    }
    case 'failed':
      console.error(LOG, 'read-only lock failed', notice.error);
      await logseq.UI.showMsg(m.lock.failed(errorText(notice.error)), 'error', { timeout: 8000 });
      return;
  }
}

// The read-only lock: re-reads the switch and the values whenever the graph changes. Its menu
// items are labelled in the language Logseq has when the plugin starts.
function startReadonlyLock(m: Messages): void {
  const lock = startLock({ graph: logseqGraph, notify: (n) => void showNotice(n) });
  const stop = keepFresh(
    'the read-only values',
    () => lock.refresh(),
    (msgs, e) => msgs.lock.failed(e),
  );
  async function change(uuid: string | undefined, run: (uuid: string) => Promise<OwnChange>): Promise<void> {
    try {
      if (!uuid) return;
      const result = await run(uuid);
      const msgs = await currentMessages();
      if (result === 'done') {
        await logseq.UI.showMsg(run === lock.addOwn ? msgs.lock.added : msgs.lock.removed, 'success', {
          timeout: 2000,
        });
        return;
      }
      const TEXT = { off: msgs.lock.off, already: msgs.lock.already, none: msgs.lock.none } as const;
      await logseq.UI.showMsg(TEXT[result], 'warning', { timeout: 4000 });
    } catch (error) {
      await showNotice({ kind: 'failed', error });
    }
  }
  const pageUuid = async (page: string): Promise<string | undefined> => (await logseq.Editor.getPage(page))?.uuid;
  logseq.Editor.registerBlockContextMenuItem(m.lock.menuAdd, ({ uuid }) => change(uuid, lock.addOwn));
  logseq.Editor.registerBlockContextMenuItem(m.lock.menuRemove, ({ uuid }) => change(uuid, lock.removeOwn));
  logseq.App.registerPageMenuItem(m.lock.menuAdd, ({ page }) => {
    void pageUuid(page).then((uuid) => change(uuid, lock.addOwn));
  });
  logseq.App.registerPageMenuItem(m.lock.menuRemove, ({ page }) => {
    void pageUuid(page).then((uuid) => change(uuid, lock.removeOwn));
  });
  logseq.beforeunload(() => {
    stop();
    lock.stop();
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
  startDrop();
  startReadonlyLock(m);
  try {
    const stopComplete = startMentionComplete({
      graph: logseqGraph,
      hint: async () => (await currentMessages()).completeHint,
    });
    logseq.beforeunload(() => {
      stopComplete();
      return Promise.resolve();
    });
  } catch (e) {
    // Typing works as it does without it
    console.error(LOG, 'the @mention autocomplete failed to start', e);
  }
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
