import { createAppQueryClient } from '@scylla/core';
import { setQueryClient, type QueryErrorHandler } from '@scylla/core-sdk';

/**
 * The cache of the app, with its rules for the errors, and no retry. For a test of what a page reports
 * when a read fails: `withQueryClient` has a plain cache, which reports nothing. Restore it after the test.
 */
export const withAppQueryClient = (handler: QueryErrorHandler): (() => void) => {
  const queryClient = createAppQueryClient([handler], [() => false]);
  setQueryClient(queryClient);
  return () => {
    queryClient.clear();
    setQueryClient(null);
  };
};
