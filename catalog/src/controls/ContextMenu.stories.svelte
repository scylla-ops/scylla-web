<script module lang="ts">
  import CopyIcon from '@lucide/svelte/icons/copy';
  import GitBranchIcon from '@lucide/svelte/icons/git-branch';
  import HashIcon from '@lucide/svelte/icons/hash';
  import LinkIcon from '@lucide/svelte/icons/link';
  import ListChecksIcon from '@lucide/svelte/icons/list-checks';
  import PencilIcon from '@lucide/svelte/icons/pencil';
  import PlayIcon from '@lucide/svelte/icons/play';
  import RotateCcwIcon from '@lucide/svelte/icons/rotate-ccw';
  import TrashIcon from '@lucide/svelte/icons/trash-2';
  import { ContextMenu, type ContextMenuGroup } from '@scylla/ui';
  import {
    Table,
    TableBody,
    TableCell,
    TableFrame,
    TableHead,
    TableHeader,
    TableRow,
  } from '@scylla/ui/primitives';
  import { defineMeta } from '@storybook/addon-svelte-csf';

  const { Story } = defineMeta({ title: 'Controls/ContextMenu', component: ContextMenu });

  const noop = () => {};

  const PIPELINE: ContextMenuGroup[] = [
    {
      label: 'Pipeline',
      items: [
        { label: 'Run', icon: PlayIcon, shortcut: 'R', onSelect: noop },
        {
          label: 'Run with',
          icon: GitBranchIcon,
          value: 'main',
          groups: [
            {
              items: [
                { label: 'main', checked: true, onSelect: noop },
                { label: 'release/0.8', onSelect: noop },
              ],
            },
          ],
        },
        { label: 'Edit', icon: PencilIcon, shortcut: 'E', onSelect: noop },
        { label: 'Rerun', icon: RotateCcwIcon, disabled: true, onSelect: noop },
      ],
    },
    {
      items: [
        { label: 'Copy ID', icon: HashIcon, onSelect: noop },
        { label: 'Copy link', icon: LinkIcon, onSelect: noop },
      ],
    },
    { items: [{ label: 'View jobs', icon: ListChecksIcon, onSelect: noop }] },
    {
      items: [
        { label: 'Delete', icon: TrashIcon, variant: 'destructive', dialog: true, onSelect: noop },
      ],
    },
  ];

  const ROWS = ['build', 'deploy-web', 'e2e-checkout'];
</script>

<Story name="Open on a row" asChild>
  <div class="h-96 w-72">
    <div data-context-menu-target class="w-40 rounded-md border p-2 text-sm">
      deploy-web
      <ContextMenu groups={PIPELINE} label="deploy-web" open />
    </div>
  </div>
</Story>

<Story name="Right click a row" asChild>
  <div class="h-96">
    <TableFrame>
      <Table>
        <TableHeader>
          <TableRow><TableHead>Pipeline</TableHead></TableRow>
        </TableHeader>
        <TableBody>
          {#each ROWS as name (name)}
            <TableRow>
              <TableCell>
                {name}
                <ContextMenu
                  label={name}
                  groups={[
                    { items: [{ label: 'Run', icon: PlayIcon, onSelect: noop }] },
                    { items: [{ label: 'Copy name', icon: CopyIcon, onSelect: noop }] },
                    {
                      items: [
                        {
                          label: 'Delete',
                          icon: TrashIcon,
                          variant: 'destructive',
                          dialog: true,
                          onSelect: noop,
                        },
                      ],
                    },
                  ]}
                />
              </TableCell>
            </TableRow>
          {/each}
        </TableBody>
      </Table>
    </TableFrame>
  </div>
</Story>
