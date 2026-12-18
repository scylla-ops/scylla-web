<script module lang="ts">
  import KeyRoundIcon from '@lucide/svelte/icons/key-round';
  import ListChecksIcon from '@lucide/svelte/icons/list-checks';
  import PlayIcon from '@lucide/svelte/icons/play';
  import SearchXIcon from '@lucide/svelte/icons/search-x';
  import XIcon from '@lucide/svelte/icons/x';
  import { EmptyState } from '@scylla/ui';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Specimen from '../Specimen.svelte';

  /**
   * A list, a table or a section with no item yet: an icon, a title, a text and an action that adds
   * the first item. Give the action only to a person who can do it. `size="compact"` goes in a
   * container with its own frame, and also shows a filter with no match.
   */
  const { Story } = defineMeta({ title: 'Feedback/EmptyState', component: EmptyState });
</script>

<Story name="Cases" asChild>
  <div class="grid max-w-xl gap-10">
    <Specimen label="with the action that adds the first item" class="w-full">
      <EmptyState
        icon={KeyRoundIcon}
        title="No secret yet"
        description="Add the passwords and the keys that the pipelines of this project use."
        action={{ label: 'New secret', onSelect: () => {} }}
      />
    </Specimen>
    <Specimen label="with another icon on the action" class="w-full">
      <EmptyState
        icon={ListChecksIcon}
        title="No jobs found"
        description="Run your pipeline to create the first job"
        action={{ label: 'Run', icon: PlayIcon, onSelect: () => {} }}
      />
    </Specimen>
    <Specimen label="no action: the person may not add" class="w-full">
      <EmptyState icon={KeyRoundIcon} title="No secret yet" description="Ask an admin to add one." />
    </Specimen>
    <Specimen label="compact: a search with no match, in a frame of its own" class="w-full">
      <div class="rounded-2xl border bg-card">
        <EmptyState
          size="compact"
          icon={SearchXIcon}
          title="No role matches"
          description="Try another filter or another search."
          action={{ label: 'Clear filters', icon: XIcon, onSelect: () => {} }}
        />
      </div>
    </Specimen>
  </div>
</Story>
