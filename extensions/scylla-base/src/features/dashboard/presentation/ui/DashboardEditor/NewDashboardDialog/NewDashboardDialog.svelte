<script lang="ts">
  import { ScyllaDialog } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { editorMessages as messages } from '@base/features/dashboard/presentation/messages/editor.messages.ts';
  import type { DashboardStart } from '@base/features/dashboard/presentation/ui/dashboards.state.svelte.ts';
  import NewDashboardForm from './NewDashboardForm.svelte';

  interface Props {
    open: boolean;
    /** The open dashboard: "Current dashboard" copies it. */
    current: { id: string; name: string } | null;
    onCreate: (name: string, start: DashboardStart, makeDefault: boolean) => void | Promise<void>;
    onClose: () => void;
  }

  let { open, current, onCreate, onClose }: Props = $props();
</script>

<!-- The owner keeps it mounted and drives `open`: the exit motion plays. The form starts again at
     each opening. -->
<ScyllaDialog
  {open}
  onOpenChange={next => !next && onClose()}
  title={t(messages.newDashboard)}
  size="xl"
>
  <NewDashboardForm {current} {onCreate} {onClose} />
</ScyllaDialog>
