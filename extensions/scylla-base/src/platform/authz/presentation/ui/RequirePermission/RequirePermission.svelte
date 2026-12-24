<script lang="ts">
  import type { Snippet } from 'svelte';
  import Loader2Icon from '@lucide/svelte/icons/loader-2';
  import type { Permission } from '@platform/authz/domain/structs/permission.struct.ts';
  import type {
    PermissionTarget,
  } from '@platform/authz/domain/structs/effective-permissions.struct.ts';
  import {
    authorizationReady,
    authorizationSettled,
    can,
  } from '@platform/authz/presentation/authorization.ts';
  import PermissionDenied from '../PermissionDenied/PermissionDenied.svelte';

  interface Props {
    permission: Permission;
    target?: PermissionTarget;
    message?: string;
    children: Snippet;
  }

  let { permission, target, message, children }: Props = $props();

  const allowed = $derived(authorizationReady() && can(permission, target));
  const settled = $derived(authorizationSettled());
</script>

{#if allowed}
  {@render children()}
{:else if !settled}
  <div class="flex h-full w-full items-center justify-center py-16">
    <Loader2Icon role="status" class="size-6 animate-spin text-muted-foreground" />
  </div>
{:else}
  <PermissionDenied {message} />
{/if}
