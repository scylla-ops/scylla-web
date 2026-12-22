<script lang="ts">
  import { Select, SelectContent, SelectItem, SelectTrigger } from '../../primitives/index.ts';
  import {
    PAGE_SIZE_OPTIONS,
    decodePageSizeChoice,
    type PageSizeChoice,
  } from '../../structs/pagination.struct.ts';
  import { t } from '../../i18n/lingui.adapter.svelte.ts';
  import { paginationMessages } from './pagination.messages.ts';

  interface Props {
    value: PageSizeChoice;
    onChange: (choice: PageSizeChoice) => void;
    options?: readonly number[];
  }

  let { value, onChange, options = PAGE_SIZE_OPTIONS }: Props = $props();

  // The select holds strings: `auto` or the digits of a size.
  const labelOf = (choice: PageSizeChoice) =>
    choice === 'auto' ? t(paginationMessages.auto) : String(choice);

  const select = (raw: string) => {
    const choice = decodePageSizeChoice(raw === 'auto' ? raw : Number(raw));
    if (choice !== null) onChange(choice);
  };
</script>

<div class="flex items-center gap-2">
  <!-- In a narrow bar (a phone) the label goes, so the bar stays on one line. The picker keeps its name. -->
  <span
    data-part="pagination-size-label"
    aria-hidden="true"
    class="hidden whitespace-nowrap @lg:inline"
  >
    {t(paginationMessages.rowsPerPage)}
  </span>
  <Select type="single" value={String(value)} onValueChange={select}>
    <SelectTrigger
      size="sm"
      aria-label={t(paginationMessages.rowsPerPage)}
      class="h-7 min-w-20 gap-1 px-2 text-xs text-foreground"
    >
      {labelOf(value)}
    </SelectTrigger>
    <SelectContent>
      <SelectItem value="auto" label={t(paginationMessages.auto)}>
        {t(paginationMessages.auto)}
      </SelectItem>
      {#each options as option (option)}
        <SelectItem value={String(option)} label={String(option)}>{option}</SelectItem>
      {/each}
    </SelectContent>
  </Select>
</div>
