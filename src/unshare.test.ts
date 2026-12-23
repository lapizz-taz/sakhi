import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
vi.mock('@capacitor/preferences', () => ({
  Preferences: {
    get: async ({ key }: { key: string }) => ({ value: store.get(key) ?? null }),
    set: async ({ key, value }: { key: string; value: string }) => { store.set(key, value); },
    remove: async ({ key }: { key: string }) => { store.delete(key); },
  },
}));
import { flush, rememberShare, stopShare, unshareOnErase } from './unshare';

const ref = { id: 'share-id-000000000', token: 'tok' };
const reply = (status: number) => vi.fn(async (_u: string, _i?: RequestInit) => new Response('{}', { status }));
const offline = () => vi.fn(async () => { throw new TypeError('offline'); });
const queue = () => JSON.parse(store.get('sakhi.unshare.v1') ?? '[]');
beforeEach(() => store.clear());

describe('deleting the shared copy', () => {
  it('reports success only when the server confirms', async () => {
    const f = reply(200); vi.stubGlobal('fetch', f);
    expect(await stopShare(ref)).toBe(true);
    expect(f.mock.calls[0][0]).toContain('/api/shares/' + ref.id);
    expect(f.mock.calls[0][1]).toMatchObject({ method: 'DELETE', headers: { authorization: 'Bearer tok' } });
    expect(queue()).toEqual([]);
  });
  it('keeps the deletion queued when offline, then finishes it', async () => {
    vi.stubGlobal('fetch', offline());
    expect(await stopShare(ref)).toBe(false);
    expect(queue()).toEqual([ref]);
    vi.stubGlobal('fetch', reply(200)); await flush();
    expect(queue()).toEqual([]);
  });
  it('retries after a server error and treats 404 as done', async () => {
    vi.stubGlobal('fetch', reply(500));
    expect(await stopShare(ref)).toBe(false);
    vi.stubGlobal('fetch', reply(404)); await flush();
    expect(queue()).toEqual([]);
  });
  it('gives up waiting on a slow server but stays queued', async () => {
    let done!: (r: Response) => void;
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((r) => { done = r; })));
    expect(await stopShare(ref, 20)).toBe(false);
    expect(queue()).toEqual([ref]);
    done(new Response('{}')); await flush();
    expect(queue()).toEqual([]);
  });
  it('erasing deletes the remembered share, without storing its key', async () => {
    await rememberShare({ ...ref, key: 'secret' } as typeof ref);
    expect([...store.values()].join()).not.toContain('secret');
    const f = reply(200); vi.stubGlobal('fetch', f);
    await unshareOnErase(); await flush();
    expect(f).toHaveBeenCalled(); expect(store.size).toBe(0);
  });
});
