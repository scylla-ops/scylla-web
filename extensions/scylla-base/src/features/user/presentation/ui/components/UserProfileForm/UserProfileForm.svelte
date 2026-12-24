<script lang="ts">
  import { FormActions, type FormItem, FormItemType, ScyllaForm, SubmitButton } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import {
    checkDisplayName,
    checkEmail,
    checkUsername,
  } from '@shared/utils/account-validation.ts';
  import type { UserEntity } from '@base/features/user/domain/entities/user.entity.ts';
  import type { ProfileValues } from '@base/features/user/presentation/presenters/profile-form.presenter.ts';
  import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';

  interface Props {
    user: UserEntity;
    /** False: the email is read-only, with the reason under it. */
    emailEditable: boolean;
    /** False: every field is read-only and there is no save button. */
    canEdit?: boolean;
    isPending?: boolean;
    onSave: (values: ProfileValues) => void;
  }

  let { user, emailEditable, canEdit = true, isPending = false, onSave }: Props = $props();

  const items: readonly FormItem<keyof ProfileValues>[] = $derived([
    {
      id: 'displayName',
      label: t(userMessages.displayName),
      placeholder: t(userMessages.displayNamePlaceholder),
      type: FormItemType.Input,
      inputType: 'text',
      autocomplete: 'name',
      optional: true,
      readonly: !canEdit,
      validate: checkDisplayName,
      defaultValue: user.displayName ?? '',
    },
    {
      id: 'username',
      label: t(userMessages.username),
      description: t(userMessages.usernameHint),
      type: FormItemType.Input,
      inputType: 'text',
      autocomplete: 'username',
      // An account can have none. One that has a username keeps one.
      optional: !user.username,
      readonly: !canEdit,
      validate: checkUsername,
      defaultValue: user.username,
    },
    {
      id: 'email',
      label: t(userMessages.email),
      description: emailEditable ? undefined : t(userMessages.emailReadOnly),
      type: FormItemType.Input,
      inputType: 'email',
      autocomplete: 'email',
      optional: !emailEditable,
      readonly: !canEdit || !emailEditable,
      validate: emailEditable ? checkEmail : undefined,
      defaultValue: user.email ?? '',
    },
  ]);
</script>

<!-- Keyed on the version of the user: the form seeds its values once. -->
{#key user.updatedAt}
  <ScyllaForm {items} {isPending} autofocus={false} onSubmit={onSave}>
    {#snippet footer({ isPending: pending })}
      {#if canEdit}
        <FormActions>
          <SubmitButton label={t(userMessages.save)} {pending} />
        </FormActions>
      {/if}
    {/snippet}
  </ScyllaForm>
{/key}
