// State of the "all markers" checkbox, derived from the individual switches: it is never stored.
export type MasterState = 'on' | 'off' | 'mixed';

export function masterState(switches: readonly boolean[]): MasterState {
  if (switches.length && switches.every(Boolean)) return 'on';
  if (switches.some(Boolean)) return 'mixed';
  return 'off';
}

// Clicking the master checkbox switches everything on unless everything is on already
export function masterTarget(state: MasterState): boolean {
  return state !== 'on';
}
