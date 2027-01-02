import { formatNumber } from '@scylla/ui/i18n';

const KILOBYTE = 1000;
const MEGABYTE = 1000 * KILOBYTE;
const GIGABYTE = 1000 * MEGABYTE;

const unitOf = (bytes: number): [value: number, unit: string] => {
  if (bytes >= GIGABYTE) return [bytes / GIGABYTE, 'gigabyte'];
  if (bytes >= MEGABYTE) return [bytes / MEGABYTE, 'megabyte'];
  return [bytes / KILOBYTE, 'kilobyte'];
};

/** A number of bytes in the locale of the app, in thousands: "0.5 kB", "14.3 MB", "1 GB". */
export const sizeOf = (bytes: number): string => {
  const [value, unit] = unitOf(bytes);
  return formatNumber(value, {
    style: 'unit',
    unit,
    unitDisplay: 'short',
    maximumFractionDigits: 1,
  });
};
