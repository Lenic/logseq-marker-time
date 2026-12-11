// When a failing background read deserves a message. Right after a cold start the plugin is ready
// before Logseq's database: reads fail with "db-worker has not been initialized" for a few seconds.
// That is expected, so it is retried silently, and only reported when it lasts.
import { errorText } from '../lib/error';

export const NOT_READY_GRACE_MS = 30_000;

export function isNotReady(error: unknown): boolean {
  return errorText(error).includes('db-worker has not been initialized');
}

export interface FailureState {
  since: number | null; // when the current run of failures began
  warned: boolean; // reported already: at most once per run
}

export const NO_FAILURE: FailureState = { since: null, warned: false };

export function recordFailure(
  state: FailureState,
  error: unknown,
  now: number,
): { state: FailureState; warn: boolean } {
  const since = state.since ?? now;
  const warn = !state.warned && (!isNotReady(error) || now - since >= NOT_READY_GRACE_MS);
  return { state: { since, warned: state.warned || warn }, warn };
}
