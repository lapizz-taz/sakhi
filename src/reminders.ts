/** Local (on-device) notifications. Rescheduled whenever data or settings change. */
import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import type { AppData } from './types';
import type { Forecast } from './engine/cycle';
import { addDays, localDateAt } from './engine/dates';
import { fmtDate, makeT } from './i18n';

const native = () => Capacitor.isNativePlatform();

export async function ensurePermission(): Promise<boolean> {
  if (!native()) return false;
  let p = await LocalNotifications.checkPermissions();
  if (p.display === 'prompt' || p.display === 'prompt-with-rationale') p = await LocalNotifications.requestPermissions();
  return p.display === 'granted';
}

export function buildNotifications(data: AppData, f: Forecast, now = new Date()): LocalNotificationSchema[] {
  const { reminders: r, lang } = data.settings;
  const t = makeT(lang);
  const out: LocalNotificationSchema[] = [];
  const title = t('app_name');
  const discreetBody = 'You have a reminder';
  let id = 100;
  const at = (iso: string, time = '09:00') => localDateAt(iso, time);
  const push = (date: Date, body: string) => {
    if (date.getTime() <= now.getTime()) return;
    out.push({ id: id++, title, body: r.discreet ? discreetBody : body, schedule: { at: date, allowWhileIdle: true } });
  };

  if (!f.empty && !data.settings.pregnancy) {
    const cycles = [f.current!, ...f.future];
    for (const c of f.future) {
      if (r.periodBefore) {
        push(at(addDays(c.start, -r.periodDaysBefore)), `${t('next_period')}: ${fmtDate(c.start, lang)} (${t('plus_minus', { n: c.startPlusMinus })})`);
      }
      if (r.pms !== false && c.offset === 1) {
        const n = Math.max(r.periodDaysBefore + 2, 4);
        push(at(addDays(c.start, -n), '19:00'), t('n_pms', { n }));
      }
      if (r.periodDay !== false && c.offset === 1 && f.lateDays === 0) push(at(c.start, '08:30'), t('n_period_day'));
      if (r.late && c.offset === 1 && f.lateDays === 0) {
        push(at(addDays(c.start, c.startPlusMinus + 1)), t('n_late'));
      }
    }
    // On hormonal birth control the fertile window is not meaningful, so no fertile reminders.
    if (r.fertile && !f.hormonal) {
      for (const c of cycles) {
        push(at(c.fertile.start), `${t('fertile_window')}: ${fmtDate(c.fertile.start, lang)} – ${fmtDate(c.fertile.end, lang)}`);
        push(at(c.ovulation), `${t('ovulation')}: ${fmtDate(c.ovulation, lang)}`);
      }
    }
  }

  const [dh, dm] = r.dailyTime.split(':').map(Number);
  if (r.dailyLog) {
    out.push({ id: 10, title, body: r.discreet ? discreetBody : t('n_daily'),
      schedule: { on: { hour: dh, minute: dm }, allowWhileIdle: true } });
  }
  data.meds.forEach((m, i) => {
    if (!m.remind) return;
    const [h, mi] = m.time.split(':').map(Number);
    out.push({ id: 20 + i, title, body: r.discreet ? discreetBody : `${t('medication')}: ${m.name}`,
      schedule: { on: { hour: h, minute: mi }, allowWhileIdle: true } });
  });
  return out;
}

export async function reschedule(data: AppData, f: Forecast) {
  if (!native()) return;
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
    const list = buildNotifications(data, f);
    if (!list.length) return;
    if (!(await ensurePermission())) return;
    await LocalNotifications.schedule({ notifications: list });
  } catch (e) {
    console.warn('reminder scheduling failed', e);
  }
}

export async function cancelAll() {
  if (!native()) return;
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
}

export type PermState = 'granted' | 'denied' | 'prompt' | 'web';
export async function permissionState(): Promise<PermState> {
  if (!native()) return 'web';
  const p = await LocalNotifications.checkPermissions();
  return p.display === 'granted' ? 'granted' : p.display === 'denied' ? 'denied' : 'prompt';
}

/** Fires one notification a few seconds from now, so the user can see reminders work. */
export async function sendTest(lang: AppData['settings']['lang']): Promise<PermState> {
  if (!native()) return 'web';
  if (!(await ensurePermission())) return 'denied';
  const t = makeT(lang);
  await LocalNotifications.schedule({ notifications: [{ id: 9, title: t('app_name'), body: t('n_test'), schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true } }] });
  return 'granted';
}
