import { formatNumber, intlLocale, t } from '@scylla/ui/i18n';
import { ageMessages, unitMessages } from '@shared/presentation/messages/time.messages.ts';

/** The one mark of "no value", in a cell, a figure or a date. */
export const NO_VALUE = '–';

/**
 * Cached per locale, never at import time: the locale changes at runtime. The locale is the rune
 * of the UI, so a date in a template follows a switch of the language.
 */
const dateFormatters = new Map<string, Intl.DateTimeFormat>();
const relativeFormatters = new Map<string, Intl.RelativeTimeFormat>();

const getDateFormatter = (key: string, options: Intl.DateTimeFormatOptions) => {
  const cacheKey = `${intlLocale()}:${key}`;
  let formatter = dateFormatters.get(cacheKey);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(intlLocale(), options);
    dateFormatters.set(cacheKey, formatter);
  }
  return formatter;
};

const getRelativeFormatter = () => {
  const locale = intlLocale();
  let formatter = relativeFormatters.get(locale);
  if (!formatter) {
    // 'short': 'narrow' renders French as "-3 j", which reads as a negative number.
    formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' });
    relativeFormatters.set(locale, formatter);
  }
  return formatter;
};

export const calculateDuration = (createdAt: string, updatedAt: string): number => {
  const start = new Date(createdAt).getTime();
  const end = new Date(updatedAt).getTime();
  return Math.floor((end - start) / 1000);
};

/** From the start (not the creation) to the end, in seconds. `null` while pending; counts up while running. */
export const calculateExecutionDuration = (
  startedAt?: string,
  finishedAt?: string,
): number | null => {
  if (!startedAt) return null;
  const start = new Date(startedAt).getTime();
  const end = finishedAt ? new Date(finishedAt).getTime() : Date.now();
  return Math.max(0, Math.floor((end - start) / 1000));
};

type Unit = keyof typeof unitMessages;
const UNITS = [
  ['day', 86_400],
  ['hour', 3600],
  ['minute', 60],
  ['second', 1],
] as const satisfies readonly (readonly [Unit, number])[];

/** "12 min", with a no-break space. The only place that puts a unit of time after a number. */
const unitPart = (value: number, unit: Unit): string =>
  `${formatNumber(value)}\u00a0${t(unitMessages[unit])}`;

/**
 * Two units at most, and no second unit of 0: "45 s", "1 min 12 s", "2 h", "2 h 15 min", "19 d 10 h"
 * ("19 j 10 h" in French).
 */
export const formatDuration = (seconds: number): string => {
  const total = Math.max(0, Math.floor(seconds));
  const found = UNITS.findIndex(([, size]) => total >= size);
  const at = found === -1 ? UNITS.length - 1 : found;
  const [unit, size] = UNITS[at];
  const first = unitPart(Math.floor(total / size), unit);
  const next = UNITS[at + 1];
  const rest = next ? Math.floor((total % size) / next[1]) : 0;
  return next && rest > 0 ? `${first} ${unitPart(rest, next[0])}` : first;
};

/**
 * "3 h ago", or "in 3 h" for a date to come; from one day, "yesterday", "3 days ago". Under a minute,
 * "now": the clock of the server can be some seconds ahead. `now`: a ticking clock of the caller, so that the
 * text follows the time.
 */
export const getRelativeTime = (dateString: string, now: number = Date.now()): string => {
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return NO_VALUE;

  const elapsed = Math.trunc((now - date.getTime()) / 1000);
  const seconds = Math.abs(elapsed);
  if (seconds < 60) return t(ageMessages.now);

  const days = Math.floor(seconds / 86_400);
  if (days > 0) return getRelativeFormatter().format(elapsed > 0 ? -days : days, 'day');
  const age = formatCoarseDuration(seconds);
  return t(elapsed > 0 ? ageMessages.ago(age) : ageMessages.in(age));
};

export function formatDate(isoString: string | undefined): string {
  if (!isoString) return NO_VALUE;

  const date = new Date(isoString);
  if (isNaN(date.getTime())) return NO_VALUE;

  return getDateFormatter('dateTime', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).format(date);
}

/** `formatDate` with no seconds: a date that a person plans or remembers. The jobs keep the seconds. */
export function formatDateTime(isoString: string | undefined): string {
  if (!isoString) return NO_VALUE;

  const date = new Date(isoString);
  if (isNaN(date.getTime())) return NO_VALUE;

  return getDateFormatter('dateTimeShort', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).format(date);
}

export function formatDay(isoString: string | undefined): string {
  if (!isoString) return NO_VALUE;

  const date = new Date(isoString);
  if (isNaN(date.getTime())) return NO_VALUE;

  return getDateFormatter('day', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

const UTC_DAY_FORMATS = {
  full: { day: 'numeric', month: 'long', year: 'numeric' },
  day: { day: 'numeric', month: 'short' },
  month: { month: 'short' },
  weekday: { weekday: 'short', day: 'numeric', month: 'short' },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

/**
 * A day in UTC, as the server gives it: "14 Jul", "Jul", "Tue 22 Sep" with no year, for the stats, or
 * "14 July 2026" (`full`), for a sentence.
 */
export const formatUtcDay = (day: string, style: keyof typeof UTC_DAY_FORMATS = 'day'): string =>
  getDateFormatter(`utc-${style}`, { ...UTC_DAY_FORMATS[style], timeZone: 'UTC' }).format(
    new Date(day),
  );

export function formatTime(isoString: string | undefined): string {
  if (!isoString) return NO_VALUE;

  const date = new Date(isoString);
  if (isNaN(date.getTime())) return NO_VALUE;

  return getDateFormatter('time', {
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).format(date);
}

/** One unit only, for a short label: "45 s", "12 min", "3 h", "2 d" ("2 j" in French). */
export const formatCoarseDuration = (seconds: number): string => {
  if (seconds < 60) return unitPart(Math.max(0, Math.floor(seconds)), 'second');
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return unitPart(minutes, 'minute');
  if (minutes < 24 * 60) return unitPart(Math.floor(minutes / 60), 'hour');
  return unitPart(Math.floor(minutes / (24 * 60)), 'day');
};

/** The time since a date, in one unit: "12 min", for a label that says the rest ("offline for 3 h"). */
export const formatAge = (isoString: string, now: number = Date.now()): string =>
  formatCoarseDuration((now - Date.parse(isoString)) / 1000);

/** "18 h", also over a day: the labels of an axis. */
export const formatHours = (hours: number): string => unitPart(hours, 'hour');

/**
 * A time to come, short: "03:00" in the next 24 hours, else with the day ("lun. 03:00"). In the
 * time zone of the browser.
 */
export const formatUpcomingTime = (isoString: string, now: number = Date.now()): string => {
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return NO_VALUE;
  const soon = date.getTime() - now < 24 * 60 * 60 * 1000;
  return getDateFormatter(soon ? 'upcoming-time' : 'upcoming-day', {
    ...(soon ? {} : { weekday: 'short' }),
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};
