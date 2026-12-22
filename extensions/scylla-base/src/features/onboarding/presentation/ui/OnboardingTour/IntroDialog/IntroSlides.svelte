<script lang="ts">
  import { enter, StableLabel, startStepAtTop } from '@scylla/ui';
  import { Button, DialogDescription, DialogFooter, DialogTitle } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import {
    onboardingMessages as m,
  } from '@base/features/onboarding/presentation/messages/onboarding.messages.ts';
  import { introSlides } from '@base/features/onboarding/presentation/presenters/intro.presenter.ts';
  import IntroIllustration from '../IntroIllustration.svelte';
  import TourChooser from '../TourChooser.svelte';
  import { SCYLLA_DOCS_URL, type TourDefinition } from '../tour-steps.registry.ts';

  interface Props {
    tours: readonly TourDefinition[];
    done: readonly string[];
    onStart: (tourId: string) => void;
    onSkip: () => void;
    onExplore: () => void;
  }

  let { tours, done, onStart, onSkip, onExplore }: Props = $props();

  let index = $state(0);
  const total = introSlides.length;
  const slide = $derived(introSlides[index]);
  const choosing = $derived(index >= total);
</script>

<!-- The slides of the intro. The dialog makes this part again at each opening: the first slide
     comes back. Each part is a child of the stable column of the dialog. -->
<div class="flex items-center gap-2">
  <span class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
    {choosing ? t(m.introEyebrow) : t(m.introEyebrowCount(index + 1, total))}
  </span>
  <span class="flex-1"></span>
  <button
    type="button"
    class="text-[13px] text-muted-foreground transition-colors hover:text-foreground"
    onclick={onSkip}
  >
    {t(m.skip)}
  </button>
</div>

{#key index}
  <div class="flex flex-col gap-4" in:enter {@attach startStepAtTop}>
    {#if slide}
      <IntroIllustration kind={slide.kind} />
      <div class="flex flex-col gap-2">
        <DialogTitle class="text-xl">{t(slide.title)}</DialogTitle>
        <DialogDescription class="text-sm leading-relaxed text-muted-foreground">
          {t(slide.body)}
        </DialogDescription>
        <a
          href={SCYLLA_DOCS_URL}
          target="_blank"
          rel="noreferrer"
          class="self-start text-[13px] font-semibold text-primary hover:underline"
        >
          {t(slide.docs)}
        </a>
      </div>
    {:else}
      <div class="flex flex-col gap-2">
        <DialogTitle class="text-xl">{t(m.chooserTitle)}</DialogTitle>
        <DialogDescription class="text-sm leading-relaxed text-muted-foreground">
          {t(m.chooserBody)}
        </DialogDescription>
      </div>
      <TourChooser {tours} {done} {onStart} />
      <!-- Below 640 px the docs link leaves the footer: there it wraps and makes the row higher,
           so the buttons go up. It ends the "Later" line, so the body does not grow. -->
      <p class="text-xs text-muted-foreground">
        {t(m.chooserLater)}
        <a
          href={SCYLLA_DOCS_URL}
          target="_blank"
          rel="noreferrer"
          data-part="intro-docs-body"
          class="font-semibold whitespace-nowrap text-primary hover:underline sm:hidden"
        >
          {t(m.readTheDocs)}
        </a>
      </p>
    {/if}
  </div>
{/key}

<!-- A DialogFooter with no Cancel and no Close: it stays at the bottom of the stable column and
     sticks when the body scrolls (a phone). A row at each width, 16 px under its border. -->
<DialogFooter class="flex-row items-center border-t pt-4!">
  {#if index > 0}
    <Button variant="outline" size="sm" onclick={() => (index -= 1)}>{t(m.previous)}</Button>
  {/if}
  <span class="flex-1"></span>
  {#if choosing}
    <a
      href={SCYLLA_DOCS_URL}
      target="_blank"
      rel="noreferrer"
      data-part="intro-docs-footer"
      class="hidden text-[13px] font-semibold whitespace-nowrap text-primary hover:underline sm:inline"
    >
      {t(m.readTheDocs)}
    </a>
    <Button variant="outline" size="sm" onclick={onExplore}>{t(m.exploreAlone)}</Button>
  {:else}
    <!-- The width of the longer label: the button stays under the pointer at the last step. -->
    <Button size="sm" onclick={() => (index += 1)}>
      <StableLabel
        text={index === total - 1 ? t(m.chooseTour) : t(m.next)}
        reserve={[t(m.next), t(m.chooseTour)]}
      />
    </Button>
  {/if}
</DialogFooter>
