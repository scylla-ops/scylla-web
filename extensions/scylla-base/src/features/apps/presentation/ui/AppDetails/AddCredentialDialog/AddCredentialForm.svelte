<script lang="ts">
  import { createMutation, createQuery } from '@scylla/core-sdk';
  import { StableLabel, startStepAtTop } from '@scylla/ui';
  import { Button, DialogFooter } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import type { RevealHold } from '@scylla/ui/state';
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
  import type { AppEntity, JoinCode } from '@base/features/apps/domain/entities/app.entity.ts';
  import type { CiProvider } from '@base/features/apps/domain/entities/ci-identity.entity.ts';
  import { ciRuleOf, type CiRefKind } from '@base/features/apps/domain/structs/ci-ref.struct.ts';
  import { appMutations, appQueries, hasJoined } from '@base/features/apps/presentation/apps.queries.ts';
  import {
    credentialMutations,
    type ConnectionKind,
    type ReadyApp,
  } from '@base/features/apps/presentation/app-credentials.queries.ts';
  import CiForm from '@base/features/apps/presentation/ui/components/CiForm/CiForm.svelte';
  import ConnectionStep from '@base/features/apps/presentation/ui/components/AddAppDialog/ConnectionStep.svelte';
  import KeyPairStep from '@base/features/apps/presentation/ui/components/AddAppDialog/KeyPairStep.svelte';
  import ReadyStep from '@base/features/apps/presentation/ui/components/AddAppDialog/ReadyStep.svelte';
  import { credentialsMessages } from '@base/features/apps/presentation/messages/credentials.messages.ts';

  interface Props {
    app: AppEntity;
    workspaceId: string;
    /** The keys of the app at the opening: a new one shows that a server joined. */
    keysBefore: number;
    /**
     * True from the click until the call ends: the dialog then stays open, and a second click in
     * that time does nothing (the pending state of a mutation comes in a later task).
     */
    busy?: boolean;
    /** Started when the result shows: Close stays off for the time of a double click. */
    hold: RevealHold;
    onClose: () => void;
  }

  let {
    app,
    workspaceId,
    keysBefore,
    busy = $bindable(false),
    hold,
    onClose: close,
  }: Props = $props();

  const server: string = import.meta.env.VITE_API_URL || window.location.origin;

  const createToken = createMutation(() => credentialMutations.createToken(app.id));
  const addIdentity = createMutation(() => credentialMutations.addCiIdentity(app.id));
  const renew = createMutation(() => appMutations.joinCode());
  const projects = createQuery(() => projectQueries.lookup(workspaceId));

  let chosen = $state(false);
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
  // svelte-ignore state_referenced_locally
  const baseline = keysBefore;

  const watched = createQuery(() =>
    appQueries.waiting(joinCode ? app.id : '', workspaceId, baseline),
  );
  const joined = $derived(hasJoined(watched.data, baseline));

  const running = $derived(
    busy || createToken.isPending || addIdentity.isPending || renew.isPending,
  );
  const settled = () => (busy = false);
  const canSubmit = $derived(
    kind === 'token'
      ? !!tokenName.trim() && (!someProjects || projectIds.length > 0) &&
        (preset !== 'custom' || keys.length > 0)
      : !!repository.trim(),
  );

  /** The result, or the join code of a key pair: Close is the one button left. */
  const lone = $derived(!!ready || (chosen && kind === 'keypair'));
  const mainText = $derived.by(() => {
    if (lone) return t(credentialsMessages.close);
    if (!chosen) return t(credentialsMessages.next);
    return t(kind === 'token' ? credentialsMessages.createToken : credentialsMessages.addIdentity);
  });

  /** The labels of the two buttons at each step: each button has the longest, so none moves. */
  const backTexts = $derived([t(credentialsMessages.cancel), t(credentialsMessages.back)]);
  const nextTexts = $derived([
    t(credentialsMessages.next),
    t(credentialsMessages.createToken),
    t(credentialsMessages.addIdentity),
    t(credentialsMessages.close),
  ]);

  const readyWith = (patch: Partial<ReadyApp>): ReadyApp => ({
    created: { app, joinCode: { code: '', expiresAt: '' }, accessGranted: true },
    rolesGranted: true,
    ...patch,
  });

  const next = () => {
    if (busy) return;
    if (kind === 'keypair') {
      busy = true;
      renew.mutate(app.id, {
        onSuccess: code => {
          joinCode = code;
          chosen = true;
        },
        onSettled: settled,
      });
      return;
    }
    chosen = true;
  };

  const submit = () => {
    if (busy) return;
    busy = true;
    if (kind === 'token') {
      createToken.mutate(
        { name: tokenName.trim(), expiry, limits: limitsOf(preset, keys, someProjects ? projectIds : []) },
        {
          onSuccess: token => {
            ready = readyWith({ token });
            hold.start();
          },
          onSettled: settled,
        },
      );
      return;
    }
    addIdentity.mutate(
      {
        provider,
        issuer: '',
        repository: repository.trim(),
        ...ciRuleOf(provider, refKind, refValue),
        limits: { preset: 'full', actions: [], projectIds: [] },
      },
      {
        onSuccess: identity => {
          ready = readyWith({ identity });
          hold.start();
        },
        onSettled: settled,
      },
    );
  };
</script>

<!-- Made again at each step: the new step starts at the top of the body. `contents`: the steps
     stay children of the column of the dialog. -->
{#key `${chosen}-${!!ready}-${!!joinCode}`}
  <div class="contents" {@attach startStepAtTop}>
    {#if ready}
      <ReadyStep {ready} {workspaceId} {server} />
    {:else if !chosen}
      <ConnectionStep bind:kind />
    {:else if kind === 'keypair' && joinCode}
      <KeyPairStep
        {joinCode}
        onNewCode={() => {
          if (busy) return;
          busy = true;
          renew.mutate(app.id, { onSuccess: code => (joinCode = code), onSettled: settled });
        }}
        renewing={renew.isPending}
        {joined}
      />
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
        hint={t(credentialsMessages.limitsHint)}
        idPrefix="credential-token"
      />
    {:else}
      <CiForm bind:provider bind:repository bind:refKind bind:refValue {server} />
    {/if}
  </div>
{/key}

<!-- A child of the dialog, so it stays at the bottom of the stable column. The same buttons in
     each state, with the labels of the state in one width: they stay under the pointer. -->
<DialogFooter>
  {#if !lone}
    <!-- Off while a call runs: a close then loses the secret of a token that exists. -->
    <Button
      variant="outline"
      data-dialog-dismiss={chosen ? undefined : ''}
      onclick={chosen ? () => (chosen = false) : close}
      disabled={running}
    >
      <StableLabel
        text={t(chosen ? credentialsMessages.back : credentialsMessages.cancel)}
        reserve={backTexts}
      />
    </Button>
  {/if}
  <!-- Alone, Close is at the right edge with the width of the main action that it replaces: the
       transparent border gives the main action the 1 px border of an outline button. -->
  <Button
    variant={lone ? 'outline' : 'default'}
    class={lone ? undefined : 'border border-transparent'}
    data-dialog-dismiss={lone ? '' : undefined}
    onclick={lone ? close : chosen ? submit : next}
    disabled={lone ? hold.active : running || (chosen && !canSubmit)}
  >
    <StableLabel text={mainText} reserve={nextTexts} />
  </Button>
</DialogFooter>
