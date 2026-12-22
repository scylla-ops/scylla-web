<script module lang="ts">
  import { Pagination, PaginationSlot } from '@scylla/ui';
  import type { OpenPaginationInfo, PageSizeChoice, PaginationInfo } from '@scylla/ui/structs';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Specimen from '../Specimen.svelte';

  const PAGE_SIZE = 10;
  const TOTAL = 47;

  const infoOf = (page: number): PaginationInfo => {
    const totalPages = Math.ceil(TOTAL / PAGE_SIZE);
    return {
      totalCount: TOTAL,
      page,
      pageSize: PAGE_SIZE,
      totalPages,
      hasNext: page < totalPages,
      hasPrevious: page > 1,
    };
  };

  const ONE_PAGE: PaginationInfo = {
    totalCount: 4,
    page: 1,
    pageSize: PAGE_SIZE,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false,
  };

  // A list by cursor: the server tells only if a next page exists. The last page holds 7 rows.
  const openOf = (page: number): OpenPaginationInfo => ({
    page,
    pageSize: PAGE_SIZE,
    itemCount: page < 3 ? PAGE_SIZE : 7,
    hasNext: page < 3,
    hasPrevious: page > 1,
  });

  const ONE_OPEN_PAGE: OpenPaginationInfo = {
    page: 1,
    pageSize: PAGE_SIZE,
    itemCount: 4,
    hasNext: false,
    hasPrevious: false,
  };

  const { Story } = defineMeta({
    title: 'Data display/Pagination',
    component: Pagination,
    subcomponents: { PaginationSlot },
  });
</script>

<script lang="ts">
  let page = $state(2);
  let openPage = $state(2);
  let pageSizeChoice = $state<PageSizeChoice>('auto');
</script>

<Story name="Pagination" asChild>
  <div class="grid max-w-3xl gap-8">
    <Specimen label="middle page" class="w-full">
      <Pagination paginationInfo={infoOf(page)} onPageChange={next => (page = next)} class="w-full" />
    </Specimen>
    <Specimen label="first page" class="w-full">
      <Pagination paginationInfo={infoOf(1)} onPageChange={() => {}} class="w-full" />
    </Specimen>
    <Specimen label="last page" class="w-full">
      <Pagination paginationInfo={infoOf(5)} onPageChange={() => {}} class="w-full" />
    </Specimen>
    <Specimen label="with rows per page" class="w-full">
      <Pagination
        paginationInfo={infoOf(page)}
        onPageChange={next => (page = next)}
        {pageSizeChoice}
        onPageSizeChange={choice => (pageSizeChoice = choice)}
        class="w-full"
      />
    </Specimen>
    <Specimen label="phone width, rows per page: one line, the picker shows with no label and stays on a page change">
      <Pagination
        paginationInfo={infoOf(page)}
        onPageChange={next => (page = next)}
        {pageSizeChoice}
        onPageSizeChange={choice => (pageSizeChoice = choice)}
        class="w-[343px]"
      />
    </Specimen>
  </div>
</Story>

<Story name="PaginationSlot" asChild>
  <div class="grid max-w-3xl gap-8">
    <Specimen label="several pages" class="w-full">
      <div class="w-full"><PaginationSlot paginationInfo={infoOf(page)} onPageChange={next => (page = next)} /></div>
    </Specimen>
    <Specimen label="one page: hidden, keeps its height" class="w-full">
      <div class="w-full rounded-md border border-dashed"><PaginationSlot paginationInfo={ONE_PAGE} onPageChange={() => {}} /></div>
    </Specimen>
    <Specimen label="no info yet: hidden, keeps its height" class="w-full">
      <div class="w-full rounded-md border border-dashed"><PaginationSlot paginationInfo={undefined} onPageChange={() => {}} /></div>
    </Specimen>
  </div>
</Story>

<Story name="No total" asChild>
  <div class="grid max-w-3xl gap-8">
    <Specimen label="middle page: range and page only" class="w-full">
      <Pagination paginationInfo={openOf(openPage)} onPageChange={next => (openPage = next)} class="w-full" />
    </Specimen>
    <Specimen label="last page: a short page" class="w-full">
      <Pagination paginationInfo={openOf(3)} onPageChange={() => {}} class="w-full" />
    </Specimen>
    <Specimen label="with rows per page" class="w-full">
      <Pagination
        paginationInfo={openOf(openPage)}
        onPageChange={next => (openPage = next)}
        {pageSizeChoice}
        onPageSizeChange={choice => (pageSizeChoice = choice)}
        class="w-full"
      />
    </Specimen>
    <Specimen label="phone width, rows per page: one line, the picker shows with no label and stays on a page change">
      <Pagination
        paginationInfo={openOf(openPage)}
        onPageChange={next => (openPage = next)}
        {pageSizeChoice}
        onPageSizeChange={choice => (pageSizeChoice = choice)}
        class="w-[343px]"
      />
    </Specimen>
    <Specimen label="slot, no previous and no next page: hidden, keeps its height" class="w-full">
      <div class="w-full rounded-md border border-dashed"><PaginationSlot paginationInfo={ONE_OPEN_PAGE} onPageChange={() => {}} /></div>
    </Specimen>
  </div>
</Story>
