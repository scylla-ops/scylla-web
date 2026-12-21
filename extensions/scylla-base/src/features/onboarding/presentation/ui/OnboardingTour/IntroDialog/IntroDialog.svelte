<script lang="ts">
  import { ScyllaDialog } from '@scylla/ui';
  import type { TourDefinition } from '../tour-steps.registry.ts';
  import IntroSlides from './IntroSlides.svelte';

  interface Props {
    open: boolean;
    tours: readonly TourDefinition[];
    done: readonly string[];
    onStart: (tourId: string) => void;
    onSkip: () => void;
    onExplore: () => void;
  }

  let { open, ...slides }: Props = $props();

  /** The height of the tallest slide at 1280 x 900, in rem: "Next" stays in place on each slide. */
  const STABLE_REM = 37;
</script>

<!-- No close button, no Escape and no click outside: "Skip", "Explore alone" or a tour ends the
     intro. The title is the one of each slide. -->
<ScyllaDialog
  {open}
  onOpenChange={() => {}}
  size="xl"
  stable={STABLE_REM}
  dismissible={false}
  data-tour="onboarding-intro"
>
  <IntroSlides {...slides} />
</ScyllaDialog>
