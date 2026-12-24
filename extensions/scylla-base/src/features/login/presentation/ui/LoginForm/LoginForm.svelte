<script lang="ts">
  import { ScyllaForm, FormItemType, SubmitButton } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { loginPoints } from '@base/features/login/presentation/login.points.ts';
  import { withSignUpSource } from '@base/features/login/presentation/mappers/sign-up-source.mapper.ts';
  import { loginMessages } from '@base/features/login/presentation/messages/login.messages.ts';

  interface Props {
    handleSubmit: (identifier: string, password: string) => void;
    isPending?: boolean;
    /** The origin of a sign-up, for the link to the next page. */
    source?: string;
  }

  let { handleSubmit, isPending = false, source }: Props = $props();

  const items = $derived(
    loginPoints.fields.resolve([
      {
        id: 'identifier',
        label: t(loginMessages.identifier),
        placeholder: t(loginMessages.identifierPlaceholder),
        type: FormItemType.Input,
        inputType: 'text',
        autocomplete: 'username',
      },
      {
        id: 'password',
        label: t(loginMessages.password),
        placeholder: t(loginMessages.passwordPlaceholder),
        type: FormItemType.Input,
        inputType: 'password',
        autocomplete: 'current-password',
      },
    ]),
  );
</script>

<ScyllaForm
  {items}
  class="gap-4"
  onSubmit={values => handleSubmit(values.identifier, values.password)}
  {isPending}
>
  {#snippet footer({ isPending: pending })}
    <!-- Right under the password field. -->
    <div class="-mt-2 flex justify-center">
      <a
        href={withSignUpSource('/forgot-password', source)}
        class="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        {t(loginMessages.forgotPassword)}
      </a>
    </div>
    <SubmitButton class="mt-2 w-full" label={t(loginMessages.submit)} {pending} />
  {/snippet}
</ScyllaForm>
