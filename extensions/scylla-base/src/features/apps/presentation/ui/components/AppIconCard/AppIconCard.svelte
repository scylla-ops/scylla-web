<script lang="ts">
  import PaletteIcon from '@lucide/svelte/icons/palette';
  import SmileIcon from '@lucide/svelte/icons/smile';
  import { createMutation } from '@scylla/core-sdk';
  import { PreviewBlock, swapIn, swapOut } from '@scylla/ui';
  import {
    Button,
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { IdentityAvatar } from '@shared/presentation/ui';
  import type { AppEntity } from '@base/features/apps/domain/entities/app.entity.ts';
  import { appMutations } from '@base/features/apps/presentation/apps.queries.ts';
  import { runnerPageMessages as messages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';
  import { appPageMessages } from '@base/features/apps/presentation/messages/app-page.messages.ts';
  import { runnerProfile } from '@base/features/apps/presentation/presenters/runner-icon.presenter.ts';

  interface Props {
    /** Only the admins of the workspace see the card: `set_app_icon`. */
    app: Pick<AppEntity, 'id' | 'name' | 'icon' | 'runner'>;
    /** Opens the dialog of the icon (`AppIconDialog`), on the Avatar tab with `avatar`. */
    onChange: (avatar: boolean) => void;
  }

  let { app, onChange }: Props = $props();

  const glyphAvatar = $derived(app.icon?.kind === 'image' && !!app.icon.glyph);

  const reset = createMutation(() => appMutations.setIcon());
  const title = $derived(t(app.runner ? messages.icon : appPageMessages.icon));
  const iconKey = $derived(JSON.stringify(app.icon ?? null));
</script>

<Card>
  <!-- The title is as low as the one of a card with a button in its header, beside it. -->
  <CardHeader class="pt-1.5">
    <CardTitle><h2>{title}</h2></CardTitle>
    <CardDescription>
      {t(app.runner ? messages.iconDescription : appPageMessages.iconDescription)}
    </CardDescription>
  </CardHeader>
  <CardContent class="flex flex-col gap-4">
    <PreviewBlock label={app.name} class="wrap-anywhere">
      {#snippet preview()}
        <!-- A new icon fades in over the old one. -->
        <span class="grid shrink-0 place-items-center">
          {#key iconKey}
            <span class="col-start-1 row-start-1 flex" in:swapIn out:swapOut>
              <IdentityAvatar
                profile={runnerProfile(app)}
                kind={app.runner ? 'runner' : 'app'}
                size={72}
              />
            </span>
          {/key}
        </span>
      {/snippet}
      {#snippet actions()}
        <Button
          variant="outline"
          size="sm"
          onclick={() => onChange(false)}
        >
          <PaletteIcon class="size-4" aria-hidden="true" />
          {t(messages.changeIcon)}
        </Button>
        {#if !glyphAvatar}
          <Button
            variant="outline"
            size="sm"
            onclick={() => onChange(true)}
          >
            <SmileIcon class="size-4" aria-hidden="true" />
            {t(messages.makeAvatar)}
          </Button>
        {/if}
        <Button
          variant="ghost"
          size="sm"
          disabled={!app.icon || reset.isPending}
          onclick={() => reset.mutate({ appId: app.id, icon: { kind: 'default' } })}
        >
          {t(messages.resetIcon)}
        </Button>
      {/snippet}
    </PreviewBlock>
    <p class="text-xs text-muted-foreground">{t(messages.iconHint)}</p>
  </CardContent>
</Card>
