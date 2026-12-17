import { describe, it, expect } from 'vitest';
import { dashboardView } from './presentation/ui/dashboard-view.state.svelte.ts';
import { DashboardModule } from './dashboard.module.ts';

describe('DashboardModule', () => {
  it('gives the top bar the name of the open dashboard, with the key of its panel', () => {
    const crumb = DashboardModule.shell.secondSidebarPanelCrumbs.dashboard;
    expect(Object.keys(DashboardModule.shell.secondSidebarPanels)).toEqual(['dashboard']);

    const detach = dashboardView.show(() => ({
      id: 'dash-7',
      name: 'Release day',
      widgets: [],
      visibility: 'private',
    }));
    expect(crumb()).toBe('Release day');
    detach();
    expect(crumb()).toBeUndefined();
  });

  it('keeps the crumb "Dashboard" of its routes, for a phone', () => {
    const labels = DashboardModule.routes.workspace.map(route =>
      route.breadcrumb({ dashboardId: 'dash-7' }),
    );

    expect(labels).toEqual([
      { label: expect.objectContaining({ message: 'Dashboard' }) },
      { label: expect.objectContaining({ message: 'Dashboard' }) },
    ]);
  });
});
