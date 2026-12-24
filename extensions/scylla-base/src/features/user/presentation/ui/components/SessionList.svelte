<script lang="ts">
  import { enter, ErrorState, exit, MORPH_BOX_CLASS, morphHeight } from '@scylla/ui';
  import { Separator, Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { createNow } from '@scylla/ui/state';
  import type { LoadFailure } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import type {
    UserSessionEntity,
  } from '@base/features/user/domain/entities/user-session.entity.ts';
  import SessionRow from './SessionRow/SessionRow.svelte';
  import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';

  interface Props {
    /** `undefined` until they load. */
    sessions: UserSessionEntity[] | undefined;
    failure?: LoadFailure;
    canRevoke: boolean;
    /** True while a revocation runs. */
    isRevoking?: boolean;
    onRevoke: (sessionId: string) => void;
  }

  let {
    sessions,
    failure,
    canRevoke,
    isRevoking = false,
    onRevoke,
  }: Props = $props();

  /** Moves "Active now" to "Last active" while the page stays open. */
  const now = createNow(() => !!sessions?.length, 60_000);
</script>

<div class={MORPH_BOX_CLASS} {@attach morphHeight}>
  {#if failure}
    <div out:exit><ErrorState size="compact" {...failure} /></div>
  {:else if !sessions}
    <div out:exit><Skeleton class="h-24 w-full rounded-lg" /></div>
  {:else if sessions.length === 0}
    <p class="text-sm text-muted-foreground" in:enter out:exit>{t(userMessages.noSessions)}</p>
  {:else}
    <ul class="flex flex-col" in:enter out:exit>
      {#each sessions as session, index (session.id)}
        <li>
          {#if index > 0}
            <Separator />
          {/if}
          <SessionRow
            {session}
            now={now.value}
            {canRevoke}
            disabled={isRevoking}
            {onRevoke}
          />
        </li>
      {/each}
    </ul>
  {/if}
</div>
