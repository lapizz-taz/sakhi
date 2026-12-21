/**
 * Partner sharing.
 *
 * She chooses what to share. The app encrypts it with AES-256-GCM using a random key that exists only
 * on her phone and inside the invite link, then stores the ciphertext on a small relay server.
 * The server can't read it. Stopping sharing deletes it from the server.
 */
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import type { Forecast } from './engine/cycle';
import { addDays, diffDays, localDateAt, todayISO } from './engine/dates';
import type { AppData, ISO } from './types';
import type { Phase } from './engine/cycle';

export const API = 'https://sakhi-share.onrender.com';
export const WEB = 'https://sakhi-e3l0.onrender.com';

/** Stored inside her encrypted settings. */
export interface PartnerShare { id: string; key: string; token: string; phase: boolean; fertile: boolean; mood: boolean; note?: string; since: string; noteWidget?: boolean }

/** What the partner can see. */
export interface SharedStatus {
  v: 1;
  name?: string;
  updated: string;
  periodNow: boolean;
  periodStart?: ISO;
  next?: { date: ISO; plusMinus: number };
  late?: number;
  phase?: Phase;
  cycleDay?: number;
  fertile?: { start: ISO; end: ISO };
  mood?: string;
  note?: string;
  pregnant?: boolean;
}

export const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));

async function aes(keyB64: string) {
  return crypto.subtle.importKey('raw', unb64u(keyB64) as BufferSource, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
export async function seal(keyB64: string, obj: unknown): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(keyB64), new TextEncoder().encode(JSON.stringify(obj))));
  return b64u(iv) + '.' + b64u(ct);
}
export async function open<T = SharedStatus>(keyB64: string, blob: string): Promise<T> {
  const [iv, ct] = blob.split('.');
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64u(iv) as BufferSource }, await aes(keyB64), unb64u(ct) as BufferSource);
  return JSON.parse(new TextDecoder().decode(pt));
}

export function buildStatus(data: AppData, f: Forecast, share: PartnerShare): SharedStatus {
  const s = data.settings;
  const today = todayISO();
  const out: SharedStatus = { v: 1, name: s.name, updated: new Date().toISOString(), periodNow: f.periodOngoing };
  if (s.pregnancy) { out.pregnant = true; return out; }
  if (f.periodOngoing && f.current) out.periodStart = f.current.start;
  if (f.nextPeriod) out.next = { date: f.nextPeriod.date, plusMinus: f.nextPeriod.plusMinus };
  if (f.lateDays > 0) out.late = f.lateDays;
  if (share.phase) { out.phase = f.phaseToday; out.cycleDay = f.cycleDay; }
  if (share.fertile && f.nextFertile && !f.hormonal) out.fertile = { start: f.nextFertile.range.start, end: f.nextFertile.range.end };
  if (share.mood) { const m = data.logs[today]?.moods; if (m?.length) out.mood = m.map((x) => x.replace(/_/g, ' ')).join(', '); }
  if (share.note?.trim()) out.note = share.note.trim().slice(0, 140);
  return out;
}

async function call(path: string, init?: RequestInit) {
  const r = await fetch(API + path, { ...init, headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) } });
  return r;
}

export async function createShare(status: SharedStatus): Promise<{ id: string; key: string; token: string }> {
  const key = b64u(crypto.getRandomValues(new Uint8Array(32)));
  const r = await call('/api/shares', { method: 'POST', body: JSON.stringify({ blob: await seal(key, status) }) });
  if (!r.ok) throw new Error('create failed');
  const { id, token } = await r.json();
  return { id, key, token };
}
export async function pushShare(sh: PartnerShare, status: SharedStatus): Promise<boolean> {
  const r = await call('/api/shares/' + sh.id, { method: 'PUT', headers: { authorization: 'Bearer ' + sh.token }, body: JSON.stringify({ blob: await seal(sh.key, status) }) });
  return r.ok;
}
export async function stopShare(sh: PartnerShare): Promise<void> {
  await call('/api/shares/' + sh.id, { method: 'DELETE', headers: { authorization: 'Bearer ' + sh.token } }).catch(() => {});
}

/** The invite: a link that opens the partner view on the web, and works as a code in the app. */
export const inviteCode = (sh: { id: string; key: string }) => `${sh.id}.${sh.key}`;
export const inviteLink = (sh: { id: string; key: string }) => `${WEB}/#partner=${inviteCode(sh)}`;
export function parseInvite(text: string): { id: string; key: string } | null {
  const m = text.trim().match(/([A-Za-z0-9_-]{16,32})\.([A-Za-z0-9_-]{43})/);
  return m ? { id: m[1], key: m[2] } : null;
}

// ---------- Partner side ----------

const LINK_KEY = 'sakhi.partner.v1';
export interface PartnerLink { id: string; key: string; last?: SharedStatus; lastFetch?: string; myName?: string; noteWidget?: boolean }

export async function getLink(): Promise<PartnerLink | null> {
  const v = (await Preferences.get({ key: LINK_KEY })).value;
  return v ? JSON.parse(v) : null;
}
export async function setLink(l: PartnerLink | null) {
  if (l) await Preferences.set({ key: LINK_KEY, value: JSON.stringify(l) });
  else {
    await Preferences.remove({ key: LINK_KEY }); await Preferences.remove({ key: 'sakhi.widget' });
    await Preferences.remove({ key: 'sakhi.room' }); await Preferences.remove({ key: 'sakhi.note' }); await clearPartnerNotes();
  }
}

export type FetchResult = { ok: true; status: SharedStatus } | { ok: false; reason: 'stopped' | 'offline' };
export async function fetchStatus(l: { id: string; key: string }): Promise<FetchResult> {
  try {
    const r = await call('/api/shares/' + l.id);
    if (r.status === 404) return { ok: false, reason: 'stopped' };
    if (!r.ok) return { ok: false, reason: 'offline' };
    const { blob } = await r.json();
    return { ok: true, status: await open(l.key, blob) };
  } catch {
    return { ok: false, reason: 'offline' };
  }
}

const who = (s: SharedStatus) => s.name || 'She';
const poss = (s: SharedStatus) => (s.name ? `${s.name}'s` : 'Her');
const nice = (iso: ISO) => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** Plain-language line for the partner, also used by the widget and notifications. */
export function headline(s: SharedStatus, today = todayISO()): { big: string; small: string } {
  const n = who(s), p = poss(s);
  if (s.pregnant) return { big: `${n} is pregnant`, small: 'Cycle sharing is paused' };
  if (s.periodNow && s.periodStart) {
    const d = diffDays(today, s.periodStart) + 1;
    return { big: `${p} period: day ${d}`, small: 'Extra care goes a long way today' };
  }
  if (s.late && s.late > 0) return { big: `${p} period is ${s.late} ${s.late === 1 ? 'day' : 'days'} late`, small: 'Late periods are common. Stress and travel can shift it' };
  if (s.next) {
    const inDays = diffDays(s.next.date, today);
    if (inDays <= 0) return { big: `${p} period may start today`, small: `Give or take ${s.next.plusMinus} ${s.next.plusMinus === 1 ? 'day' : 'days'}` };
    return { big: `${p} period in ${inDays} ${inDays === 1 ? 'day' : 'days'}`, small: `Expected around ${nice(s.next.date)}, give or take ${s.next.plusMinus} ${s.next.plusMinus === 1 ? 'day' : 'days'}` };
  }
  return { big: `${n} is sharing with you`, small: 'Nothing to show yet' };
}

const PARTNER_IDS = [900, 901, 902, 903];
async function clearPartnerNotes() {
  if (!Capacitor.isNativePlatform()) return;
  await LocalNotifications.cancel({ notifications: PARTNER_IDS.map((id) => ({ id })) }).catch(() => {});
}

/** Called each time the partner app fetches fresh status. */
export async function partnerNotify(prev: SharedStatus | undefined, s: SharedStatus) {
  if (!Capacitor.isNativePlatform()) return;
  const perm = await LocalNotifications.checkPermissions();
  if (perm.display !== 'granted') return;
  await clearPartnerNotes();
  const n = who(s), p = poss(s);
  const list = [];
  if (s.periodNow && !prev?.periodNow) list.push({ id: 900, title: 'Sakhi', body: `${p} period started. A little extra care goes a long way.`, schedule: { at: new Date(Date.now() + 1500) } });
  if (!s.periodNow && s.next && !s.pregnant) {
    const two = localDateAt(addDays(s.next.date, -2), '10:00');
    const day = localDateAt(s.next.date, '09:00');
    if (two.getTime() > Date.now()) list.push({ id: 901, title: 'Sakhi', body: `${p} period is expected in about 2 days.`, schedule: { at: two, allowWhileIdle: true } });
    if (day.getTime() > Date.now()) list.push({ id: 902, title: 'Sakhi', body: `${p} period may start today.`, schedule: { at: day, allowWhileIdle: true } });
  }
  if (s.note && s.note !== prev?.note) list.push({ id: 903, title: `${n} sent a note`, body: s.note, schedule: { at: new Date(Date.now() + 2500) } });
  if (list.length) await LocalNotifications.schedule({ notifications: list });
}

export async function setPartnerWidget(s: SharedStatus | null) {
  if (!s) return Preferences.remove({ key: 'sakhi.widget' });
  const h = headline(s);
  await Preferences.set({ key: 'sakhi.widget', value: JSON.stringify({
    mode: 'partner', big: h.big, small: h.small, name: poss(s),
    periodNow: s.periodNow, periodStart: s.periodStart, next: s.pregnant ? undefined : s.next?.date,
  }) });
}
