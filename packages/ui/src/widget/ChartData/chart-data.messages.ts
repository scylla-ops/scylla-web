import { msg } from '@lingui/core/macro';

export const chartDataMessages = {
  showData: msg`Show the data as a table`,
  showDataOf: (title: string) => msg`Show the data of ${title} as a table`,
  dataOf: (title: string) => msg`Data of ${title}`,
};
