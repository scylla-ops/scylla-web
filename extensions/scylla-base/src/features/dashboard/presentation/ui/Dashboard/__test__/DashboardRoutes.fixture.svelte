<script lang="ts">
  import { routePathname } from '@scylla/core-sdk';
  import DashboardPanel from '../../DashboardPanel/DashboardPanel.svelte';
  import DashboardPage from '../Dashboard.page.svelte';
</script>

<!-- As the router with reduced motion: the old page goes in the same update as the change of URL. -->
<DashboardPanel />
{#key routePathname()}
  <DashboardPage />
{/key}
