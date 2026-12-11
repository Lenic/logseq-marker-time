// Messages in Logseq's current language. Read again every time: the plugin API has no
// "language changed" event, and this way a switch takes effect without reloading the plugin.
import type { Messages } from '../i18n';

import { messagesFor, pickLocale } from '../i18n';

export async function currentMessages(): Promise<Messages> {
  try {
    const configs = await logseq.App.getUserConfigs();
    return messagesFor(pickLocale(configs.preferredLanguage));
  } catch (e) {
    console.warn('[marker-time]', 'reading the language failed', e);
    return messagesFor('en');
  }
}
