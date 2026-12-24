import { ScyllaError } from '@shared/utils/scylla-error.ts';

/** The refusals of a form (`SECRET_NAME_IN_USE`), each with the field that shows it. */
type FieldOfReason<TId extends string> = Readonly<Record<string, TId>>;

const reasonOf = (error: unknown): string | undefined =>
  error ? ScyllaError.from(error).reason : undefined;

/** Whether the server refused the call for this reason, for a form that is not a `ScyllaForm`. */
export const isRefused = (error: unknown, reason: string): boolean => reasonOf(error) === reason;

/** The `meta` of a mutation whose form shows these refusals under a field: no toast repeats them. */
export const refusedInField = (fields: FieldOfReason<string>) => ({
  showsOwnError: (error: unknown): boolean => (reasonOf(error) ?? '') in fields,
});

/** The `errors` of a `ScyllaForm`, from the error of its mutation. */
export const fieldErrorsOf = <TId extends string>(
  error: unknown,
  fields: FieldOfReason<TId>,
): Partial<Record<TId, string>> => {
  const field = fields[reasonOf(error) ?? ''];
  if (!field) return {};
  return { [field]: ScyllaError.from(error).userMessage() } as Partial<Record<TId, string>>;
};
