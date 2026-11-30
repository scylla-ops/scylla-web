<script lang="ts">
  import LayoutTemplateIcon from '@lucide/svelte/icons/layout-template';
  import {
    Button,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import {
    starterIdOf,
    type PipelineStarterId,
  } from '@base/features/pipeline/domain/structs/pipeline-starter.struct.ts';
  import { starterMessages as m } from '@base/features/pipeline/presentation/messages/starter.messages.ts';
  import {
    BLANK_STARTER_VIEW,
    STARTER_VIEWS,
  } from '@base/features/pipeline/presentation/presenters/pipeline-starter.presenter.ts';

  interface Props {
    /** `null`: the blank pipeline. */
    current: PipelineStarterId | null;
    /** Another starter than the current one. */
    onPick: (starter: PipelineStarterId | null) => void;
    disabled?: boolean;
  }

  let { current, onPick, disabled = false }: Props = $props();

  /** The value of the blank pipeline in the radio group: an empty value would pick nothing. */
  const BLANK = 'blank';
  const choices = [BLANK_STARTER_VIEW, ...STARTER_VIEWS];

  const pick = (value: string) => {
    const next = starterIdOf(value);
    if (next !== current) onPick(next);
  };
</script>

<!-- A new pipeline only: each starter replaces the draft with a pipeline of a common case. -->
<DropdownMenu>
  <DropdownMenuTrigger>
    {#snippet child({ props })}
      <Button {...props} variant="outline" {disabled}>
        <LayoutTemplateIcon aria-hidden="true" />
        <!-- A narrow header shows the icon only; the name stays for a screen reader. -->
        <span class="max-md:sr-only">{t(m.starters)}</span>
      </Button>
    {/snippet}
  </DropdownMenuTrigger>
  <DropdownMenuContent align="end" class="w-80">
    <DropdownMenuLabel>{t(m.startFrom)}</DropdownMenuLabel>
    <DropdownMenuRadioGroup value={current ?? BLANK} onValueChange={pick}>
      {#each choices as choice (choice.id ?? BLANK)}
        <DropdownMenuRadioItem value={choice.id ?? BLANK} class="items-center gap-3 py-2">
          <span
            class="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-primary"
            aria-hidden="true"
          >
            <choice.icon class="size-4" />
          </span>
          <span class="flex min-w-0 flex-col gap-0.5">
            <span class="font-medium">{t(choice.title)}</span>
            <span class="text-xs text-muted-foreground">{t(choice.description)}</span>
          </span>
        </DropdownMenuRadioItem>
      {/each}
    </DropdownMenuRadioGroup>
  </DropdownMenuContent>
</DropdownMenu>
