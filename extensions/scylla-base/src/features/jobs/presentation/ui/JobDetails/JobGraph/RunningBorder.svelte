<!-- svelte-check gives no type to a component with no script. -->
<script lang="ts"></script>

<!--
  A light that runs round the border of a node in progress. With reduced motion, the border of the
  node stays, with no light. The parent is `relative` and gives its radius.
-->
<span
  aria-hidden="true"
  data-slot="running-border"
  class="running-border pointer-events-none absolute -inset-0.5 rounded-[inherit]"
></span>

<style>
  @property --job-node-angle {
    syntax: '<angle>';
    inherits: false;
    initial-value: 0deg;
  }

  /* The mask keeps the padding only: the gradient shows as a border of 2.5 px. */
  .running-border {
    padding: 2.5px;
    background: conic-gradient(
      from var(--job-node-angle),
      transparent 0 55%,
      var(--status-running) 92%,
      transparent
    );
    mask:
      linear-gradient(#000 0 0) content-box exclude,
      linear-gradient(#000 0 0);
    animation: job-node-turn 2s linear infinite;
  }

  @keyframes job-node-turn {
    to {
      --job-node-angle: 360deg;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .running-border {
      display: none;
    }
  }

  /* The reduced motion of the app (`motion.store.ts` of `@scylla/ui`). */
  :global([data-motion='reduce']) .running-border {
    display: none;
  }
</style>
