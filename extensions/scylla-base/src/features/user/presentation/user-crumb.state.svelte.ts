/** The name of the user of the page, for its breadcrumb. */
let name = $state<string | undefined>();

export const userCrumbName = () => name;

export const setUserCrumbName = (next: string | undefined) => {
  name = next;
};
