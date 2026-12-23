<script lang="ts">
  import type { Snippet } from 'svelte';
  import { enter, ErrorState, exit, ListSkeleton, MORPH_BOX_CLASS, morphHeight } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import type { LoadFailure } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';
  import { revealInDialog, takeFocusFromError } from './known-password.attachments.ts';

  interface Props {
    /** `undefined` until the server tells. */
    hasPassword: boolean | undefined;
    /** The ways to sign in did not load. */
    failure?: LoadFailure;
    /** The fields of the form, for the skeleton. */
    fields: number;
    /** The form that asks for the password, if there is one. */
    children: Snippet<[boolean]>;
  }

  let { hasPassword, failure, fields, children }: Props = $props();
</script>

<!--
  A form that depends on the password of the account. While the page does not know if there is one,
  no form: it could ask for a password that does not exist. The box goes to the edges of its card or
  dialog (`px-6`), so it cuts no bar of actions and no focus ring while it moves.
-->
<div class={cn(MORPH_BOX_CLASS, '-mx-6')} {@attach morphHeight}>
  {#if hasPassword !== undefined}
    <div class="px-6" in:enter out:exit {@attach takeFocusFromError}>
      {@render children(hasPassword)}
    </div>
  {:else if failure}
    <div class="px-6" out:exit {@attach revealInDialog}>
      <ErrorState size="compact" title={t(userMessages.signInMethodsNotLoaded)} {...failure} />
    </div>
  {:else}
    <div class="px-6 pb-6" out:exit>
      <ListSkeleton rows={fields} rowClass="h-16 w-full" />
    </div>
  {/if}
</div>
