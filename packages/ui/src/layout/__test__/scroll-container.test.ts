// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const WORKSPACE = join(dirname(fileURLToPath(import.meta.url)), '../../../../..');
const CLASS_STRING = /(?<=["'`}])[^"'`{}\n]*(?=["'`{])/g;
const SCROLLS = /(?:^|\s)(?:\S*:)?!?overflow-(?:[xy]-)?(?:auto|scroll)!?(?=\s|$)/;
const POSITIONED = /(?:^|\s)!?(?:relative|absolute|fixed|sticky)!?(?=\s|$)/;
const PADDED = /(?:^|\s)(?:\S*:)?!?p[xytrblse]?-\S+(?=\s|$)/;

const POSITIONED_ELSEWHERE: Record<string, string> = {
  'packages/ui/src/primitives/dialog/dialog-content.svelte':
    '`CENTERED_DIALOG_CLASS` makes it `fixed`; a `relative` in the same `cn()` would replace it',
  'packages/ui/src/primitives/alert-dialog/alert-dialog-content.svelte':
    '`CENTERED_DIALOG_CLASS` makes it `fixed`; a `relative` in the same `cn()` would replace it',
};

/**
 * The files of the scrollers with no padding, and why. A scroller clips the focus ring of a
 * control at its edge: give it room (`-m-1 p-1`, see `packages/ui/AGENTS.md`). "measured, no
 * defect": a browser measure found no cut ring. `SEEDED: not measured` entries are open
 * questions: measure the scroller in a browser, then give it room or a reason.
 */
const NO_RING_ROOM: Record<string, string> = {
  'packages/ui/src/data-display/DataTable/DataTable.svelte': 'measured, no defect',
  'packages/ui/src/primitives/code-snippet/code-snippet.svelte': 'measured, no defect',
  'packages/ui/src/primitives/combobox/combobox-content.svelte': 'measured, no defect',
  'packages/ui/src/primitives/command/command-list.svelte': 'measured, no defect',
  'packages/ui/src/primitives/select/select-content.svelte': 'measured, no defect',
  'packages/ui/src/primitives/sidebar/sidebar-content.svelte': 'measured, no defect',
  'extensions/scylla-base/src/features/jobs/presentation/ui/Jobs.page.svelte':
    'measured, no defect',
  'extensions/scylla-base/src/features/pipeline/presentation/ui/editor/ExportPipelineDialog/ExportPipelineDialog.svelte':
    'measured, no defect',
  'extensions/scylla-base/src/features/apps/presentation/ui/components/AddAppDialog/RolesStep.svelte':
    'SEEDED: not measured',
  'extensions/scylla-base/src/features/dashboard/presentation/ui/DashboardPanel/ViewPanel.svelte':
    'SEEDED: not measured',
  'extensions/scylla-base/src/features/dashboard/presentation/ui/widgets/QuickActionsWidget/QuickActionsWidget.svelte':
    'SEEDED: not measured',
  'extensions/scylla-base/src/features/membership/presentation/ui/components/ChangeRolesDialog/ChangeRolesForm.svelte':
    'measured, no defect',
  'extensions/scylla-base/src/features/pipeline/presentation/ui/editor/blueprint/side-panel/NodeInspector/NodeKindFields.svelte':
    'measured, no defect',
  'extensions/scylla-base/src/features/pipeline/presentation/ui/editor/blueprint/side-panel/SelectionPanel/SelectionPanel.svelte':
    'measured, no defect',
  'extensions/scylla-base/src/features/pipeline/presentation/ui/editor/node/NodeScriptField.svelte':
    'SEEDED: not measured',
  'extensions/scylla-base/src/features/pipeline/presentation/ui/editor/scripting/NodePane/NodeTabs.svelte':
    'the tabs fill the height of the strip and touch the editor card: they take an inset ring',
  'extensions/scylla-base/src/features/pipeline/presentation/ui/library/FragmentDetail/FragmentNodes.svelte':
    'measured, no defect',
  'extensions/scylla-base/src/features/workspace/presentation/ui/WorkspaceList/WorkspaceList.svelte':
    'measured, no defect',
  'extensions/scylla-base/src/shared/presentation/ui/data-display/CopyBox/CopyBox.svelte':
    'SEEDED: not measured',
};

/**
 * A focus ring that is larger than its control: on the box around it (`focus-within:ring-2`), or
 * on a pseudo-element that covers its row (`focus-visible:after:ring-2`).
 */
const SHOWS_RING =
  /(?:focus-within|has-\[:focus-visible\]|has-focus-visible|focus-visible:(?:after|before)):(?:ring|outline)-(?:\[|\d)/;
const SCROLL_MARGIN = /(?<=[\s"'])scroll-m[xytb]?-\d/;

/** The boxes whose control has no scroll margin of its own, and why. */
const RING_WITH_NO_MARGIN: Record<string, string> = {
  'packages/ui/src/controls/SearchSelect/SearchSelect.svelte':
    'the field fills the box: 1 px of border and 3 px of ring are the 4 px of the base margin',
  'extensions/scylla-base/src/features/pipeline/presentation/ui/editor/PipelineEditorHeader/PipelineNameField.svelte':
    'the header of the editor does not scroll',
};

const sources = ['apps', 'packages', 'sdks', 'extensions'].flatMap(dir =>
  readdirSync(join(WORKSPACE, dir), { recursive: true, encoding: 'utf8' })
    .map(path => `${dir}/${path.replaceAll('\\', '/')}`)
    .filter(
      path =>
        /\.(svelte|ts)$/.test(path) && !/node_modules|dist\/|generated\/|\.test\.ts$/.test(path),
    ),
);

const scrollers = sources.flatMap(path =>
  (readFileSync(join(WORKSPACE, path), 'utf8').match(CLASS_STRING) ?? [])
    .filter(classes => SCROLLS.test(classes))
    .map(classes => ({ path, classes: classes.trim(), positioned: POSITIONED.test(classes) })),
);

describe('an element that scrolls', () => {
  it('is searched in every class string, the frame of the tables included', () => {
    expect(scrollers.map(scroller => scroller.path)).toContain(
      'packages/ui/src/primitives/table/table-frame.ts',
    );
  });

  it('is `relative`: else an `sr-only` or other absolute descendant escapes it and stretches the page', () => {
    const unpositioned = scrollers
      .filter(scroller => !scroller.positioned && !(scroller.path in POSITIONED_ELSEWHERE))
      .map(scroller => `${scroller.path}: ${scroller.classes}`);

    expect(unpositioned, 'add `relative` to the same class string').toEqual([]);
  });

  it('gives room to the focus ring of its content: a padding, or a reason in `NO_RING_ROOM`', () => {
    const bare = scrollers
      .filter(scroller => !PADDED.test(scroller.classes) && !(scroller.path in NO_RING_ROOM))
      .map(scroller => `${scroller.path}: ${scroller.classes}`);

    expect(bare, 'add `-m-1 p-1` to the same class string').toEqual([]);
  });

  it('keeps no stale entry in `NO_RING_ROOM`', () => {
    const stale = Object.keys(NO_RING_ROOM).filter(
      path => !scrollers.some(scroller => scroller.path === path && !PADDED.test(scroller.classes)),
    );

    expect(stale).toEqual([]);
  });

  it('keeps no stale exception', () => {
    const stale = Object.keys(POSITIONED_ELSEWHERE).filter(
      path => !scrollers.some(scroller => scroller.path === path && !scroller.positioned),
    );

    expect(stale).toEqual([]);
  });
});

describe('a focus ring that is larger than its control', () => {
  const boxes = sources
    .filter(path => path.endsWith('.svelte'))
    .map(path => ({ path, source: readFileSync(join(WORKSPACE, path), 'utf8') }))
    .filter(({ source }) => SHOWS_RING.test(source));

  it('is found on the box around the control, and on a pseudo-element of the control', () => {
    const paths = boxes.map(({ path }) => path);

    expect(paths).toContain(
      'extensions/scylla-base/src/shared/presentation/ui/data-display/HighlightCard/HighlightCard.svelte',
    );
    expect(paths).toContain(
      'extensions/scylla-base/src/features/pipeline/presentation/ui/ProjectCardPipelines/ProjectCardPipelineRow.svelte',
    );
  });

  it('has a control whose scroll margin holds the box and its ring', () => {
    const bare = boxes
      .filter(({ path, source }) => !SCROLL_MARGIN.test(source) && !(path in RING_WITH_NO_MARGIN))
      .map(({ path }) => path);

    expect(boxes.length).toBeGreaterThan(5);
    expect(bare, 'add a scroll margin that holds the box, as `scroll-m-3`, to the control').toEqual([]);
  });

  it('keeps no stale exception', () => {
    const stale = Object.keys(RING_WITH_NO_MARGIN).filter(
      path => !boxes.some(box => box.path === path && !SCROLL_MARGIN.test(box.source)),
    );

    expect(stale).toEqual([]);
  });
});
