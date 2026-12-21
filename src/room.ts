/**
 * The couple's room: notes, doodles and turn-based games between her and her partner.
 *
 * Everything is encrypted on the phone with the same key as partner sharing (it only travels inside
 * the invite link), so the server stores ciphertext it cannot read. Both sides poll for new items.
 */
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import { API, b64u, open, seal } from './partner';

export type Side = 'her' | 'partner';
export interface Creds { id: string; key: string }

export type Payload =
  | { k: 'msg'; text: string }
  | { k: 'doodle'; img: string }
  | { k: 'ttt'; gid: string; op: 'new' }
  | { k: 'ttt'; gid: string; op: 'move'; cell: number }
  | { k: 'gd'; gid: string; op: 'draw'; img: string; word: string }
  | { k: 'gd'; gid: string; op: 'guess'; text: string }
  | { k: 'gd'; gid: string; op: 'giveup' }
  | { k: 'name'; name: string };

export type RoomItem = Payload & { seq: number; at: string; from: Side; name?: string };

const tokens = new Map<string, string>();
/** The room token is derived from the shared key, so both phones can compute it and the server never sees the key. */
export async function roomToken(key: string): Promise<string> {
  if (!tokens.has(key)) {
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('sakhi-room:' + key));
    tokens.set(key, b64u(new Uint8Array(h)));
  }
  return tokens.get(key)!;
}

export async function fetchRoom(c: Creds, after = 0): Promise<RoomItem[] | 'stopped' | 'offline'> {
  try {
    const r = await fetch(`${API}/api/shares/${c.id}/room?after=${after}`, { headers: { authorization: 'Bearer ' + (await roomToken(c.key)) } });
    if (r.status === 404) return 'stopped';
    if (!r.ok) return 'offline';
    const { items } = (await r.json()) as { items: { seq: number; blob: string; at: string }[] };
    const out: RoomItem[] = [];
    for (const it of items) {
      try {
        const body = await open<Payload & { from: Side; name?: string }>(c.key, it.blob);
        out.push({ ...body, seq: it.seq, at: it.at });
      } catch { /* not ours or damaged: skip */ }
    }
    return out;
  } catch {
    return 'offline';
  }
}

export async function postRoom(c: Creds, from: Side, p: Payload, name?: string): Promise<RoomItem | null> {
  try {
    const body = { ...p, from, ...(name ? { name } : {}) };
    const r = await fetch(`${API}/api/shares/${c.id}/room`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (await roomToken(c.key)) },
      body: JSON.stringify({ blob: await seal(c.key, body) }),
    });
    if (!r.ok) return null;
    const { seq, at } = await r.json();
    return { ...body, seq, at } as RoomItem;
  } catch {
    return null;
  }
}

export const newId = () => b64u(crypto.getRandomValues(new Uint8Array(6)));
export const other = (s: Side): Side => (s === 'her' ? 'partner' : 'her');

/** Merge new items into a list, keeping it sorted and free of duplicates. */
export function merge(list: RoomItem[], add: RoomItem[]): RoomItem[] {
  if (!add.length) return list;
  const seen = new Set(list.map((x) => x.seq));
  return [...list, ...add.filter((x) => !seen.has(x.seq))].sort((a, b) => a.seq - b.seq);
}

/** The last name each side used, so the other side can say "Rahul sent a doodle". */
export function namesOf(items: RoomItem[]): Partial<Record<Side, string>> {
  const out: Partial<Record<Side, string>> = {};
  for (const it of items) if (it.name) out[it.from] = it.name;
  return out;
}

// ---------- Tic-tac-toe ----------

export interface TttState { gid: string; x: Side; board: (Side | null)[]; turn: Side; winner: Side | 'draw' | null; line: number[] | null }
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

/** Replays the latest game. Whoever starts plays X and moves first; invalid moves are ignored. */
export function tttState(items: RoomItem[]): TttState | null {
  let g: TttState | null = null;
  for (const it of items) {
    if (it.k !== 'ttt') continue;
    if (it.op === 'new') { g = { gid: it.gid, x: it.from, board: Array(9).fill(null), turn: it.from, winner: null, line: null }; continue; }
    if (!g || it.gid !== g.gid || g.winner || it.from !== g.turn || g.board[it.cell] || it.cell < 0 || it.cell > 8) continue;
    g.board[it.cell] = it.from;
    const line = LINES.find((l) => l.every((i) => g!.board[i] === it.from));
    if (line) { g.winner = it.from; g.line = line; }
    else if (g.board.every(Boolean)) g.winner = 'draw';
    else g.turn = other(it.from);
  }
  return g;
}

// ---------- Guess the doodle ----------

export const WORDS = [
  'cat', 'dog', 'sun', 'moon', 'star', 'tree', 'house', 'flower', 'heart', 'fish', 'bird', 'car', 'boat', 'rain', 'cloud',
  'pizza', 'cake', 'apple', 'banana', 'coffee', 'tea', 'ice cream', 'umbrella', 'glasses', 'hat', 'shoe', 'key', 'clock',
  'phone', 'book', 'guitar', 'balloon', 'rainbow', 'mountain', 'beach', 'snowman', 'rocket', 'bicycle', 'butterfly',
  'elephant', 'turtle', 'mango', 'kite', 'candle', 'camera', 'gift', 'crown', 'pillow', 'teddy bear', 'spider', 'tiger',
  'chocolate', 'lipstick', 'sunflower', 'airplane', 'train', 'lighthouse', 'cactus', 'penguin', 'rose',
];
export function pickWords(n = 3): string[] {
  const pool = [...WORDS];
  const out: string[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return out;
}
const norm = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim().replace(/(es|s)$/, '');
export const isGuess = (guess: string, word: string) => !!guess.trim() && norm(guess) === norm(word);

export interface GdState { gid: string; drawer: Side; img: string; word: string; guesses: { text: string; ok: boolean }[]; done: 'solved' | 'gaveup' | null }
export function gdState(items: RoomItem[]): GdState | null {
  let g: GdState | null = null;
  for (const it of items) {
    if (it.k !== 'gd') continue;
    if (it.op === 'draw') { g = { gid: it.gid, drawer: it.from, img: it.img, word: it.word, guesses: [], done: null }; continue; }
    if (!g || it.gid !== g.gid || g.done || it.from === g.drawer) continue;
    if (it.op === 'giveup') g.done = 'gaveup';
    else { const ok = isGuess(it.text, g.word); g.guesses.push({ text: it.text, ok }); if (ok) g.done = 'solved'; }
  }
  return g;
}

/** One line describing an item from the other person, for notifications and the widget. */
export function describe(it: RoomItem, who: string): string {
  if (it.k === 'msg') return it.text;
  if (it.k === 'doodle') return `${who} sent you a doodle`;
  if (it.k === 'ttt') return it.op === 'new' ? `${who} started a game of tic-tac-toe` : `${who} made a move. Your turn`;
  if (it.k === 'gd') return it.op === 'draw' ? `${who} drew something for you to guess` : it.op === 'giveup' ? `${who} gave up on your doodle` : `${who} guessed "${it.text}"`;
  return '';
}

// ---------- Home-screen note widget and notifications ----------

/** Stored without encryption so the Android widget can read it: the latest note or doodle from the other person. */
export async function setNoteWidget(c: Creds | null, me: Side, items: RoomItem[], names: Partial<Record<Side, string>>) {
  if (!c) {
    await Preferences.remove({ key: 'sakhi.room' });
    await Preferences.remove({ key: 'sakhi.note' });
    return;
  }
  const them = other(me);
  const who = names[them] || (them === 'her' ? 'She' : 'Your partner');
  await Preferences.set({ key: 'sakhi.room', value: JSON.stringify({ id: c.id, key: c.key, token: await roomToken(c.key), me, who }) });
  const last = [...items].reverse().find((x) => x.from === them && (x.k === 'msg' || x.k === 'doodle' || (x.k === 'gd' && x.op === 'draw')));
  if (!last) return;
  const img = last.k === 'doodle' ? last.img : last.k === 'gd' && last.op === 'draw' ? last.img : undefined;
  await Preferences.set({ key: 'sakhi.note', value: JSON.stringify({
    seq: last.seq, at: last.at, who,
    text: last.k === 'msg' ? last.text : last.k === 'gd' ? 'Guess what I drew' : '',
    img: img ? img.replace(/^data:image\/\w+;base64,/, '') : undefined,
  }) });
}

export async function notifyRoom(fresh: RoomItem[], me: Side, names: Partial<Record<Side, string>>) {
  if (!Capacitor.isNativePlatform()) return;
  const them = fresh.filter((x) => x.from !== me && x.k !== 'name');
  if (!them.length) return;
  const perm = await LocalNotifications.checkPermissions().catch(() => null);
  if (perm?.display !== 'granted') return;
  const last = them[them.length - 1];
  const who = names[last.from] || (last.from === 'her' ? 'She' : 'Your partner');
  await LocalNotifications.schedule({ notifications: [{
    id: 910, title: last.k === 'msg' ? who : 'Sakhi',
    body: them.length > 1 ? `${describe(last, who)} (+${them.length - 1} more)` : describe(last, who),
    schedule: { at: new Date(Date.now() + 800) },
  }] }).catch(() => {});
}
