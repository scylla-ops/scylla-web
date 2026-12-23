<script lang="ts">
  import { can, Permission } from '@platform/authz';
  import { scyllaNavigate } from '@platform/context';
  import { createMutation, createQuery } from '@scylla/core-sdk';
  import { Button, DialogFooter } from '@scylla/ui/primitives';
  import { enter, ScyllaDialog, StableLabel, startStepAtTop, type IconChoice } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { createRevealHold } from '@scylla/ui/state';
  import type { TokenExpiry, TokenPreset } from '@shared/domain/structs/api-token.struct.ts';
  import {
    DEFAULT_EXPIRY,
    limitsOf,
    presetKeys,
    type ActionKey,
  } from '@shared/domain/structs/token-actions.struct.ts';
  import { tokenFormMessages } from '@shared/presentation/messages/token-form.messages.ts';
  import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { TokenForm } from '@shared/presentation/ui';
  import { projectQueries } from '@base/features/project';
  import type { JoinCode } from '@base/features/apps/domain/entities/app.entity.ts';
  import type { CiProvider } from '@base/features/apps/domain/entities/ci-identity.entity.ts';
  import { grantsOf } from '@base/features/apps/domain/structs/app-grants.struct.ts';
  import { ciRuleOf, type CiRefKind } from '@base/features/apps/domain/structs/ci-ref.struct.ts';
  import {
    appMutations,
    appQueries,
    hasJoined,
  } from '@base/features/apps/presentation/apps.queries.ts';
  import {
    credentialMutations,
    type ConnectionKind,
    type NewCredential,
    type ReadyApp,
  } from '@base/features/apps/presentation/app-credentials.queries.ts';
  import { runnerIconChange } from '@base/features/apps/presentation/presenters/runner-icon.presenter.ts';
  import StepBar from './StepBar.svelte';
  import CiForm from '../CiForm/CiForm.svelte';
  import RolesStep from './RolesStep.svelte';
  import ConnectionStep from './ConnectionStep.svelte';
  import KeyPairStep from './KeyPairStep.svelte';
  import ReadyStep from './ReadyStep.svelte';
  import { credentialsMessages as messages } from '@base/features/apps/presentation/messages/credentials.messages.ts';

  interface Props {
    open: boolean;
    setOpen: (open: boolean) => void;
    workspaceId: string;
    workspaceName: string;
  }

  let { open, setOpen, workspaceId, workspaceName }: Props = $props();

  const server: string = import.meta.env.VITE_API_URL || window.location.origin;

  const create = createMutation(() => credentialMutations.createApp(workspaceId));
  const renew = createMutation(() => appMutations.joinCode());
  const projects = createQuery(() => projectQueries.lookup(workspaceId));

  let step = $state(0);
  let name = $state('');
  let icon = $state<IconChoice>({ kind: 'default' });
  /** `SetAppIcon` is for the admins of the workspace: the others make an app with no icon. */
  const canSetIcon = $derived(can(Permission.SET_APP_ICON, { workspaceId }));
  let workspaceRole = $state('member');
  let projectRoles = $state<Record<string, string>>({});
  let kind = $state<ConnectionKind>('token');

  let tokenName = $state('');
  let expiry = $state<TokenExpiry>(DEFAULT_EXPIRY);
  let preset = $state<TokenPreset>('read_only');
  let keys = $state<ActionKey[]>(presetKeys('read_only'));
  let someProjects = $state(false);
  let projectIds = $state<string[]>([]);

  let provider = $state<CiProvider>('github');
  let repository = $state('');
  let refKind = $state<CiRefKind>('branch');
  let refValue = $state('main');

  let ready = $state<ReadyApp | null>(null);
  let joinCode = $state<JoinCode | null>(null);

  const watched = createQuery(() =>
    appQueries.waiting(
      ready && kind === 'keypair' ? ready.created.app.id : '',
      workspaceId,
      0,
    ),
  );
  const joined = $derived(hasJoined(watched.data, 0));

  const STEPS = $derived([
    t(messages.stepRoles),
    t(messages.stepConnection),
    t(messages.stepCredential),
  ]);
  const done = $derived(!!ready);
  const canSubmit = $derived(
    kind === 'token'
      ? !!tokenName.trim() && (!someProjects || projectIds.length > 0) &&
        (preset !== 'custom' || keys.length > 0)
      : kind === 'ci'
        ? !!repository.trim()
        : true,
  );

  const close = () => {
    setOpen(false);
    step = 0;
    name = '';
    icon = { kind: 'default' };
    workspaceRole = 'member';
    projectRoles = {};
    kind = 'token';
    tokenName = '';
    expiry = DEFAULT_EXPIRY;
    preset = 'read_only';
    keys = presetKeys('read_only');
    someProjects = false;
    projectIds = [];
    provider = 'github';
    repository = '';
    refKind = 'branch';
    refValue = 'main';
    ready = null;
    joinCode = null;
    create.reset();
  };

  const credential = (): NewCredential => {
    const limits = limitsOf(preset, keys, someProjects ? projectIds : []);
    if (kind === 'token') return { kind, input: { name: tokenName.trim(), expiry, limits } };
    if (kind === 'ci') {
      return {
        kind,
        input: {
          provider,
          issuer: '',
          repository: repository.trim(),
          ...ciRuleOf(provider, refKind, refValue),
          limits: { preset: 'full', actions: [], projectIds: [] },
        },
      };
    }
    return { kind };
  };

  /**
   * True from the click until the call ends. The pending state of the mutation comes later (after
   * the icon is read, and in a later task): a second click before it must not make a second app.
   */
  let sending = $state(false);
  const pending = $derived(sending || create.isPending);
  /** After the result shows: a second click of a double click must not close the dialog. */
  const hold = createRevealHold();

  const submit = async () => {
    if (sending) return;
    sending = true;
    try {
      const iconChange = canSetIcon ? await runnerIconChange(icon, undefined) : undefined;
      create.mutate(
        {
          name,
          grants: grantsOf(workspaceRole, projectRoles),
          credential: credential(),
          icon: iconChange,
        },
        {
          onSuccess: result => {
            ready = result;
            joinCode = result.created.joinCode;
            step = 2;
            hold.start();
          },
          onSettled: () => (sending = false),
        },
      );
    } catch (error) {
      sending = false;
      throw error;
    }
  };

  const next = () => {
    if (step === 0 && name.trim()) step = 1;
    else if (step === 1 && kind === 'keypair') void submit();
    else if (step === 1) step = 2;
  };

  const newCode = () => {
    if (!ready) return;
    renew.mutate(ready.created.app.id, { onSuccess: code => (joinCode = code) });
  };

  const openApp = () => {
    const id = ready?.created.app.id;
    close();
    if (id) scyllaNavigate.goToWorkspaceRoute(`/apps/${id}`);
  };

  /** The height of the tallest step at 1280 x 900, in rem: the dialog keeps it at each step. */
  const STABLE_REM = 35;

  /** The labels of the two buttons of the footer at each step: each button has the longest. */
  const backTexts = $derived([t(messages.close), t(messages.cancel), t(messages.back)]);
  const nextTexts = $derived([
    t(messages.openApp),
    t(messages.next),
    t(messages.createToken),
    t(messages.addIdentity),
  ]);
  const backText = $derived(t(done ? messages.close : step === 0 ? messages.cancel : messages.back));
  const nextText = $derived.by(() => {
    if (done) return t(messages.openApp);
    if (step < 2) return t(messages.next);
    return t(kind === 'token' ? messages.createToken : messages.addIdentity);
  });
  const nextDisabled = $derived.by(() => {
    if (done) return hold.active;
    if (step === 0) return !name.trim();
    if (step === 1) return pending;
    return !canSubmit || pending;
  });
</script>

<!-- The editor of the icon is a second screen: the dialog keeps its size. -->
<ScyllaDialog
  {open}
  onOpenChange={next => {
    if (!next) close();
  }}
  title={done && kind !== 'keypair' ? t(messages.readyTitle(name.trim())) : t(messages.addApp)}
  size="xl"
  dismissible="button"
  busy={pending || hold.active}
  screens
  stable={STABLE_REM}
>
  <StepBar labels={STEPS} current={done && kind !== 'keypair' ? 3 : step} />

  {#key `${step}-${done}`}
    <div in:enter {@attach startStepAtTop}>
      {#if step === 0}
        <RolesStep
          {workspaceId}
          {workspaceName}
          bind:name
          bind:icon
          {canSetIcon}
          bind:workspaceRole
          bind:projectRoles
        />
      {:else if step === 1}
        <ConnectionStep bind:kind />
      {:else if kind === 'keypair' && ready && joinCode}
        <KeyPairStep {joinCode} onNewCode={newCode} renewing={renew.isPending} {joined} />
      {:else if ready}
        <ReadyStep {ready} {workspaceId} {server} />
      {:else if kind === 'token'}
        <TokenForm
          bind:name={tokenName}
          bind:expiry
          bind:preset
          bind:keys
          bind:someProjects
          bind:projectIds
          projects={projects.data?.items}
          projectsFailure={titledLoadFailureOf(projects, tokenFormMessages.projectsLoadError)}
          hint={t(messages.limitsHint)}
          idPrefix="app-token"
        />
      {:else}
        <CiForm bind:provider bind:repository bind:refKind bind:refValue {server} />
      {/if}
    </div>
  {/key}

  <!-- The same two buttons at each step, with the labels of the step in one width: they stay
       under the pointer. Cancel and Close close the dialog; Back goes to the step before. -->
  <DialogFooter note={t(messages.stepOf(Math.min(step + 1, 3)))}>
    <!-- Off while the call that makes the app runs: a close then loses the secret of a token
         that exists. -->
    <Button
      variant="outline"
      data-dialog-dismiss={done || step === 0 ? '' : undefined}
      onclick={done || step === 0 ? close : () => (step -= 1)}
      disabled={pending || hold.active}
    >
      <StableLabel text={backText} reserve={backTexts} />
    </Button>
    <Button onclick={done ? openApp : step === 2 ? submit : next} disabled={nextDisabled}>
      <StableLabel text={nextText} reserve={nextTexts} />
    </Button>
  </DialogFooter>
</ScyllaDialog>
