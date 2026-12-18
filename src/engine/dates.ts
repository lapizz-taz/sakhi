import type { ISO } from '../types';

const MS_DAY = 86_400_000;

/** Calendar date -> integer day number (timezone-independent). */
export const toDay = (iso: ISO): number =>
  Math.floor(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / MS_DAY);

export const fromDay = (d: number): ISO => new Date(d * MS_DAY).toISOString().slice(0, 10);

export const addDays = (iso: ISO, n: number): ISO => fromDay(toDay(iso) + n);

export const diffDays = (a: ISO, b: ISO): number => toDay(a) - toDay(b);

export const isoOf = (d: Date): ISO =>
  fromDay(Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / MS_DAY));

export const todayISO = (): ISO => isoOf(new Date());

/** Local Date at the given time on that calendar day (for notifications). */
export const localDateAt = (iso: ISO, hhmm: string): Date => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10), h, m, 0, 0);
};

/** Weekday 0=Sun..6=Sat of a calendar date. */
export const weekday = (iso: ISO): number => new Date(toDay(iso) * MS_DAY).getUTCDay();
