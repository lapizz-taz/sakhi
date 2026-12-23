/**
 * Encrypted on-device storage.
 *
 * All health data lives in one JSON document, encrypted with AES-256-GCM. The key is derived
 * from the user's PIN with PBKDF2-SHA256 and is kept only in memory while the app is unlocked
 * (non-extractable CryptoKey). Storage is Android app-private SharedPreferences via Capacitor
 * Preferences (localStorage in a browser). The vault never leaves the device (partner sharing sends only a separate, small encrypted status).
 */
import { Preferences } from '@capacitor/preferences';
import type { AppData, Lang } from './types';

const VAULT_KEY = 'sakhi.vault.v1';
const META_KEY = 'sakhi.meta.v1';
const ITERATIONS = 310_000;

interface VaultRecord { v: 1; iter: number; salt: string; iv: string; ct: string }
/** Non-sensitive, unencrypted: needed before unlock. */
export interface Meta { lang: Lang; failed: number; lockedUntil: number }

const b64 = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKey(pin: string, salt: Uint8Array, iter: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: iter, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
}

export interface Session { key: CryptoKey; salt: string; iter: number }

export async function hasVault(): Promise<boolean> {
  return (await Preferences.get({ key: VAULT_KEY })).value != null;
}

export async function getMeta(): Promise<Meta> {
  const v = (await Preferences.get({ key: META_KEY })).value;
  const m = v ? JSON.parse(v) : {};
  return { lang: m.lang ?? 'en', failed: m.failed ?? 0, lockedUntil: m.lockedUntil ?? 0 };
}
export async function setMeta(patch: Partial<Meta>) {
  const m = { ...(await getMeta()), ...patch };
  await Preferences.set({ key: META_KEY, value: JSON.stringify(m) });
}

export async function createSession(pin: string): Promise<Session> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { key: await deriveKey(pin, salt, ITERATIONS), salt: b64(salt), iter: ITERATIONS };
}

export async function save(session: Session, data: AppData): Promise<void> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, session.key, new TextEncoder().encode(JSON.stringify(data)));
  const rec: VaultRecord = { v: 1, iter: session.iter, salt: session.salt, iv: b64(iv), ct: b64(ct) };
  await Preferences.set({ key: VAULT_KEY, value: JSON.stringify(rec) });
}

/** Returns null when the PIN is wrong (AES-GCM authentication fails). */
export async function unlock(pin: string): Promise<{ session: Session; data: AppData } | null> {
  const raw = (await Preferences.get({ key: VAULT_KEY })).value;
  if (!raw) return null;
  const rec: VaultRecord = JSON.parse(raw);
  const key = await deriveKey(pin, unb64(rec.salt), rec.iter);
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(rec.iv) as BufferSource }, key, unb64(rec.ct) as BufferSource);
    return { session: { key, salt: rec.salt, iter: rec.iter }, data: JSON.parse(new TextDecoder().decode(pt)) };
  } catch {
    return null;
  }
}

export async function eraseAll(): Promise<void> {
  await Preferences.remove({ key: VAULT_KEY });
  await Preferences.remove({ key: META_KEY });
  await Preferences.remove({ key: 'sakhi.widget' });
  // The partner notes widget keeps its own unencrypted copy.
  const { keys } = await Preferences.keys();
  for (const key of keys) if (key === 'sakhi.note' || key.startsWith('sakhi.room')) await Preferences.remove({ key });
}

/** Lockout after repeated wrong PINs: 5 free tries, then 30s, 60s, 120s… */
export function lockoutSeconds(failed: number): number {
  return failed < 5 ? 0 : Math.min(30 * 2 ** (failed - 5), 3600);
}

/** The encrypted vault exactly as stored: safe to put in a backup file, since it needs the PIN to open. */
export async function exportRecord(): Promise<string | null> {
  return (await Preferences.get({ key: VAULT_KEY })).value;
}

/** Opens a backup with the PIN it was made with. Returns null for a wrong PIN or a file that is not a Sakhi backup. */
export async function openBackup(raw: string, pin: string): Promise<AppData | null> {
  try {
    const file = JSON.parse(raw);
    const rec: VaultRecord = file.app === 'sakhi' ? file.vault : file;
    if (rec?.v !== 1 || !rec.ct) return null;
    const key = await deriveKey(pin, unb64(rec.salt), rec.iter);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(rec.iv) as BufferSource }, key, unb64(rec.ct) as BufferSource);
    const data = JSON.parse(new TextDecoder().decode(pt));
    return data?.version === 1 && data.logs && data.settings ? data : null;
  } catch {
    return null;
  }
}

/** Small, unencrypted summary for the home-screen widget. Written only while the user has the widget turned on. */
const WIDGET_KEY = 'sakhi.widget';
export async function setWidget(summary: object | null): Promise<void> {
  if (summary) await Preferences.set({ key: WIDGET_KEY, value: JSON.stringify(summary) });
  else await Preferences.remove({ key: WIDGET_KEY });
}
