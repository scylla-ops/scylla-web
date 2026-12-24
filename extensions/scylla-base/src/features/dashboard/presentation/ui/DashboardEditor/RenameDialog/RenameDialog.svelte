<script lang="ts">
  import { FormDialog, FormItemType, type FormItem } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { editorMessages as messages } from '@base/features/dashboard/presentation/messages/editor.messages.ts';

  interface Props {
    open: boolean;
    name: string;
    /** The rename runs: the dialog waits for its answer. */
    isPending?: boolean;
    onRename: (name: string) => void;
    onClose: () => void;
  }

  let { open, name, isPending = false, onRename, onClose }: Props = $props();

  const items = $derived<readonly FormItem<'name'>[]>([
    {
      id: 'name',
      label: t(messages.name),
      defaultValue: name,
      type: FormItemType.Input,
      inputType: 'text',
    },
  ]);
</script>

<FormDialog
  {open}
  onOpenChange={next => !next && onClose()}
  title={t(messages.rename)}
  {items}
  {isPending}
  submitLabel={t(messages.rename)}
  pendingLabel={t(messages.rename)}
  onSubmit={values => onRename(values.name)}
/>
