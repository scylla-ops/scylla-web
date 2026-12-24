import { createMutation, getQueryClient, type CreateMutationOptions } from '@scylla/core-sdk';
import type { FeatureSelectionOptions } from '@scylla/ui/state';
import { ScyllaError } from '@shared/utils/scylla-error.ts';

/**
 * The bulk delete of a list, for `createFeatureSelection`. `remove`: the mutation that deletes one
 * item. No refusal gets its own toast: the header shows one message, with the counts and the reasons.
 * The page reads its data again at the end, also after refusals: an item that changed or that another
 * person deleted is then up to date.
 * Call it during component initialisation.
 */
export const createBulkDelete = <TData, TContext>(
  remove: () => CreateMutationOptions<TData, Error, string, TContext>,
): Required<FeatureSelectionOptions> => {
  const mutation = createMutation(() => ({ ...remove(), meta: { showsOwnError: true } }));
  return {
    deleteItem: id => mutation.mutateAsync(id),
    reasonOf: error => ScyllaError.from(error).mutationMessage(),
    onDeleteEnd: () => void getQueryClient().invalidateQueries(),
  };
};
