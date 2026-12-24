import { msg } from '@lingui/core/macro';

/** The tooltips of the links of the widgets: what a click opens. The buttons of an empty widget. */
export const linkMessages = {
  newPipeline: msg`New pipeline`,
  newProject: msg`New project`,
  openJob: msg({ context: 'widget link', message: 'Open the job' }),
  openJobs: msg({ context: 'widget link', message: 'Open the jobs of this pipeline' }),
  openTriggers: msg({ context: 'widget link', message: 'Open the triggers of this pipeline' }),
  openRunner: msg({ context: 'widget link', message: 'Open the runner' }),
  openRunners: msg({ context: 'widget link', message: 'Open the runners' }),
  openProject: msg({ context: 'widget link', message: 'Open the project' }),
  openProjects: msg({ context: 'widget link', message: 'Open the projects' }),
  openIntegrations: msg({ context: 'widget link', message: 'Open the integrations' }),
  openNode: (node: string) =>
    msg({ context: 'widget link', message: `Open the logs of ${node} in the newest job` }),
  showDay: (day: string) =>
    msg({ context: 'widget link', message: `Show ${day} on the dashboard` }),
  showWeek: (day: string) =>
    msg({ context: 'widget link', message: `Show the week of ${day} on the dashboard` }),
};
