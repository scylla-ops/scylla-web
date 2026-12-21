<script module lang="ts">
  import { SecretRevealDialog } from '@scylla/ui';
  import { Button, CodeSnippet } from '@scylla/ui/primitives';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import { ownFrame } from '../own-frame.ts';

  /**
   * Show a secret one time, with a copy button. The person cannot dismiss it: the checklist closes
   * it after the secret shows.
   */
  const { Story } = defineMeta({
    title: 'Feedback/SecretRevealDialog',
    component: SecretRevealDialog,
    parameters: { layout: 'fullscreen', docs: { story: ownFrame(560) } },
  });
</script>

<script lang="ts">
  let open = $state(true);
</script>

{#snippet run()}
  <CodeSnippet value="scylla runner run --token $SCYLLA_TOKEN" />
{/snippet}

{#snippet reopen()}
  <div class="p-4"><Button variant="outline" onclick={() => (open = true)}>Open again</Button></div>
{/snippet}

<Story name="With a second step" asChild>
  {@render reopen()}
  <SecretRevealDialog
    {open}
    title="Your runner is ready"
    description="Copy the token now. You cannot see it again."
    secret="sk_live_51H8x2dLkq9Zr7"
    secretLabel="runner-eu-1"
    secondStep={{ title: 'Run the runner', content: run }}
    footerNote="You can make a new token on the page of the runner."
    onClose={() => (open = false)}
  />
</Story>

<Story name="With a note" asChild>
  {@render reopen()}
  <SecretRevealDialog
    {open}
    title="Your token is ready"
    description="Copy the token now. You cannot see it again."
    secret="sk_live_51H8x2dLkq9Zr7"
    secretLabel="ci-token"
    revealedNote="Keep it in the secrets of your CI."
    onClose={() => (open = false)}
  />
</Story>
