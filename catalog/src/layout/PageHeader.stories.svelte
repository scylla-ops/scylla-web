<script module lang="ts">
  import ServerIcon from '@lucide/svelte/icons/server';
  import { EntityIcon, PageAction, PageHeader } from '@scylla/ui';
  import { Badge, Button } from '@scylla/ui/primitives';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Specimen from '../Specimen.svelte';

  const { Story } = defineMeta({ title: 'Layout/PageHeader', component: PageHeader });
</script>

{#snippet leading()}<EntityIcon icon={ServerIcon} color="chart-2" size={48} />{/snippet}
{#snippet badges()}<Badge variant="secondary">Online</Badge>{/snippet}
{#snippet meta()}<span class="font-mono text-xs">run_01HZX4</span> · created on 3 December{/snippet}
{#snippet secondary()}<Button variant="outline">Import</Button>{/snippet}
{#snippet pinned()}<PageAction label="New user" onclick={() => {}} />{/snippet}
{#snippet denied()}
  <PageAction label="New user" allowed={false} deniedReason="Only an owner can add a user." />
{/snippet}

<Story name="Cases" asChild>
  <div class="grid gap-10">
    <Specimen label="title, text and actions" class="w-full max-w-4xl">
      <PageHeader
        title="Users"
        description="Everyone who has an account on this server."
        {secondary}
        {pinned}
      />
    </Specimen>
    <Specimen label="an entity" class="w-full max-w-4xl">
      <PageHeader title="build-farm-01" {leading} {badges} {meta} {secondary} />
    </Specimen>
    <Specimen label="loading" class="w-full max-w-4xl">
      <PageHeader title="" loading {leading} />
    </Specimen>
    <Specimen label="main action denied" class="w-full max-w-4xl">
      <PageHeader title="Users" pinned={denied} />
    </Specimen>
    <Specimen label="narrow: the text and the other actions go under the title" class="w-90">
      <PageHeader
        title="a-long-name-that-has-no-space-to-wrap"
        description="Everyone who has an account on this server."
        {leading}
        {badges}
        {secondary}
        {pinned}
      />
    </Specimen>
  </div>
</Story>
