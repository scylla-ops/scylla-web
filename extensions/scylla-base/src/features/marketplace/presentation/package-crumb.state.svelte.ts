/** The name of the package of the page, for its breadcrumb. */
let name = $state<string | undefined>();

export const packageCrumbName = () => name;

export const setPackageCrumbName = (next: string | undefined) => {
  name = next;
};
