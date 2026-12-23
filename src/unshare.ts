/**
 * Deleting the shared copy from the server, even when the phone is offline.
 *
 * The id and delete token of a share are kept outside the encrypted vault, so "Erase & start over"
 * can remove the server copy without the PIN. They only allow deleting or replacing the ciphertext:
 * the key that reads it is never stored here. A deletion stays queued until the server confirms it.
 */
import { Preferences } from '@capacitor/preferences';
import { API } from './partner';

export interface ShareRef { id: string; token: string }
const ACTIVE = 'sakhi.share.v1';
const QUEUE = 'sakhi.unshare.v1';
const RETRY_MS = 30_000;

const read = async <T>(key: string, empty: T): Promise<T> => {
  const v = (await Preferences.get({ key })).value;
  return v ? JSON.parse(v) : empty;
};
const readQueue = () => read<ShareRef[]>(QUEUE, []);
const listeners = new Set<(n: number) => void>();
async function writeQueue(q: ShareRef[]) {
  if (q.length) await Preferences.set({ key: QUEUE, value: JSON.stringify(q) });
  else await Preferences.remove({ key: QUEUE });
  listeners.forEach((f) => f(q.length));
}

/** Calls back with the number of server copies still waiting to be deleted, now and on every change. */
export function onPending(f: (n: number) => void): () => void {
  listeners.add(f);
  readQueue().then((q) => { if (listeners.has(f)) f(q.length); });
  return () => { listeners.delete(f); };
}

export async function rememberShare(ref: ShareRef | null) {
  if (ref) await Preferences.set({ key: ACTIVE, value: JSON.stringify({ id: ref.id, token: ref.token }) });
  else await Preferences.remove({ key: ACTIVE });
}

/** True once she has stopped this share, even if the app closed before that was saved in the vault. */
export const isStopped = async (id: string) => (await readQueue()).some((x) => x.id === id);

let running: Promise<void> | null = null;
/** Tries every queued deletion once. 404 also counts as done: the copy is already gone. */
export function flush(): Promise<void> {
  running ??= (async () => {
    for (const ref of await readQueue()) {
      try {
        const r = await fetch(`${API}/api/shares/${ref.id}`, { method: 'DELETE', headers: { authorization: 'Bearer ' + ref.token } });
        if (r.ok || r.status === 404) await writeQueue((await readQueue()).filter((x) => x.id !== ref.id));
      } catch { /* offline: stays queued */ }
    }
  })().finally(() => { running = null; });
  return running;
}

async function enqueue(ref: ShareRef) {
  const q = await readQueue();
  if (!q.some((x) => x.id === ref.id)) await writeQueue([...q, { id: ref.id, token: ref.token }]);
  await rememberShare(null);
}

/** Returns true only when the server confirmed the deletion within the wait. Otherwise it stays queued. */
export async function stopShare(ref: ShareRef, waitMs = 8000): Promise<boolean> {
  await enqueue(ref);
  if (running) await Promise.race([running, new Promise((r) => setTimeout(r, waitMs))]);
  await Promise.race([flush(), new Promise((r) => setTimeout(r, waitMs))]);
  return !(await readQueue()).some((x) => x.id === ref.id);
}

/** For "Delete all data": queue the current share, if any, and start deleting without holding up the erase. */
export async function unshareOnErase() {
  const ref = await read<ShareRef | null>(ACTIVE, null);
  if (ref) await enqueue(ref);
  void flush();
}

/** Retries queued deletions on start, when internet returns, when the app is reopened, and every 30 seconds. */
export function watchPending(): () => void {
  const go = () => { if (!document.hidden) void readQueue().then((q) => { if (q.length) void flush(); }); };
  go();
  window.addEventListener('online', go);
  document.addEventListener('visibilitychange', go);
  const id = setInterval(go, RETRY_MS);
  return () => { window.removeEventListener('online', go); document.removeEventListener('visibilitychange', go); clearInterval(id); };
}
