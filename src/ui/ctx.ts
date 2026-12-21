import { createContext, useContext } from 'react';
import type { AppData, DayLog, ISO, Lang } from '../types';
import type { Forecast } from '../engine/cycle';
import type { T } from '../i18n';
import type { Room } from './Us';

export interface Ctx {
  data: AppData;
  update: (fn: (d: AppData) => AppData) => void;
  setLog: (iso: ISO, patch: Partial<DayLog> | null) => void;
  t: T;
  lang: Lang;
  today: ISO;
  forecast: Forecast;
  openLog: (iso: ISO) => void;
  go: (tab: 'today' | 'calendar' | 'insights' | 'settings' | 'learn' | 'chat' | 'us', opts?: { editPeriods?: boolean }) => void;
  calEdit: boolean;
  lock: () => void;
  toast: (msg: string) => void;
  /** The couple's room, when partner sharing is on. */
  room: Room | null;
}

export const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);

/** Remove empty fields so a cleared day disappears from storage. */
export function cleanLog(l: DayLog): DayLog | null {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(l)) {
    if (v == null || v === '' || (Array.isArray(v) && v.length === 0)) continue;
    out[k] = v;
  }
  return Object.keys(out).length ? (out as DayLog) : null;
}
