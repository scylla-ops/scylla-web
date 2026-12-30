<script lang="ts">
  import { Label, Switch } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { currentMotionPreference, setMotionPreference } from '@scylla/ui/stores';
  import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';
</script>

<!-- Off: the app follows the setting of the operating system. On: no animation, whatever it says. -->
<Label class="flex w-fit cursor-pointer items-center gap-2.5 font-medium">
  <Switch
    bind:checked={
      () => currentMotionPreference() === 'reduce',
      next => setMotionPreference(next ? 'reduce' : 'system')
    }
  />
  {t(userMessages.reduceMotion)}
</Label>
