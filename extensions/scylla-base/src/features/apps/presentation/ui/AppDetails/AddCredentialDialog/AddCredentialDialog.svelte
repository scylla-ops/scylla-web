<script lang="ts">
  import { ScyllaDialog } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { createRevealHold } from '@scylla/ui/state';
  import type { AppEntity } from '@base/features/apps/domain/entities/app.entity.ts';
  import { appPageMessages as messages } from '@base/features/apps/presentation/messages/app-page.messages.ts';
  import AddCredentialForm from './AddCredentialForm.svelte';

  interface Props {
    open: boolean;
    setOpen: (open: boolean) => void;
    app: AppEntity;
    workspaceId: string;
    /** The keys of the app now: a new one shows that a server joined. */
    keysBefore: number;
  }

  let { open, setOpen, app, workspaceId, keysBefore }: Props = $props();

  /** The height of the tallest state at 1280 x 900, in rem: the dialog keeps it in each state. */
  const STABLE_REM = 33;

  /** True while the form makes a credential: the dialog stays open until the call ends. */
  let busy = $state(false);
  /** After the result shows: a second click of a double click must not close the dialog. */
  const hold = createRevealHold();
</script>

<!-- The owner keeps it mounted and drives `open`: the exit motion plays, and the form starts again
     at each opening, with the keys of that moment. -->
<ScyllaDialog
  {open}
  onOpenChange={next => {
    if (!next) setOpen(false);
  }}
  title={t(messages.addCredential)}
  size="xl"
  dismissible="button"
  busy={busy || hold.active}
  stable={STABLE_REM}
>
  <AddCredentialForm
    {app}
    {workspaceId}
    {keysBefore}
    bind:busy
    {hold}
    onClose={() => setOpen(false)}
  />
</ScyllaDialog>
