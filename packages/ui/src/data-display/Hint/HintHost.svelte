<script lang="ts">
  import { Tooltip, TooltipContent } from '../../primitives/index.ts';
  import { HintHostState } from './hint-host.state.svelte.ts';

  const id = $props.id();
  const hint = new HintHostState(id);

  $effect(hint.listen);
  $effect(hint.follow);
</script>

<!--
  The one tooltip of each `data-hint={text}` of the app: a cut text, or what an icon means. Mounted
  once, beside the toasts. `HintHostState` alone closes it: bits-ui would close it on the click that comes
  after a tap.
-->
<Tooltip
  open={hint.open}
  onOpenChange={open => {
    if (!open) hint.close();
  }}
  disableHoverableContent
>
  <TooltipContent
    {id}
    customAnchor={hint.target?.element ?? null}
    sideOffset={6}
    onInteractOutside={event => event.preventDefault()}
    data-hint-panel
    class="pointer-events-none max-w-[min(20rem,calc(100vw-1rem))] text-pretty wrap-anywhere whitespace-pre-line"
  >
    {hint.target?.text}
  </TooltipContent>
</Tooltip>
