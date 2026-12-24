<script lang="ts">
  interface Props {
    labels: readonly [string, string, string];
  }

  let { labels }: Props = $props();
</script>

<!-- A narrow chart shows the two ends only. -->
<div class="@container">
  <div class="flex justify-between text-xs whitespace-nowrap text-muted-foreground tabular-nums">
    {#each labels as label, index (index)}
      <span class={index === 1 ? '@max-[11rem]:hidden' : undefined}>{label}</span>
    {/each}
  </div>
</div>
