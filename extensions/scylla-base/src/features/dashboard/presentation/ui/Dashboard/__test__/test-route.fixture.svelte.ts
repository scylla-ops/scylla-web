/** The address in `$state`, as the router: a teardown that runs in the update of a write reads the old value. */
export const createTestRoute = (start: string) => {
  let pathname = $state(start);
  return {
    get pathname() {
      return pathname;
    },
    go: (to: string) => {
      pathname = to;
    },
  };
};
