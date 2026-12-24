<script lang="ts">
  import XIcon from '@lucide/svelte/icons/x';
  import { IconButton } from '@scylla/ui';
  import { Badge } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import IdentityAvatar from '../IdentityAvatar/IdentityAvatar.svelte';
  import {
    removeIdentity,
    userIdentityMessages,
  } from '@shared/presentation/messages/user-identity.messages.ts';
  import {
    identityKindLabel,
    identitySecondaryLine,
    userName,
    type IdentityKind,
    type MissingUser,
    type UserIdentityProfile,
  } from '@shared/presentation/presenters/user-identity.presenter.ts';

  interface Props {
    /** `undefined`: a missing actor, named after `missing`. */
    profile: UserIdentityProfile | undefined;
    kind?: IdentityKind;
    /** The person who reads the page. */
    self?: boolean;
    missing?: MissingUser;
    /**
     * `mention`: in a sentence. `chip`: a picked actor. `cell`: one short line, for a small list
     * or an option. `row`: the avatar and two lines, for a table. A
     * long name takes two lines there: a row can grow, and a cut name does not tell who it is.
     */
    format?: 'mention' | 'chip' | 'cell' | 'row';
    /** A `chip` with a remove button. */
    onRemove?: () => void;
    class?: string;
  }

  let {
    profile,
    kind = 'person',
    self = false,
    missing = 'deleted',
    format = 'row',
    onRemove,
    class: className,
  }: Props = $props();

  const name = $derived(userName(profile, missing));
  const isSelf = $derived(!!profile && kind === 'person' && self);
  /** In a sentence or a chip, the reader is "You". */
  const shortName = $derived(isSelf ? t(userIdentityMessages.you) : name);
  const secondary = $derived(profile ? identitySecondaryLine(profile, kind) : undefined);
  const kindLabel = $derived(profile ? identityKindLabel(kind) : undefined);
  const nameLook = $derived(profile ? 'font-semibold' : 'italic text-muted-foreground');
  const missingLook = $derived(!profile && 'font-normal italic text-muted-foreground');
</script>

{#snippet nameText(size: string, wraps = false)}
  <span
    class={cn('min-w-0', wraps ? 'line-clamp-2 [overflow-wrap:anywhere] whitespace-normal' : 'truncate', size, nameLook)}
    data-hint={name}>{name}</span>
  {#if isSelf}
    <Badge>{t(userIdentityMessages.you)}</Badge>
  {/if}
{/snippet}

{#if format === 'mention'}
  <span class={cn('inline-flex max-w-full min-w-0 items-center gap-1.5 align-bottom', className)}>
    <IdentityAvatar {profile} {kind} {self} size={16} />
    <span class={cn('truncate text-sm font-medium', missingLook)} data-hint={name}>{shortName}</span>
  </span>
{:else if format === 'chip'}
  <span
    class={cn(
      'inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full border bg-card py-[3px] pl-[3px] text-xs font-medium',
      onRemove ? 'pr-1.5' : 'pr-2',
      className,
    )}
  >
    <IdentityAvatar {profile} {kind} {self} size={16} />
    <span class={cn('truncate', missingLook)} data-hint={name}>{shortName}</span>
    {#if onRemove}
      <IconButton
        icon={XIcon}
        tooltip={t(removeIdentity(shortName))}
        onclick={onRemove}
        class="-mx-1.5 -my-1 size-6"
        iconClass="size-3"
      />
    {/if}
  </span>
{:else if format === 'cell'}
  <span class={cn('flex min-w-0 items-center gap-2', className)}>
    <IdentityAvatar {profile} {kind} {self} size={24} />
    {@render nameText('text-sm')}
    {#if kindLabel}
      <span class="shrink-0 text-xs text-muted-foreground">{kindLabel}</span>
    {/if}
  </span>
{:else}
  <span class={cn('flex min-w-0 items-center gap-3', className)}>
    <IdentityAvatar {profile} {kind} {self} />
    <span class="flex min-w-0 flex-col gap-0.5 text-left">
      <span class="flex min-w-0 items-center gap-1.5">
        {@render nameText('text-sm leading-tight', true)}
      </span>
      {#if secondary}
        <span class="truncate text-xs leading-tight text-muted-foreground" data-hint={secondary}>
          {secondary}
        </span>
      {/if}
    </span>
  </span>
{/if}
