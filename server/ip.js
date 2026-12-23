// The caller's address, used only for rate limits and never stored.
// Render sits behind Cloudflare, which sets cf-connecting-ip itself. The first x-forwarded-for value
// is whatever the caller sent, so trusting it lets anyone skip the limits with a made-up address.
const one = (v) => (Array.isArray(v) ? v[0] : v || '').split(',')[0].trim();

export const ipSource = (req) => (one(req.headers['cf-connecting-ip']) ? 'cf' : req.headers['x-forwarded-for'] ? 'xff' : 'socket');
export function clientIp(req) {
  return one(req.headers['cf-connecting-ip']) || one(req.headers['x-forwarded-for']) || req.socket?.remoteAddress || '';
}
