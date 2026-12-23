<script lang="ts">
  import { createMutation, createQuery } from '@scylla/core-sdk';
  import { ScyllaDialog, StableLabel, startStepAtTop } from '@scylla/ui';
  import { Button, DialogFooter } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { createRevealHold } from '@scylla/ui/state';
  import {
    httpExample,
    type CreatedToken,
    type TokenExpiry,
    type TokenPreset,
  } from '@shared/domain/structs/api-token.struct.ts';
  import {
    DEFAULT_EXPIRY,
    limitsOf,
    presetKeys,
    type ActionKey,
  } from '@shared/domain/structs/token-actions.struct.ts';
  import { tokenFormMessages } from '@shared/presentation/messages/token-form.messages.ts';
  import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { CopyBox, TokenForm } from '@shared/presentation/ui';
  import { formatDay } from '@shared/utils/date-utils.ts';
  import { projectQueries } from '@base/features/project';
  import { personalTokenMutations } from '@base/features/user/presentation/personal-tokens.queries.ts';
  import { personalTokensMessages as messages } from '@base/features/user/presentation/messages/personal-tokens.messages.ts';

  interface Props {
    open: boolean;
    setOpen: (open: boolean) => void;
    /** Empty on the page with no workspace: no project to choose, and no call to show. */
    workspaceId: string;
  }

  let { open, setOpen, workspaceId }: Props = $props();

  const server: string = import.meta.env.VITE_API_URL || window.location.origin;

  const create = createMutation(() => personalTokenMutations.create());
  const projects = createQuery(() => projectQueries.lookup(workspaceId));

  let name = $state('');
  let expiry = $state<TokenExpiry>(DEFAULT_EXPIRY);
  let preset = $state<TokenPreset>('read_only');
  let keys = $state<ActionKey[]>(presetKeys('read_only'));
  let someProjects = $state(false);
  let projectIds = $state<string[]>([]);
  let ready = $state<CreatedToken | null>(null);

  const canSubmit = $derived(
    !!name.trim() &&
      (!someProjects || projectIds.length > 0) &&
      (preset !== 'custom' || keys.length > 0),
  );

  const reset = () => {
    name = '';
    expiry = DEFAULT_EXPIRY;
    preset = 'read_only';
    keys = presetKeys('read_only');
    someProjects = false;
    projectIds = [];
    ready = null;
  };

  const close = () => {
    setOpen(false);
    reset();
  };

  /** The height of the tallest state at 1280 x 900, in rem: the dialog keeps it in each state. */
  const STABLE_REM = 33;

  /** The main action and the lone Close that replaces it have one width: neither moves. */
  const mainTexts = $derived([t(messages.create), t(messages.close)]);

  /**
   * True from the click until the call ends. The pending state of the mutation comes in a later
   * task: a second click before it must not make a second token.
   */
  let sending = $state(false);
  const pending = $derived(sending || create.isPending);
  /** After the secret shows: a second click of a double click must not close the dialog. */
  const hold = createRevealHold();

  const submit = () => {
    if (sending) return;
    sending = true;
    create.mutate(
      {
        name: name.trim(),
        expiry,
        limits: limitsOf(preset, keys, someProjects ? projectIds : []),
      },
      {
        onSuccess: created => {
          ready = created;
          hold.start();
        },
        onSettled: () => (sending = false),
      },
    );
  };
</script>

<ScyllaDialog
  {open}
  onOpenChange={next => {
    if (next) setOpen(true);
    else close();
  }}
  title={t(ready ? messages.readyTitle : messages.dialogTitle)}
  size="xl"
  dismissible="button"
  busy={pending || hold.active}
  stable={STABLE_REM}
>
  {#if ready}
    <div class="flex flex-col gap-4" {@attach startStepAtTop}>
      <div class="flex flex-col gap-2">
        <span class="flex items-center gap-2 text-sm font-medium">
          {t(messages.personalToken)}
          <span class="rounded-full border px-2 py-0.5 text-xs font-normal">
            {t(messages.shownOnce)}
          </span>
        </span>
        <CopyBox value={ready.secret} copyToast={t(messages.copied)} focusOnMount />
        <p class="text-xs text-muted-foreground">
          {t(messages.copyNow(formatDay(ready.token.expiresAt)))}
        </p>
      </div>
      {#if workspaceId}
        <div class="flex flex-col gap-2">
          <span class="text-sm">{t(messages.callApi)}</span>
          <CopyBox
            value={httpExample(server, workspaceId)}
            layout="lines"
            copyToast={t(messages.copied)}
          />
        </div>
      {/if}
    </div>
  {:else}
    <TokenForm
      bind:name
      bind:expiry
      bind:preset
      bind:keys
      bind:someProjects
      bind:projectIds
      projects={workspaceId ? projects.data?.items : []}
      projectsFailure={titledLoadFailureOf(projects, tokenFormMessages.projectsLoadError)}
      hint={t(messages.limitsHint)}
      idPrefix="personal-token"
    />
  {/if}
  <!-- A child of the dialog, so it stays at the bottom of the stable column. -->
  <DialogFooter note={t(messages.stepOf(ready ? 2 : 1))}>
    {#if !ready}
      <!-- Off while the call runs: a close then loses the secret of a token that exists. -->
      <Button
        type="button"
        variant="outline"
        data-dialog-dismiss
        disabled={pending}
        onclick={close}
      >
        {t(messages.cancel)}
      </Button>
    {/if}
    <!-- Alone, Close is at the right edge with the width of Create that it replaces: the
         transparent border gives Create the 1 px border of an outline button. -->
    <Button
      type="button"
      variant={ready ? 'outline' : 'default'}
      class={ready ? undefined : 'border border-transparent'}
      data-dialog-dismiss={ready ? '' : undefined}
      disabled={ready ? hold.active : !canSubmit || pending}
      onclick={ready ? close : submit}
    >
      <StableLabel text={t(ready ? messages.close : messages.create)} reserve={mainTexts} />
    </Button>
  </DialogFooter>
</ScyllaDialog>
