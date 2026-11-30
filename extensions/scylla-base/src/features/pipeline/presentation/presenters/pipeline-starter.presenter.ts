import type { MessageDescriptor } from '@lingui/core';
import ContainerIcon from '@lucide/svelte/icons/container';
import FlaskConicalIcon from '@lucide/svelte/icons/flask-conical';
import RocketIcon from '@lucide/svelte/icons/rocket';
import SquareDashedIcon from '@lucide/svelte/icons/square-dashed';
import type { LucideIcon } from '@scylla/ui';
import {
  PIPELINE_STARTER_IDS,
  type PipelineStarterId,
} from '@base/features/pipeline/domain/structs/pipeline-starter.struct.ts';
import { starterMessages as m } from '../messages/starter.messages.ts';

/** How a starter shows in a menu, a card or a row of the command bar. `null`: the blank pipeline. */
export interface StarterView<Id extends PipelineStarterId | null = PipelineStarterId> {
  id: Id;
  icon: LucideIcon;
  title: MessageDescriptor;
  description: MessageDescriptor;
}

const VIEWS: Record<PipelineStarterId, Omit<StarterView, 'id'>> = {
  tests: { icon: FlaskConicalIcon, title: m.testsTitle, description: m.testsDescription },
  'docker-image': {
    icon: ContainerIcon,
    title: m.dockerImageTitle,
    description: m.dockerImageDescription,
  },
  deploy: { icon: RocketIcon, title: m.deployTitle, description: m.deployDescription },
};

/** The three starters, in the order of the use cases of the welcome. */
export const STARTER_VIEWS: readonly StarterView[] = PIPELINE_STARTER_IDS.map(id => ({
  id,
  ...VIEWS[id],
}));

export const BLANK_STARTER_VIEW: StarterView<null> = {
  id: null,
  icon: SquareDashedIcon,
  title: m.blankTitle,
  description: m.blankDescription,
};
