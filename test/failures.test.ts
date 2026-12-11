import { describe, expect, it } from 'vitest';

import { isNotReady, NO_FAILURE, NOT_READY_GRACE_MS, recordFailure } from '../src/model/failures';

const NOT_READY = new Error('db-worker has not been initialized');

describe('isNotReady', () => {
  it('recognises the error of a database that is still starting', () => {
    expect(isNotReady(NOT_READY)).toBe(true);
    expect(isNotReady('db-worker has not been initialized')).toBe(true);
    expect(isNotReady(new Error('Not a valid tag'))).toBe(false);
  });
});

describe('recordFailure', () => {
  it('stays silent while the database is starting', () => {
    let state = NO_FAILURE;
    for (const t of [0, 3000, 6000, NOT_READY_GRACE_MS - 1]) {
      const r = recordFailure(state, NOT_READY, 1000 + t);
      expect(r.warn).toBe(false);
      state = r.state;
    }
    expect(state).toEqual({ since: 1000, warned: false });
  });

  it('reports once when the database is still not ready after the grace period', () => {
    const first = recordFailure(NO_FAILURE, NOT_READY, 1000);
    const late = recordFailure(first.state, NOT_READY, 1000 + NOT_READY_GRACE_MS);
    expect(late.warn).toBe(true);
    expect(recordFailure(late.state, NOT_READY, 1000 + 2 * NOT_READY_GRACE_MS).warn).toBe(false);
  });

  it('reports any other error at once, and only once', () => {
    const r = recordFailure(NO_FAILURE, new Error('boom'), 1000);
    expect(r.warn).toBe(true);
    expect(recordFailure(r.state, new Error('boom'), 4000).warn).toBe(false);
  });

  it('reports another error that follows a slow start', () => {
    const first = recordFailure(NO_FAILURE, NOT_READY, 1000);
    expect(recordFailure(first.state, new Error('boom'), 4000).warn).toBe(true);
  });
});
