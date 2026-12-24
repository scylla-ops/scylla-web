<script lang="ts">
  import MailIcon from '@lucide/svelte/icons/mail';
  import Loader2Icon from '@lucide/svelte/icons/loader-2';
  import MailPlusIcon from '@lucide/svelte/icons/mail-plus';
  import SendIcon from '@lucide/svelte/icons/send';
  import Trash2Icon from '@lucide/svelte/icons/trash-2';
  import { createMutation, createQuery } from '@scylla/core-sdk';
  import { can, Permission } from '@platform/authz';
  import {
    AddRow,
    ConfirmOperationAlertDialog,
    EmptyState,
    ErrorState,
    IconButton,
    MORPH_BOX_CLASS,
    RowActions,
    enter,
    exit,
    fold,
    morphHeight,
    reflow,
    unfold,
  } from '@scylla/ui';
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    DropdownMenuItem,
    Skeleton,
  } from '@scylla/ui/primitives';
  import { createDialogTarget } from '@scylla/ui/state';
  import { t } from '@scylla/ui/i18n';
  import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { accessQueries, roleLabel, workspaceRef } from '@base/features/access';
  import { identityKindOf, IdentityAvatar } from '@shared/presentation/ui';
  import { formatDateTime } from '@shared/utils/date-utils.ts';
  import {
    invitationMutations,
    invitationQueries,
  } from '@base/features/invitation/presentation/invitation.queries.ts';
  import type { InvitationEntity } from '@base/features/invitation/domain/entities/invitation.entity.ts';
  import { invitationMessages } from '@base/features/invitation/presentation/messages/invitation.messages.ts';

  interface Props {
    workspaceId: string;
    /** Opens the dialog of the page that invites people. Unset: the empty card has no action. */
    onInvite?: () => void;
  }

  let { workspaceId, onInvite }: Props = $props();

  /** `list_invitations` needs the same right as a grant: the admins of the workspace. */
  const canManage = $derived(can(Permission.ADD_WORKSPACE_MEMBER, { workspaceId: workspaceId }));

  const invitations = createQuery(() => invitationQueries.list(workspaceId));
  const failure = $derived(titledLoadFailureOf(invitations, invitationMessages.loadError));
  // The page of the members reads the same list: the inviter of each row comes from its cache,
  // with no second read when this card mounts.
  const members = createQuery(() => ({
    ...accessQueries.members(workspaceRef(workspaceId), { enabled: canManage }),
    refetchOnMount: false,
  }));
  const inviterOf = (actorId: string) => {
    const member = members.data?.find(item => item.actorId === actorId);
    if (!member) return undefined;
    return {
      name: member.displayName,
      kind: identityKindOf(member),
      profile: {
        displayName: member.displayName,
        username: member.handle,
        avatarUrl: member.avatarUrl,
        avatarColor: member.avatarColor,
        avatarGlyph: member.avatarGlyph,
      },
    };
  };
  const resend = createMutation(() => invitationMutations.resend());
  const revoke = createMutation(() => invitationMutations.revoke());
  const revoking = createDialogTarget<InvitationEntity>();

  const isSending = (invitationId: string) =>
    resend.isPending && resend.variables?.invitationId === invitationId;
</script>

{#if canManage}
  <Card>
    <CardHeader>
      <CardTitle><h2>{t(invitationMessages.pending)}</h2></CardTitle>
      <CardDescription>{t(invitationMessages.pendingDescription)}</CardDescription>
    </CardHeader>
    <!-- The skeleton, the states and the list take the place of each other in one box, which
      moves its height once: the parts below the card move once. -->
    <CardContent class={MORPH_BOX_CLASS} {@attach morphHeight}>
      {#if invitations.isPending && !failure}
        <!-- The rows of the list: 36 px of text and the padding of a row. -->
        <div class="flex flex-col" role="status" aria-busy="true" out:exit>
          {#each { length: 2 }, index (index)}
            <div class="py-2"><Skeleton class="h-9 w-full rounded-lg" /></div>
          {/each}
        </div>
      {:else if failure}
        <div out:exit>
          <ErrorState size="compact" {...failure} />
        </div>
      {:else if (invitations.data ?? []).length === 0}
        <div out:exit>
          <EmptyState
            size="compact"
            icon={MailPlusIcon}
            title={t(invitationMessages.noPending)}
            description={t(invitationMessages.noPendingHint)}
            action={onInvite
              ? { label: t(invitationMessages.invite), icon: MailIcon, onSelect: onInvite }
              : undefined}
          />
        </div>
      {:else}
        <div in:enter out:exit>
          <ul
            class="flex flex-col divide-y"
            aria-label={t(invitationMessages.pending)}
          >
            {#each invitations.data ?? [] as invitation (invitation.id)}
              {@const inviter = inviterOf(invitation.invitedBy)}
              {@const details = [
                roleLabel(invitation.role),
                t(invitationMessages.expires(formatDateTime(invitation.expiresAt))),
                ...(inviter ? [t(invitationMessages.invitedBy(inviter.name))] : []),
              ].join(' · ')}
              <li class="flex items-center gap-3 py-2" in:unfold out:fold animate:reflow>
                <!-- Who sent it, as in the list of the members. A member that left: no avatar. -->
                <span data-part="inviter" class="flex size-6 shrink-0 items-center justify-center">
                  {#if inviter}
                    <span class="flex" data-hint={t(invitationMessages.invitedBy(inviter.name))} in:enter>
                      <IdentityAvatar profile={inviter.profile} kind={inviter.kind} size={24} />
                    </span>
                  {/if}
                </span>
                <div class="min-w-0 flex-1">
                  <p class="truncate text-sm font-medium" data-hint={invitation.email}>
                    {invitation.email}
                  </p>
                  <p class="truncate text-xs text-muted-foreground" data-hint={details}>{details}</p>
                </div>
                <RowActions name={invitation.email}>
                  {#snippet primary()}
                    {@const sending = isSending(invitation.id)}
                    <IconButton
                      icon={sending ? Loader2Icon : SendIcon}
                      iconClass={sending ? 'animate-spin' : undefined}
                      tooltip={t(invitationMessages.resend)}
                      label={`${t(invitationMessages.resend)} ${invitation.email}`}
                      busy={sending}
                      disabled={resend.isPending}
                      onclick={() => resend.mutate({ workspaceId, invitationId: invitation.id })}
                    />
                  {/snippet}
                  <DropdownMenuItem variant="destructive" onSelect={() => revoking.open(invitation)}>
                    <Trash2Icon />
                    {t(invitationMessages.revoke)}
                  </DropdownMenuItem>
                </RowActions>
              </li>
            {/each}
          </ul>
          <AddRow
            label={t(invitationMessages.invite)}
            icon={MailIcon}
            shown={!!onInvite}
            onclick={onInvite}
          />
        </div>
      {/if}
    </CardContent>
  </Card>

  <ConfirmOperationAlertDialog
    open={!!revoking.current}
    onOpenChange={open => {
      if (!open) revoking.close();
    }}
    title={t(invitationMessages.revokeTitle(revoking.shown?.email ?? ''))}
    description={t(invitationMessages.revokeBody)}
    continueLabel={t(invitationMessages.revoke)}
    isLoading={revoke.isPending}
    onContinue={() => {
      if (revoking.current)
        revoke.mutate(
          { workspaceId, invitationId: revoking.current.id },
          { onSuccess: revoking.close },
        );
    }}
  />
{/if}
