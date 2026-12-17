<script lang="ts">
  import { workspaceUrl } from '@platform/context';
  import { t } from '@scylla/ui/i18n';
  import { SIDEBAR_FADE } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';
  import LogoScylla from '@scylla/ui/assets/logo_lockup.svg';
  import LogoScyllaDark from '@scylla/ui/assets/logo_lockup_dark.svg';
  import LogoMark from '@scylla/ui/assets/logo_mark.svg';
  import { arrival } from '@base/features/login';
  import { layoutMessages } from '@base/shell/presentation/layout/messages/layout.messages.ts';
  import { linkParams } from '@base/shell/presentation/shell-params.ts';

  const slug = $derived(linkParams().workspaceSlug);
</script>

<!-- With no active workspace, `/` picks the workspace of the user. -->
<!-- After a sign-in, the logo waits for the mark that flies to it, then fades in. -->
<!--
  The box of a rail row: the open rail makes it wider, with no transition. The mark keeps its
  place in each state, so it is not centered. The wordmark is the lockup of 36 px, over the mark:
  7 px from the left and -5 px from the top put the mark of the lockup on the mark (7 = (32 - 18) / 2;
  5 = 12 - 7, where 12 px is the top of the mark in the lockup at 36 px). The clip of its left
  22 px removes the mark of the lockup (it ends at 17.9 px, the wordmark starts at 24.8 px).
-->
<a
  href={slug ? workspaceUrl(slug, 'dashboard') : '/'}
  aria-label={t(layoutMessages.openDashboard)}
  class={cn(
    'relative flex h-8 w-8 shrink-0 items-center rounded-lg pl-[7px] outline-hidden transition-opacity duration-300 ease-out focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[state=expanded]:w-31',
    arrival.hidesBrand && 'opacity-0',
  )}
>
  <img data-slot="brand-mark" src={LogoMark} alt="Scylla" class="size-4.5 shrink-0" />
  <!--
    The arrival reads the box of the outer span: it has the box of the lockup that shows, and it
    does not move. The layer in it fades and slides with the labels, never `hidden`.
  -->
  <span
    {@attach arrival.target}
    data-slot="brand-wordmark"
    class="pointer-events-none absolute top-[-5px] left-[7px] flex"
  >
    <span
      data-slot="brand-wordmark-layer"
      class={cn('flex [clip-path:inset(0_0_0_22px)]', SIDEBAR_FADE)}
    >
      <img src={LogoScylla} alt="" class="h-9 w-auto max-w-none dark:hidden" />
      <img src={LogoScyllaDark} alt="" class="hidden h-9 w-auto max-w-none dark:block" />
    </span>
  </span>
</a>
