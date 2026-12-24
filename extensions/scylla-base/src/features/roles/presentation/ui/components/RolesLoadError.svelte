<script lang="ts">
  import { ErrorState } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { errorTextOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { ScyllaError } from '@shared/utils/scylla-error.ts';
  import { rolesMessages } from '../../messages/roles.messages.ts';

  interface Props {
    error: unknown;
    onRetry: () => void;
    /** The new try runs: "Try again" is busy, and the trace of the failure stays. */
    retrying?: boolean;
  }

  let { error, onRetry, retrying = false }: Props = $props();

  // `error` is `null` while the new try runs: the trace of the failure stays until it settles.
  let held: string | undefined;
  const trace = $derived.by(() => {
    if (!retrying || held === undefined) held = ScyllaError.from(error).trace();
    return held;
  });
</script>

<ErrorState
  title={t(rolesMessages.loadError)}
  message={errorTextOf(error)}
  {onRetry}
  {retrying}
>
  <code class="rounded bg-muted px-2 py-1 font-mono text-xs text-muted-foreground">
    {trace}
  </code>
</ErrorState>
