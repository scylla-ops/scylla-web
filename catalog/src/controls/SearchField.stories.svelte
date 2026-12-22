<script module lang="ts">
  import { SearchField, SegmentedControl, type SegmentedOption } from '@scylla/ui';
  import { Button } from '@scylla/ui/primitives';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Specimen from '../Specimen.svelte';

  const FILTERS: SegmentedOption[] = [
    { value: 'all', label: 'All', count: 12 },
    { value: 'online', label: 'Online', count: 9 },
    { value: 'offline', label: 'Offline', count: 3 },
  ];

  const { Story } = defineMeta({
    title: 'Controls/SearchField',
    component: SearchField,
    args: { label: 'Search the runners', placeholder: 'Search by name or host' },
  });
</script>

<script lang="ts">
  let text = $state('');
  let filter = $state('all');
</script>

<Story name="Playground" args={{ shortcut: true, size: 'default' }} />

<Story name="States" asChild>
  <div class="grid max-w-md gap-6">
    <Specimen label="empty, with the shortcut" class="w-full">
      <SearchField label="Search the runners" placeholder="Search by name or host" shortcut />
    </Specimen>
    <Specimen label="with text" class="w-full">
      <SearchField label="Search the runners" placeholder="Search by name or host" value="web" />
    </Specimen>
    <Specimen label="focus" state="focus" class="w-full">
      <SearchField label="Search the runners" placeholder="Search by name or host" value="web" />
    </Specimen>
    <Specimen label="disabled" class="w-full">
      <SearchField label="Search the runners" placeholder="Search by name or host" disabled />
    </Specimen>
  </div>
</Story>

<Story name="Sizes" asChild>
  <div class="grid max-w-md gap-6">
    <Specimen label="default: 32 px from md up, 44 px below, 288 px wide" class="w-full">
      <SearchField label="Search the runners" placeholder="Search by name or host" />
    </Specimen>
    <Specimen label="sm: 32 px at each width, the width of its box" class="w-full">
      <SearchField label="Search the widgets" placeholder="Search widgets…" size="sm" />
    </Specimen>
  </div>
</Story>

<Story name="In a list toolbar" asChild>
  <!-- The field first, then the filters, then the view options at the right end. -->
  <div class="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
    <SearchField
      bind:value={text}
      label="Search the runners"
      placeholder="Search by name or host"
      shortcut
    />
    <SegmentedControl
      options={FILTERS}
      value={filter}
      onChange={next => (filter = next)}
      aria-label="Filter the runners"
      class="max-w-full flex-wrap max-sm:rounded-2xl"
    />
    <Button variant="outline" class="md:ml-auto">Display</Button>
  </div>
</Story>
