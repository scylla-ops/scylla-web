<script module lang="ts">
  import CheckIcon from '@lucide/svelte/icons/check';
  import { Badge, type BadgeSize, type BadgeTone, type BadgeVariant } from '@scylla/ui/primitives';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Specimen from '../Specimen.svelte';

  const VARIANTS = [
    'default',
    'secondary',
    'outline',
    'destructive',
    'warning',
    'tint',
  ] as const satisfies BadgeVariant[];

  const TONES = [
    'primary',
    'success',
    'warning',
    'destructive',
    'info',
    'muted',
    'running',
    'queued',
    'passed',
    'failed',
    'skipped',
    'canceled',
  ] as const satisfies BadgeTone[];

  const SIZES = ['sm', 'md', 'count'] as const satisfies BadgeSize[];

  const { Story } = defineMeta({
    title: 'Primitives/Badge',
    component: Badge,
    argTypes: {
      variant: { control: 'select', options: VARIANTS },
      tone: { control: 'select', options: TONES },
      size: { control: 'select', options: SIZES },
    },
  });
</script>

<Story name="Playground" args={{ variant: 'default' }}>
  {#snippet template(args)}
    <Badge {...args}>Badge</Badge>
  {/snippet}
</Story>

<Story name="Variants" asChild>
  <div class="flex flex-wrap items-end gap-6">
    {#each VARIANTS as variant (variant)}
      <Specimen label={variant}><Badge {variant}>Running</Badge></Specimen>
      <Specimen label="{variant}, icon"><Badge {variant}><CheckIcon />Passed</Badge></Specimen>
    {/each}
  </div>
</Story>

<!-- The text is neutral: the color is in the fill and the icon. -->
<Story name="Tones" asChild>
  <div class="flex flex-wrap items-end gap-6">
    {#each TONES as tone (tone)}
      <Specimen label={tone}><Badge variant="tint" {tone}><CheckIcon />Passed</Badge></Specimen>
    {/each}
  </div>
</Story>

<Story name="Sizes" asChild>
  <div class="flex flex-wrap items-end gap-6">
    {#each VARIANTS as variant (variant)}
      {#each SIZES as size (size)}
        <Specimen label="{variant}, {size}">
          <Badge {variant} {size}>{size === 'count' ? 7 : 'Running'}</Badge>
        </Specimen>
      {/each}
      <Specimen label="{variant}, count of 3 digits"><Badge {variant} size="count">128</Badge></Specimen>
    {/each}
  </div>
</Story>
