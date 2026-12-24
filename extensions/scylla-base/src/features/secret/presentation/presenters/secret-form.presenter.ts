import { type FormItem, FormItemType } from '@scylla/ui';
import { msg, t } from '@lingui/core/macro';

/** The backend rule (scylla-domain secret/name.rs). */
const NAME_FORMAT = /^[A-Za-z0-9._-]+$/;

/** Built at call time: the caller rebuilds it on a locale switch. The camelCase file name keeps the Lingui ownership. */
export const createSecretsItems: () => readonly FormItem<'name' | 'value'>[] =
  () => [
    {
      id: 'name',
      label: t`Secret name`,
      placeholder: t`e.g., DATABASE_URL`,
      type: FormItemType.Input,
      inputType: 'text',
      // An empty name has the general message.
      validate: value =>
        !value.trim() || NAME_FORMAT.test(value)
          ? undefined
          : msg`Use only letters, digits, dots, hyphens and underscores.`,
    },
    {
      id: 'value',
      label: t`Value`,
      placeholder: t`Top secret value`,
      type: FormItemType.Input,
      inputType: 'text',
    },
  ];
