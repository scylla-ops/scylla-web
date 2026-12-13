import { msg } from '@lingui/core/macro';

/** The starters of a new pipeline: the menu of the editor and the empty list of a project. */
export const starterMessages = {
  starters: msg`Starters`,
  startFrom: msg`Start from`,
  blankTitle: msg`Blank pipeline`,
  blankDescription: msg`Two example steps that you replace with your own.`,
  testsTitle: msg`Run the tests at each push`,
  testsDescription: msg`Installs the dependencies and runs the tests. After Create, you add its push trigger.`,
  dockerImageTitle: msg`Build and push a Docker image`,
  dockerImageDescription: msg`Builds the image of the repository on the runner and pushes it to your registry.`,
  deployTitle: msg`Deploy an app`,
  deployDescription: msg`Runs the tests, then runs your deploy command on your server over SSH.`,
  replaceTitle: msg`Replace this pipeline?`,
  replaceBody: msg`The starter replaces the steps and the name of the pipeline. Your changes are lost.`,
  replace: msg`Replace`,
  orStartFrom: msg`Or start from a common case`,
};
