<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Redirect, routeParams } from '@scylla/core-sdk';
  import { Button } from '@scylla/ui/primitives';
  import { DangerZone, ErrorState, PageFrame, enter } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { createAccountPage } from './account-page.state.svelte.ts';
  import { accountSection } from './account-sections.registry.ts';
  import AccountAbout from './AccountAbout.svelte';
  import AccountHeader from './AccountHeader.svelte';
  import AccountNav from './AccountNav.svelte';
  import AccountSkeleton from './AccountSkeleton.svelte';
  import AccountPrivacy from '../AccountPrivacy/AccountPrivacy.svelte';
  import AccountSecurity from './AccountSecurity.svelte';
  import PersonalTokensSection from '../PersonalTokens/PersonalTokensSection.svelte';
  import SettingsSection from '@base/features/user/presentation/ui/components/SettingsSection.svelte';
  import MotionSwitch from '@base/features/user/presentation/ui/components/MotionSwitch/MotionSwitch.svelte';
  import ThemePicker from '@base/features/user/presentation/ui/components/ThemePicker/ThemePicker.svelte';
  import UserAvatarCard from '@base/features/user/presentation/ui/components/UserAvatarCard/UserAvatarCard.svelte';
  import UserProfileForm from '@base/features/user/presentation/ui/components/UserProfileForm/UserProfileForm.svelte';
  import DeleteAccountDialog from '../DeleteAccountDialog/DeleteAccountDialog.svelte';
  import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';

  interface Props {
    /** Absent on the `personal` mount (`/account/<section>`). */
    workspaceSlug?: string;
    section?: string;
    /** After the last section, in the frame of the page. */
    footer?: Snippet;
  }

  let { workspaceSlug, section, footer }: Props = $props();

  const page = createAccountPage();
  // The section changes inside the page (`inPageParams`): read it from the route, not the props.
  const current = $derived(accountSection(routeParams().section ?? section));
</script>

<!--
  The frame, the header and the links stay on screen when the account comes: only the cards change
  from their skeleton, and they fade in.
-->
{#if !current}
  <Redirect to="../profile" />
{:else}
  <PageFrame width="column" data-part="account-page">
    <AccountHeader user={page.me} loading={page.isLoading} systemRole={page.systemRole} />

    {#if page.failure}
      <ErrorState {...page.failure} />
    {:else}
      <div class="flex flex-col gap-6 md:flex-row md:items-start md:gap-10">
        <!-- In a workspace, the second sidebar of the shell has these links. -->
        {#if !workspaceSlug}
          <AccountNav current={current.id} />
        {/if}

        {#if !page.me}
          <AccountSkeleton section={current.id} />
        {:else}
          {@const me = page.me}
          <div class="flex min-w-0 flex-1 flex-col gap-6" in:enter>
            {#if current.id === 'profile'}
              <SettingsSection
                title={t(userMessages.profile)}
                description={t(userMessages.profileDescription)}
                actionBar
              >
                <UserProfileForm
                  user={me}
                  emailEditable={false}
                  isPending={page.isSavingProfile}
                  onSave={page.saveProfile}
                />
              </SettingsSection>
              <UserAvatarCard user={me} />
            {:else if current.id === 'appearance'}
              <SettingsSection
                title={t(userMessages.appearance)}
                description={t(userMessages.appearanceDescription)}
              >
                <ThemePicker />
              </SettingsSection>
              <SettingsSection
                title={t(userMessages.motion)}
                description={t(userMessages.motionDescription)}
              >
                <MotionSwitch />
              </SettingsSection>
            {:else if current.id === 'security'}
              <AccountSecurity {page} />
            {:else if current.id === 'tokens'}
              <PersonalTokensSection />
            {:else if current.id === 'privacy'}
              <AccountPrivacy />
            {:else if current.id === 'about'}
              <AccountAbout />
            {:else}
              <DangerZone
                title={t(userMessages.deleteMyAccount)}
                description={t(userMessages.deleteMyAccountDescription)}
              >
                {#snippet action()}
                  <Button variant="destructive" onclick={page.openDelete}>
                    {t(userMessages.deleteMyAccount)}
                  </Button>
                {/snippet}
              </DangerZone>
            {/if}
          </div>
        {/if}
      </div>
    {/if}

    {@render footer?.()}

    <DeleteAccountDialog
      open={page.deleteOpen}
      onOpenChange={open => (open ? page.openDelete() : page.closeDelete())}
      isPending={page.isDeletingAccount}
      refusal={page.deleteRefusal}
      onConfirm={page.deleteAccount}
      hasPassword={page.hasPassword}
      signInMethodsFailure={page.signInMethodsFailure}
    />
  </PageFrame>
{/if}
