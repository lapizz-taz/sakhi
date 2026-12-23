// Sakhi partner-sharing relay.
// The app encrypts what she chooses to share with a key that only travels inside the invite link,
// so this server stores ciphertext it cannot read. Writes need a secret token; only its hash is kept.
import http from 'node:http';
import crypto from 'node:crypto';
import pg from 'pg';
import fs from 'node:fs';
import { clientIp, ipSource } from './ip.js';
import { chatEnabled, parseChat, streamChat, aiStatus, getProvider, setProvider } from './chat.js';

const PORT = process.env.PORT || 10000;
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_URL?.includes('render.com') ? { rejectUnauthorized: false } : undefined, max: 4 });

await db.query(`CREATE TABLE IF NOT EXISTS shares (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL,
  blob TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
)`);
// The couple's room: encrypted notes, doodles and game moves from either side.
// Only the two phones hold the key. Writes need a room token derived from that key; the first
// authenticated request fixes its hash, after that only the same token works.
await db.query('ALTER TABLE shares ADD COLUMN IF NOT EXISTS room_hash TEXT');
await db.query(`CREATE TABLE IF NOT EXISTS room (
  seq BIGSERIAL PRIMARY KEY,
  share_id TEXT NOT NULL,
  blob TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
)`);
await db.query('CREATE INDEX IF NOT EXISTS room_share_seq ON room (share_id, seq)');
await db.query('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
{ const r = await db.query("SELECT value FROM settings WHERE key = 'ai_provider'"); if (r.rowCount) setProvider(r.rows[0].value); }
// AI answers people reported from the app. Read at /admin, deleted after 90 days.
await db.query(`CREATE TABLE IF NOT EXISTS reports (
  id BIGSERIAL PRIMARY KEY,
  reason TEXT NOT NULL,
  answer TEXT NOT NULL,
  question TEXT,
  details TEXT,
  provider TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
)`);
const dropOldReports = () => db.query("DELETE FROM reports WHERE created_at < now() - interval '90 days'").catch(() => {});
dropOldReports();
setInterval(dropOldReports, 6 * 3600e3);
// Shares nobody has updated for 120 days are removed.
setInterval(() => db.query(`DELETE FROM shares WHERE updated_at < now() - interval '120 days'`)
  .then(() => db.query('DELETE FROM room WHERE share_id NOT IN (SELECT id FROM shares)')).catch(() => {}), 6 * 3600e3);

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const ID_RE = /^[A-Za-z0-9_-]{16,32}$/;
const MAX = 16 * 1024;

// Small per-IP limit: 60 requests a minute.
const hits = new Map();
setInterval(() => hits.clear(), 60e3);
const limited = (ip) => { const n = (hits.get(ip) || 0) + 1; hits.set(ip, n); return n > 60; };

// AI chat costs money per message, so it has its own limits: 30 messages an hour per IP,
// and a daily cap for the whole server (CHAT_DAILY_CAP, default 1500).
const chatHits = new Map();
setInterval(() => chatHits.clear(), 3600e3);
let chatDay = '', chatToday = 0;
const chatLimited = (ip) => {
  const day = new Date().toISOString().slice(0, 10);
  if (day !== chatDay) { chatDay = day; chatToday = 0; }
  const n = (chatHits.get(ip) || 0) + 1; chatHits.set(ip, n);
  if (n > 30) return 'hour';
  if (++chatToday > Number(process.env.CHAT_DAILY_CAP || 1500)) return 'day';
  return '';
};

// Reports: 10 an hour per IP and 300 a day in total, so nobody can fill the database.
const REASONS = new Set(['wrong', 'offensive', 'sexual', 'other']);
const reportHits = new Map();
setInterval(() => reportHits.clear(), 3600e3);
let reportsToday = 0;
setInterval(() => { reportsToday = 0; }, 24 * 3600e3);
const reportLimited = (ip) => {
  const n = (reportHits.get(ip) || 0) + 1; reportHits.set(ip, n);
  return n > 10 || ++reportsToday > 300;
};
const clip = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);

function send(res, code, body) {
  res.writeHead(code, {
    'content-type': 'application/json',
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'access-control-allow-headers': 'content-type,authorization',
    'cache-control': 'no-store',
  });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

function readBody(req, max = MAX) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > max) { reject(new Error('too big')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString() || '{}')); } catch { reject(new Error('bad json')); } });
    req.on('error', reject);
  });
}

// Admin: ADMIN_TOKEN (set in Render) unlocks /admin. Wrong tokens are limited to 10 an hour per IP.
const ADMIN_PAGE = fs.readFileSync(new URL('./admin.html', import.meta.url));
const adminFails = new Map();
setInterval(() => adminFails.clear(), 3600e3);
function isAdmin(req, ip) {
  const want = process.env.ADMIN_TOKEN || '';
  if (want.length < 16 || (adminFails.get(ip) || 0) >= 10) return false;
  const got = Buffer.from(tokenOf(req)), exp = Buffer.from(want);
  const ok = got.length === exp.length && crypto.timingSafeEqual(got, exp);
  if (!ok) adminFails.set(ip, (adminFails.get(ip) || 0) + 1);
  return ok;
}

const tokenOf = (req) => (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
const validBlob = (b) => typeof b === 'string' && b.length > 0 && b.length <= 12000;

http.createServer(async (req, res) => {
  try {
    if (req.method === 'OPTIONS') return send(res, 204);
    const ip = clientIp(req);
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/healthz') return send(res, 200, { ok: true, chat: chatEnabled(), ip: ipSource(req) });
    if (limited(ip)) return send(res, 429, { error: 'slow down' });

    if (url.pathname === '/admin' && req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer' });
      return res.end(ADMIN_PAGE);
    }
    if (url.pathname === '/api/admin/ai') {
      if (!isAdmin(req, ip)) return send(res, 401, { error: 'not allowed' });
      if (req.method === 'POST') {
        const { provider } = await readBody(req);
        if (!setProvider(provider)) return send(res, 400, { error: 'unknown provider' });
        await db.query("INSERT INTO settings (key, value) VALUES ('ai_provider', $1) ON CONFLICT (key) DO UPDATE SET value = $1", [provider]);
        console.log('admin: AI provider set to', provider);
      }
      return send(res, 200, aiStatus());
    }

    if (url.pathname === '/api/admin/reports') {
      if (!isAdmin(req, ip)) return send(res, 401, { error: 'not allowed' });
      if (req.method === 'DELETE') await db.query('DELETE FROM reports WHERE id = $1', [Number(url.searchParams.get('id')) || 0]);
      const q = await db.query('SELECT id, reason, answer, question, details, provider, created_at FROM reports ORDER BY id DESC LIMIT 100');
      return send(res, 200, { reports: q.rows });
    }

    if (url.pathname === '/api/report' && req.method === 'POST') {
      const b = await readBody(req, 40 * 1024);
      const answer = clip(b.answer, 6000);
      if (!REASONS.has(b.reason) || !answer) return send(res, 400, { error: 'bad report' });
      if (reportLimited(ip)) return send(res, 429, { error: 'slow down' });
      await db.query('INSERT INTO reports (reason, answer, question, details, provider) VALUES ($1, $2, $3, $4, $5)',
        [b.reason, answer, clip(b.question, 2000), clip(b.details, 500), getProvider()]);
      console.log('AI answer reported:', b.reason);
      return send(res, 201, { ok: true });
    }

    if (url.pathname === '/api/chat' && req.method === 'POST') {
      if (!chatEnabled()) return send(res, 503, { error: 'unavailable' });
      const parsed = parseChat(await readBody(req, 80 * 1024));
      if (parsed.error) return send(res, 400, { error: parsed.error });
      const lim = chatLimited(ip);
      if (lim) return send(res, 429, { error: lim === 'hour' ? 'hour' : 'day' });
      return streamChat(res, parsed, { 'access-control-allow-origin': '*' });
    }

    if (url.pathname === '/api/shares' && req.method === 'POST') {
      const { blob } = await readBody(req);
      if (!validBlob(blob)) return send(res, 400, { error: 'bad blob' });
      const id = crypto.randomBytes(12).toString('base64url');
      const token = crypto.randomBytes(32).toString('base64url');
      await db.query('INSERT INTO shares (id, token_hash, blob) VALUES ($1, $2, $3)', [id, sha(token), blob]);
      return send(res, 201, { id, token });
    }

    const rm = url.pathname.match(/^\/api\/shares\/([^/]+)\/room$/);
    if (rm && ID_RE.test(rm[1])) {
      const id = rm[1], tok = tokenOf(req);
      if (tok.length < 32) return send(res, 401, { error: 'no token' });
      const r = await db.query('SELECT room_hash FROM shares WHERE id = $1', [id]);
      if (!r.rowCount) return send(res, 404, { error: 'not shared' });
      const h = sha(tok);
      if (!r.rows[0].room_hash) await db.query('UPDATE shares SET room_hash = $1 WHERE id = $2 AND room_hash IS NULL', [h, id]);
      else if (r.rows[0].room_hash !== h) return send(res, 403, { error: 'wrong token' });
      if (req.method === 'GET') {
        const after = Math.max(0, Number(url.searchParams.get('after')) || 0);
        const lim = Math.min(150, Math.max(1, Number(url.searchParams.get('limit')) || 150));
        const q = await db.query('SELECT seq, blob, created_at FROM room WHERE share_id = $1 AND seq > $2 ORDER BY seq DESC LIMIT $3', [id, after, lim]);
        return send(res, 200, { items: q.rows.reverse().map((x) => ({ seq: Number(x.seq), blob: x.blob, at: x.created_at })) });
      }
      if (req.method === 'POST') {
        const { blob } = await readBody(req, 200 * 1024);
        if (typeof blob !== 'string' || !blob || blob.length > 160000) return send(res, 400, { error: 'bad blob' });
        const q = await db.query('INSERT INTO room (share_id, blob) VALUES ($1, $2) RETURNING seq, created_at', [id, blob]);
        // Keep the latest 150 items per couple.
        await db.query('DELETE FROM room WHERE share_id = $1 AND seq <= (SELECT seq FROM room WHERE share_id = $1 ORDER BY seq DESC OFFSET 150 LIMIT 1)', [id]);
        return send(res, 201, { seq: Number(q.rows[0].seq), at: q.rows[0].created_at });
      }
    }

    const m = url.pathname.match(/^\/api\/shares\/([^/]+)$/);
    if (m && ID_RE.test(m[1])) {
      const id = m[1];
      if (req.method === 'GET') {
        const r = await db.query('SELECT blob, updated_at FROM shares WHERE id = $1', [id]);
        if (!r.rowCount) return send(res, 404, { error: 'not shared' });
        return send(res, 200, { blob: r.rows[0].blob, updatedAt: r.rows[0].updated_at });
      }
      const tok = tokenOf(req);
      if (!tok) return send(res, 401, { error: 'no token' });
      if (req.method === 'PUT') {
        const { blob } = await readBody(req);
        if (!validBlob(blob)) return send(res, 400, { error: 'bad blob' });
        const r = await db.query('UPDATE shares SET blob = $1, updated_at = now() WHERE id = $2 AND token_hash = $3', [blob, id, sha(tok)]);
        return r.rowCount ? send(res, 200, { ok: true }) : send(res, 404, { error: 'not found' });
      }
      if (req.method === 'DELETE') {
        const d = await db.query('DELETE FROM shares WHERE id = $1 AND token_hash = $2', [id, sha(tok)]);
        if (d.rowCount) await db.query('DELETE FROM room WHERE share_id = $1', [id]);
        return send(res, 200, { ok: true });
      }
    }
    send(res, 404, { error: 'not found' });
  } catch (e) {
    send(res, 400, { error: 'bad request' });
  }
}).listen(PORT, '0.0.0.0', () => console.log('sakhi-share listening on', PORT));
