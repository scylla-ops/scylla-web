<script lang="ts">
  import {
    Card,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import type { FragmentParameter } from '@base/features/pipeline/domain/entities/fragment.entity.ts';
  import { libraryMessages } from '@base/features/pipeline/presentation/messages/library.messages.ts';
  import ParameterKey from '../ParameterKey.svelte';

  interface Props {
    parameters: FragmentParameter[];
  }

  let { parameters }: Props = $props();
</script>

<Card class="flex flex-col gap-4 p-4">
  <h2>{t(libraryMessages.parameters)}</h2>
  {#if parameters.length}
    <!-- A table in a card with a border: no frame of its own, room for the focus rings. The
         negative margin puts the header at the same distance from the edge as the card title. -->
    <div class="relative -m-1.5 overflow-x-auto p-1.5">
      <Table class="text-xs">
        <TableHeader>
          <TableRow>
            <TableHead>{t(libraryMessages.parameterName)}</TableHead>
            <TableHead>{t(libraryMessages.parameterDefault)}</TableHead>
            <TableHead>{t(libraryMessages.parameterDescription)}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {#each parameters as parameter (parameter.key)}
            <TableRow>
              <TableCell><ParameterKey {parameter} /></TableCell>
              <TableCell class="font-mono">
                {#if parameter.kind === 'secret'}
                  <span class="rounded-full border px-2 py-0.5 font-sans font-medium">
                    {t(libraryMessages.secretRequired)}
                  </span>
                {:else}
                  {parameter.default}
                {/if}
              </TableCell>
              <TableCell class="whitespace-normal text-muted-foreground">
                {parameter.description ?? ''}
              </TableCell>
            </TableRow>
          {/each}
        </TableBody>
      </Table>
    </div>
  {:else}
    <p class="text-xs text-muted-foreground">{t(libraryMessages.noParameter)}</p>
  {/if}
</Card>
