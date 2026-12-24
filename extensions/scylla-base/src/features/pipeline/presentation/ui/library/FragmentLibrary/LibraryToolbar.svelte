<script lang="ts">
  import type { MessageDescriptor } from '@lingui/core';
  import { SearchField } from '@scylla/ui';
  import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { libraryMessages } from '@base/features/pipeline/presentation/messages/library.messages.ts';
  import {
    FRAGMENT_ORDERS,
    type FragmentOrder,
  } from '@base/features/pipeline/presentation/presenters/fragment.presenter.ts';
  import { LIBRARY_SEARCH_ID, type FragmentLibrary } from './fragment-library.state.svelte.ts';

  interface Props {
    library: FragmentLibrary;
  }

  let { library }: Props = $props();

  const ORDER_LABELS: Record<FragmentOrder, MessageDescriptor> = {
    'most-used': libraryMessages.sortMostUsed,
    recent: libraryMessages.sortRecent,
    name: libraryMessages.sortName,
  };
</script>

<!-- The search shows while the fragments load. -->
<div class="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
  <SearchField
    id={LIBRARY_SEARCH_ID}
    value={library.query}
    onInput={value => (library.query = value)}
    placeholder={t(libraryMessages.searchFragments)}
    label={t(libraryMessages.searchLibrary)}
    shortcut
  />
  <Select
    type="single"
    value={library.order}
    onValueChange={value => (library.order = value as FragmentOrder)}
  >
    <SelectTrigger aria-label={t(libraryMessages.sortBy)} class="w-full bg-background md:w-44">
      {t(ORDER_LABELS[library.order])}
    </SelectTrigger>
    <SelectContent>
      {#each FRAGMENT_ORDERS as order (order)}
        <SelectItem value={order} label={t(ORDER_LABELS[order])}>{t(ORDER_LABELS[order])}</SelectItem>
      {/each}
    </SelectContent>
  </Select>
</div>
