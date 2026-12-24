// @vitest-environment node
import { QueryObserver, type QueryObserverOptions } from '@tanstack/query-core';
import { describe, it, expect, vi } from 'vitest';
import { createAppQueryClient } from '../query-client.ts';

const failingQuery = (error: Error) => ({
  queryKey: ['failing'],
  queryFn: () => Promise.reject(error),
  retry: false,
});

describe('createAppQueryClient', () => {
  it('tells a handler that the page shows the error', async () => {
    const handler = vi.fn();
    const client = createAppQueryClient([handler]);
    const error = new Error('boom');

    await client
      .fetchQuery({ ...failingQuery(error), meta: { showsOwnError: true } })
      .catch(() => {});

    expect(handler).toHaveBeenCalledWith(error, 'query', { showsOwnError: true, noData: true });
  });

  it('sends a query error to every handler, with its source', async () => {
    const first = vi.fn();
    const second = vi.fn();
    const client = createAppQueryClient([first, second]);
    const error = new Error('boom');

    await client.fetchQuery(failingQuery(error)).catch(() => {});

    expect(first).toHaveBeenCalledWith(error, 'query', { noData: true });
    expect(second).toHaveBeenCalledWith(error, 'query', { noData: true });
  });

  it('sends a mutation error with the mutation source', async () => {
    const handler = vi.fn();
    const client = createAppQueryClient([handler]);
    const error = new Error('boom');

    await client
      .getMutationCache()
      .build(client, { mutationFn: () => Promise.reject(error) })
      .execute(undefined)
      .catch(() => {});

    expect(handler).toHaveBeenCalledWith(error, 'mutation', {});
  });

  it.each([
    [true, { showsOwnError: true }],
    [false, {}],
  ])('asks `showsOwnError` of a mutation about its error: %s', async (shown, options) => {
    const handler = vi.fn();
    const client = createAppQueryClient([handler]);
    const error = new Error('boom');
    const showsOwnError = vi.fn(() => shown);

    await client
      .getMutationCache()
      .build(client, { mutationFn: () => Promise.reject(error), meta: { showsOwnError } })
      .execute(undefined)
      .catch(() => {});

    expect(showsOwnError).toHaveBeenCalledWith(error);
    expect(handler).toHaveBeenCalledWith(error, 'mutation', options);
  });

  it.each([
    ['a refresh', {}, {}],
    ['a first load that wants the toast', { toastsLoadError: true }, { noData: true }],
  ])('says repeated when the last fetch failed too, and the person was told: %s', async (_case, meta, load) => {
    const handler = vi.fn();
    const client = createAppQueryClient([handler]);
    const error = new Error('boom');
    if (!('noData' in load)) client.setQueryData(['failing'], 'value');

    await client.fetchQuery({ ...failingQuery(error), meta }).catch(() => {});
    await client.fetchQuery({ ...failingQuery(error), meta }).catch(() => {});

    expect(handler).toHaveBeenNthCalledWith(1, error, 'query', { ...meta, ...load });
    expect(handler).toHaveBeenNthCalledWith(2, error, 'query', { ...meta, ...load, repeated: true });
  });

  it('does not say repeated after a failure that nobody was told about', async () => {
    const handler = vi.fn();
    const client = createAppQueryClient([handler]);
    /** A page with one place that reads the query: it mounts, the read fails, the page goes. */
    const visit = async (meta?: Record<string, unknown>) => {
      const calls = handler.mock.calls.length;
      const stop = new QueryObserver(client, {
        ...failingQuery(new Error('boom')),
        ...(meta && { meta }),
      }).subscribe(() => {});
      await vi.waitFor(() => expect(handler).toHaveBeenCalledTimes(calls + 1));
      stop();
      return handler.mock.lastCall?.[2];
    };

    // The page of the triggers is silent. The page of the pipelines has no place for the error.
    expect(await visit()).toEqual({ noData: true });
    expect(await visit({ toastsLoadError: true })).toEqual({ noData: true, toastsLoadError: true });
    expect(await visit({ toastsLoadError: true })).toMatchObject({ repeated: true });
  });

  it('keeps showsOwnError on a repeated failure', async () => {
    const handler = vi.fn();
    const client = createAppQueryClient([handler]);
    const error = new Error('boom');
    const query = { ...failingQuery(error), meta: { showsOwnError: true } };

    await client.fetchQuery(query).catch(() => {});
    await client.fetchQuery(query).catch(() => {});

    expect(handler).toHaveBeenLastCalledWith(error, 'query', {
      showsOwnError: true,
      repeated: true,
      noData: true,
    });
  });

  it('tells a first load that failed from a refresh that failed, and a read that wants the toast', async () => {
    const handler = vi.fn();
    const client = createAppQueryClient([handler]);
    const error = new Error('boom');

    await client
      .fetchQuery({ ...failingQuery(error), meta: { toastsLoadError: true } })
      .catch(() => {});
    expect(handler).toHaveBeenLastCalledWith(error, 'query', {
      toastsLoadError: true,
      noData: true,
    });

    client.setQueryData(['loaded'], 'value');
    await client.fetchQuery({ ...failingQuery(error), queryKey: ['loaded'] }).catch(() => {});
    expect(handler).toHaveBeenLastCalledWith(error, 'query', {});
  });

  it('reports a failure as new after a success of the query', async () => {
    const handler = vi.fn();
    const client = createAppQueryClient([handler]);
    const error = new Error('boom');

    await client.fetchQuery(failingQuery(error)).catch(() => {});
    await client.fetchQuery({ queryKey: ['failing'], queryFn: () => 'value' });
    await client.fetchQuery(failingQuery(error)).catch(() => {});

    expect(handler).toHaveBeenLastCalledWith(error, 'query', {});
  });

  it('keeps the failures of two queries apart', async () => {
    const handler = vi.fn();
    const client = createAppQueryClient([handler]);
    const error = new Error('boom');

    await client.fetchQuery(failingQuery(error)).catch(() => {});
    await client.fetchQuery({ ...failingQuery(error), queryKey: ['other'] }).catch(() => {});

    expect(handler).toHaveBeenLastCalledWith(error, 'query', { noData: true });
  });

  it('logs an error that no module handles, rather than dropping it', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const client = createAppQueryClient([]);

    await client.fetchQuery(failingQuery(new Error('boom'))).catch(() => {});

    expect(log).toHaveBeenCalledWith('Unhandled query error:', expect.any(Error));
    log.mockRestore();
  });
});

describe('createAppQueryClient retry', () => {
  it('retries up to 3 times by default', async () => {
    let attempts = 0;
    const client = createAppQueryClient([], []);

    await client
      .fetchQuery({
        queryKey: ['flaky'],
        queryFn: () => {
          attempts += 1;
          return Promise.reject(new Error('down'));
        },
        retryDelay: 0,
      })
      .catch(() => {});

    expect(attempts).toBe(4); // the original call plus 3 retries
  });

  it('never retries once any policy vetoes the error', async () => {
    let attempts = 0;
    const veto = () => false;
    const client = createAppQueryClient([], [veto]);

    await client
      .fetchQuery({
        queryKey: ['vetoed'],
        queryFn: () => {
          attempts += 1;
          return Promise.reject(new Error('nope'));
        },
        retryDelay: 0,
      })
      .catch(() => {});

    expect(attempts).toBe(1);
  });
});

describe('createAppQueryClient, with several places that read the same query', () => {
  const FLAG = { toastsLoadError: true };
  const OWN = { showsOwnError: true };

  /** Mounts one observer for each place, in this order, and gives what the handler got. */
  const failWith = async (...places: Partial<QueryObserverOptions>[]) => {
    const handler = vi.fn();
    const client = createAppQueryClient([handler]);
    const stops = places.map(place =>
      new QueryObserver(client, { ...failingQuery(new Error('boom')), ...place }).subscribe(() => {}),
    );
    await vi.waitFor(() => expect(handler).toHaveBeenCalled());
    stops.forEach(stop => stop());
    return handler.mock.calls[0]?.[2];
  };

  it.each([
    ['first', [{ meta: FLAG }, {}]],
    ['last', [{}, { meta: FLAG }]],
  ])('keeps the toast of the one with no place for the error, when it mounts %s', async (_order, places) => {
    expect(await failWith(...places)).toEqual({ noData: true, toastsLoadError: true });
  });

  it.each([
    ['first', [{ meta: OWN }, {}]],
    ['last', [{}, { meta: OWN }]],
  ])('is silent only when each place shows the error: one that shows it mounts %s', async (_order, places) => {
    expect(await failWith(...places)).toEqual({ noData: true });
    expect(await failWith({ meta: OWN }, { meta: OWN })).toEqual({ noData: true, showsOwnError: true });
  });

  it('does not count a place that does not read', async () => {
    expect(await failWith({}, { meta: FLAG, enabled: false })).toEqual({ noData: true });
    expect(await failWith({}, { meta: FLAG, enabled: () => false })).toEqual({ noData: true });
  });
});
