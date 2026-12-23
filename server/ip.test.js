import { describe, expect, it } from 'vitest';
import { clientIp } from './ip.js';

describe('clientIp', () => {
  it('ignores a made-up x-forwarded-for when Cloudflare gives the address', () => {
    expect(clientIp({ headers: { 'cf-connecting-ip': '203.0.113.5', 'x-forwarded-for': '1.2.3.4, 203.0.113.5' } })).toBe('203.0.113.5');
  });
  it('falls back to the socket', () => { expect(clientIp({ headers: {}, socket: { remoteAddress: '::1' } })).toBe('::1'); });
});
