<script lang="ts">
  import { Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';
</script>

<!--
  The page of a user that loads, under its header: the profile and the sessions. The heights follow
  the width of the page as the real cards (measured values): the profile gets a line of text below
  336 px.
-->
<div
  class="@container flex w-full flex-col gap-6"
  role="status"
  aria-busy="true"
  aria-label={t(userMessages.loading)}
>
  <Skeleton
    data-part="user-skeleton-card"
    class="h-[468px] w-full rounded-xl @min-[336px]:h-[452px]"
  />
  <Skeleton data-part="user-skeleton-card" class="h-64 w-full rounded-xl" />
</div>
