import { msg } from '@lingui/core/macro';

/** The headers of the tables that give the values of the charts. */
export const chartDataMessages = {
  hour: msg({ context: 'chart data', message: 'Hour' }),
  day: msg({ context: 'chart data', message: 'Day' }),
  week: msg({ context: 'chart data', message: 'Week' }),
  minutes: msg({ context: 'chart data', message: 'Run minutes' }),
  busySlots: msg({ context: 'chart data', message: 'Busy slots (average)' }),
  cpu: msg({ context: 'chart data', message: 'CPU' }),
  ram: msg({ context: 'chart data', message: 'RAM' }),
};
