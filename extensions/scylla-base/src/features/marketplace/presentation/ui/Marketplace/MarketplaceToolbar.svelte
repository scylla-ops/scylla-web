<script lang="ts">
  import { SearchField } from '@scylla/ui';
  import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { marketplaceMessages } from '@base/features/marketplace/presentation/messages/marketplace.messages.ts';
  import {
    PACKAGE_ORDERS,
    type PackageOrder,
  } from '@base/features/marketplace/presentation/presenters/package-filter.presenter.ts';
  import { MARKETPLACE_SEARCH_ID, type Marketplace } from './marketplace.state.svelte.ts';

  let { marketplace }: { marketplace: Marketplace } = $props();
</script>

<!-- It reads only the filters: it shows while the packages load. -->
<div class="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
  <SearchField
    id={MARKETPLACE_SEARCH_ID}
    value={marketplace.filter.query}
    onInput={value => (marketplace.query = value)}
    placeholder={t(marketplaceMessages.search)}
    label={t(marketplaceMessages.search)}
    shortcut
  />
  <Select
    type="single"
    value={marketplace.filter.order}
    onValueChange={value => (marketplace.order = value as PackageOrder)}
  >
    <SelectTrigger aria-label={t(marketplaceMessages.sortBy)} class="w-full bg-background md:w-44">
      {t(marketplaceMessages.orders[marketplace.filter.order])}
    </SelectTrigger>
    <SelectContent>
      {#each PACKAGE_ORDERS as order (order)}
        <SelectItem value={order} label={t(marketplaceMessages.orders[order])}>
          {t(marketplaceMessages.orders[order])}
        </SelectItem>
      {/each}
    </SelectContent>
  </Select>
</div>
