// @vitest-environment node
import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { onlineManager, QueryClient, QueryObserver } from '@tanstack/query-core';
import { isRetrying } from '../retrying.ts';

let client: QueryClient;
const unsubscribes: (() => void)[] = [];

beforeEach(() => {
  client = new QueryClient();
});

afterEach(() => {
  for (const unsubscribe of unsubscribes.splice(0)) unsubscribe();
  client.clear();
  onlineManager.setOnline(true);
});

const deferred = () => {
  let resolve!: (value: string) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<string>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

/** A real observer on a query whose answers the test gives, one call at a time. */
const observe = () => {
  const calls: ReturnType<typeof deferred>[] = [];
  const observer = new QueryObserver<string, Error>(client, {
    queryKey: ['retrying'],
    queryFn: () => {
      const call = deferred();
      calls.push(call);
      return call.promise;
    },
    retry: false,
  });
  unsubscribes.push(observer.subscribe(() => {}));
  return { observer, calls, result: () => observer.getCurrentResult() };
};

const settle = () => new Promise(resolve => setTimeout(resolve, 0));

describe('isRetrying', () => {
  it('pins the fact: a fetch with no data after a failure goes back to pending, with no error', async () => {
    const { observer, calls, result } = observe();
    calls[0].reject(new Error('down'));
    await settle();
    expect(result().status).toBe('error');

    void observer.refetch();

    expect(result().status).toBe('pending');
    expect(result().error).toBeNull();
    expect(result().isError).toBe(false);
  });

  it('is false at the first load', () => {
    const { result } = observe();

    expect(result().fetchStatus).toBe('fetching');
    expect(isRetrying(result())).toBe(false);
  });

  it('is true while a query fetches again after a failure with no data, then false when it settles', async () => {
    const { observer, calls, result } = observe();
    calls[0].reject(new Error('down'));
    await settle();
    expect(isRetrying(result())).toBe(false);

    void observer.refetch();
    expect(isRetrying(result())).toBe(true);

    calls[1].reject(new Error('still down'));
    await settle();
    expect(isRetrying(result())).toBe(false);
    expect(result().isError).toBe(true);
  });

  it('is true while a query fetches again after a failure with data', async () => {
    const { observer, calls, result } = observe();
    calls[0].resolve('rows');
    await settle();
    void observer.refetch();
    calls[1].reject(new Error('down'));
    await settle();
    expect(result().isError).toBe(true);

    void observer.refetch();

    expect(result().data).toBe('rows');
    expect(isRetrying(result())).toBe(true);
  });

  it('is false for a new observer on a query that is in error in the cache: a new visit is a new load', async () => {
    const first = observe();
    first.calls[0].reject(new Error('down'));
    await settle();
    for (const unsubscribe of unsubscribes.splice(0)) unsubscribe();

    const second = observe();

    expect(second.result().fetchStatus).toBe('fetching');
    expect(isRetrying(second.result())).toBe(false);
  });

  it('is true while the retry waits for the network', async () => {
    const { observer, calls, result } = observe();
    calls[0].reject(new Error('down'));
    await settle();
    onlineManager.setOnline(false);

    void observer.refetch();

    expect(result().fetchStatus).toBe('paused');
    expect(isRetrying(result())).toBe(true);
  });
});
