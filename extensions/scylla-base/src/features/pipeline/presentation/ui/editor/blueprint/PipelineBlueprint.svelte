<script lang="ts">
  import type { Snippet } from 'svelte';
  import { SvelteFlowProvider } from '@xyflow/svelte';
  import { createQuery } from '@scylla/core-sdk';
  import { t } from '@scylla/ui/i18n';
  import { ResizableHandle, ResizablePane, ResizablePaneGroup } from '@scylla/ui/primitives';
  import { createCompactContainer, createDialogTarget } from '@scylla/ui/state';
  import { cn } from '@scylla/ui/utils';
  import {
    latestVersion,
    valuesOf,
    type FragmentEntity,
    type FragmentLink,
  } from '@base/features/pipeline/domain/entities/fragment.entity.ts';
  import type { PipelineNodeEntity } from '@base/features/pipeline/domain/entities/pipeline-node.entity.ts';
  import type { PipelineLayout } from '@base/features/pipeline/domain/structs/pipeline-layout.struct.ts';
  import type { NodePlaces } from './node-places.state.svelte.ts';
  import { createBlueprint, type Blueprint } from './blueprint.state.svelte.ts';
  import { createNodeAppearancePreference } from './canvas/node-appearance-preference.state.svelte.ts';
  import { nodeTemplateQueries } from '@base/features/pipeline/presentation/pipeline.queries.ts';
  import { createQuickAdd } from '@base/features/pipeline/presentation/ui/editor/blueprint/catalog/QuickAddMenu/quick-add.state.svelte.ts';
  import BlueprintCanvas from './canvas/BlueprintCanvas.svelte';
  import { catalogEntries, catalogText } from '@base/features/pipeline/presentation/presenters/catalog.presenter.ts';
  import PaletteDragGhost from './palette-drag/PaletteDragGhost.svelte';
  import { createPaletteDrag } from './palette-drag/palette-drag.state.svelte.ts';
  import { NODE_APPEARANCE_VIEWS, nodePositionAt } from './canvas/nodes/node-appearances.registry.ts';
  import { nearestFreeSpot } from '@base/features/pipeline/presentation/presenters/blueprint-geometry.presenter.ts';
  import BlueprintSidePanel from './side-panel/BlueprintSidePanel.svelte';
  import { pipelineMessages } from '@base/features/pipeline/presentation/messages/pipeline.messages.ts';
  import { firstProposal } from '@base/features/pipeline/presentation/presenters/fragment.presenter.ts';
  import { createEditorLibrary } from './editor-library.state.svelte.ts';
  import SaveFragmentDialog from './SaveFragmentDialog/SaveFragmentDialog.svelte';
  import UpdateNotice from './canvas/UpdateNotice.svelte';

  interface Props {
    nodes: PipelineNodeEntity[];
    pipelineName: string;
    projectId?: string;
    /** The saved pipeline: its start node opens the panel of what starts it. None for a new pipeline. */
    pipelineId?: string;
    onNodesChange: (nodes: PipelineNodeEntity[]) => void;
    /** The fragments that the pipeline links. None: the nodes are drawn one by one. */
    links?: FragmentLink[];
    onLinksChange?: (links: FragmentLink[]) => void;
    /** `false`: the pipeline is not saved yet, so it cannot link a fragment. */
    linkable?: boolean;
    savedLayout?: PipelineLayout | null;
    places?: NodePlaces;
    /** Called once: the graph is fitted in the canvas at its final size. */
    onReady?: () => void;
    /** The graph only shows the pipeline: no edit. A click opens a node, a move saves its place. */
    locked?: boolean;
    /** The nodes are an older version than the one the page talks about: they are faded. */
    dimmed?: boolean;
    /** Over the canvas, in place of the notice of the repeated ids. */
    notice?: Snippet;
    /** A `ResizablePane` of order 2, in place of the palette and the inspector. It reads what is inspected. */
    sidePanel?: Snippet<[Blueprint]>;
  }

  let {
    nodes,
    pipelineName,
    projectId,
    pipelineId,
    onNodesChange,
    links = [],
    onLinksChange,
    linkable = false,
    savedLayout,
    places,
    onReady,
    locked = false,
    dimmed = false,
    notice,
    sidePanel,
  }: Props = $props();

  /** Narrower than this, the side panel goes under the canvas: beside it, its rows do not fit. */
  const STACK_BELOW_PX = 640;
  const width = createCompactContainer(STACK_BELOW_PX);
  const stacked = $derived(width.isCompact);

  /** The panes have their sizes: the canvas mounts at its final width, and fits only once. */
  let laidOut = $state(false);
  /** The view is fitted: from now on, a change of the panes is animated. */
  let ready = $state(false);

  const blueprint = createBlueprint({
    nodes: () => nodes,
    pipelineName: () => pipelineName,
    // Read at call time, so a swapped callback is the one called.
    onNodesChange: next => onNodesChange(next),
    links: () => links,
    onLinksChange: next => onLinksChange?.(next),
    savedLayout: () => savedLayout,
    get places() {
      return places;
    },
    locked: () => locked,
    startPanel: () => !!pipelineId,
  });

  const appearance = createNodeAppearancePreference();

  const library = createEditorLibrary(blueprint);
  const proposal = $derived(locked ? null : firstProposal(blueprint.links, library.fragmentOf));

  interface SaveTarget {
    nodes: PipelineNodeEntity[];
    /** `false`: a port leaves the nodes, so a block cannot take their place. */
    replaceable: boolean;
  }

  /**
   * What the save dialog is about: read when it opens, so a change of the selection or of the graph
   * does not alter it. The save itself takes the nodes away, while the dialog closes.
   */
  const saving = createDialogTarget<SaveTarget>();
  const saveNodes = $derived(
    linkable && !locked
      ? (nodes: PipelineNodeEntity[]) =>
          saving.open({ nodes, replaceable: !blueprint.portLeaving(nodes.map(node => node.id)) })
      : undefined,
  );
  const saveSelection = $derived(saveNodes && (() => saveNodes(blueprint.selectedNodes)));

  const placeSaved = (fragment: FragmentEntity, replace: boolean) => {
    if (!replace || !saving.current) return;
    const { nodes } = saving.current;
    const version = latestVersion(fragment);
    blueprint.replaceWithBlock(
      nodes.map(node => node.id),
      { fragment, version, values: valuesOf(nodes, version.parameters) },
    );
  };

  const templatesQuery = createQuery(() => ({
    ...nodeTemplateQueries.list(),
    meta: { toastsLoadError: true },
  }));
  const entries = $derived(catalogEntries(templatesQuery.data ?? []));

  const drag = createPaletteDrag();

  const quickAdd = createQuickAdd({
    entries: () => entries,
    resolve: catalogText,
    onPick: (entry, request) => {
      const { anchor } = NODE_APPEARANCE_VIEWS[appearance.current];
      blueprint.inspect(
        blueprint.addNode(entry.nodeId, entry.definition, {
          ...request.link,
          position: nearestFreeSpot(
            blueprint.flowNodes.map(({ position, measured }) => ({
              ...position,
              width: measured?.width ?? 0,
              height: measured?.height ?? 0,
            })),
            nodePositionAt(appearance.current, request.flow),
            { width: anchor.x * 2, height: anchor.y * 2 },
          ),
        }),
      );
    },
  });
</script>

<!--
  The provider lets the canvas convert screen points to the graph's. The side panel is right of the
  canvas, or under it in a narrow blueprint (`stacked`, measured on the blueprint, not the viewport).
-->
<!-- Paneforge saves the size of the panels in `paneforge:scylla.blueprint.side-panel` (tracker registry). -->
<SvelteFlowProvider>
  <div class="h-full" {@attach width.measure}>
    <ResizablePaneGroup
      direction={stacked ? 'vertical' : 'horizontal'}
      autoSaveId="scylla.blueprint.side-panel"
      onLayoutChange={() => {
        laidOut = true;
      }}
      class={cn('overflow-hidden', !ready && '[&>[data-pane]]:transition-none')}
    >
      <!-- A container: a notice sits beside the toolbar of the canvas only when both fit. -->
      <ResizablePane id="blueprint-canvas" order={1} class="@container relative">
        {#if laidOut}
          <BlueprintCanvas
            {blueprint}
            {appearance}
            {quickAdd}
            {drag}
            {entries}
            {dimmed}
            {pipelineId}
            fragmentOf={library.fragmentOf}
            onAddFragment={(fragment, placement) => library.add(fragment, placement)}
            onReady={() => {
              ready = true;
              onReady?.();
            }}
          />
        {/if}
        {#if notice}
          {@render notice()}
        {:else if blueprint.repeated}
          <p
            role="alert"
            class="absolute inset-x-4 top-4 z-10 rounded-md border border-destructive/40 bg-card px-3 py-2 text-sm text-destructive shadow-xs"
          >
            {t(pipelineMessages.repeatedHint)}
          </p>
        {:else if proposal}
          {@const { blockId, fragment, version } = proposal}
          <UpdateNotice {fragment} {version} onReview={() => blueprint.inspect(blockId)} />
        {/if}
      </ResizablePane>
      <ResizableHandle />
      {#if sidePanel}
        {@render sidePanel(blueprint)}
      {:else}
        <BlueprintSidePanel
          {blueprint}
          {entries}
          {library}
          {linkable}
          {projectId}
          {pipelineId}
          {drag}
          {stacked}
          onSaveSelection={saveSelection}
          onSaveNode={saveNodes && (node => saveNodes([node]))}
          onAdd={entry => blueprint.inspect(blueprint.addNode(entry.nodeId, entry.definition))}
        />
      {/if}
    </ResizablePaneGroup>
  </div>
  <PaletteDragGhost {drag} />
  {#if saving.shown}
    <SaveFragmentDialog
      open={saving.current !== null}
      onOpenChange={open => {
        if (!open) saving.close();
      }}
      nodes={saving.shown.nodes}
      replaceable={saving.shown.replaceable}
      {library}
      {pipelineName}
      onSaved={placeSaved}
    />
  {/if}
</SvelteFlowProvider>
