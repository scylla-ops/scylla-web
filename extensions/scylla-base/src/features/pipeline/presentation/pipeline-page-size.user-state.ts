import { userState } from '@platform/user-state';
import { decodePageSizeChoice, type PageSizeChoice } from '@scylla/ui/structs';

export const PIPELINE_PAGE_SIZE_KEY = 'scylla.pipelines.page-size';

const readLocal = (): PageSizeChoice | null => {
  try {
    return decodePageSizeChoice(
      JSON.parse(globalThis.localStorage?.getItem(PIPELINE_PAGE_SIZE_KEY) ?? 'null'),
    );
  } catch {
    return null;
  }
};

const writeLocal = (choice: PageSizeChoice) => {
  try {
    globalThis.localStorage?.setItem(PIPELINE_PAGE_SIZE_KEY, JSON.stringify(choice));
  } catch {
    // The choice still lasts until the page is left.
  }
};

/** `pipeline.module.ts` imports this file: the key is defined before the read of the server. */
const state = userState.define<PageSizeChoice>({
  key: 'pipeline-page-size',
  decode: decodePageSizeChoice,
  readLocal,
  writeLocal: (_, choice) => writeLocal(choice),
});

/** The rows per page of the pipelines list that the person picked: `auto` until a pick. */
export const pipelinePageSize = {
  read: (): PageSizeChoice => readLocal() ?? 'auto',
  save: (choice: PageSizeChoice) => {
    writeLocal(choice);
    state.save(choice);
  },
};
