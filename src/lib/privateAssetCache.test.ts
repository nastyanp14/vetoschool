import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const auth = vi.hoisted(() => ({ session: null as null | { access_token: string; user: { id: string } }, listeners: [] as Array<(event: string, session: unknown) => void> }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {
  getSession: async () => ({ data: { session: auth.session } }),
  onAuthStateChange: (fn: (event: string, session: unknown) => void) => { auth.listeners.push(fn); return { data: { subscription: { unsubscribe() {} } } }; },
} } }));
import { cachedPrivateAssetUrl, cachedAssetBlob, clearPrivateAssetCache } from './privateAssetCache';
const session = (user = 'a', id = 'session-a') => ({ user: { id: user }, access_token: `header.${btoa(JSON.stringify({ session_id: id }))}.signature` });
beforeEach(() => { clearPrivateAssetCache(); sessionStorage.clear(); auth.session = session(); });
afterEach(() => { clearPrivateAssetCache(); vi.restoreAllMocks(); });

describe('private Storage request cache', () => {
  it('deduplicates concurrent signers and reuses the exact URL before its original expiry', async () => {
    const sign = vi.fn().mockResolvedValue('https://storage.example/file?token=same');
    expect(await Promise.all([cachedPrivateAssetUrl('workbook-assets', 'file', 3600, sign), cachedPrivateAssetUrl('workbook-assets', 'file', 3600, sign)])).toEqual(['https://storage.example/file?token=same', 'https://storage.example/file?token=same']);
    await cachedPrivateAssetUrl('workbook-assets', 'file', 3600, sign);
    expect(sign).toHaveBeenCalledOnce();
    const saved = JSON.parse(sessionStorage.getItem('vetoschool:private-asset-urls:v1')!);
    expect(saved.owner).toBe('a:session-a');
    expect(saved.entries[0][1].expiresAt).toBeLessThanOrEqual(Date.now() + 3540000);
    expect(JSON.stringify(saved)).not.toContain(auth.session!.access_token);
  });
  it('never serves a previous account’s capability or accepts its pending signing response', async () => {
    let finish: (url: string) => void;
    const old = cachedPrivateAssetUrl('bucket', 'file', 3600, () => new Promise(resolve => { finish = resolve; }));
    await vi.waitFor(() => expect(finish!).toBeDefined());
    auth.session = session('b', 'session-b');
    auth.listeners.forEach(listener => listener('SIGNED_IN', auth.session));
    finish!('https://private.example/user-a');
    expect(await old).toBeNull();
    expect(await cachedPrivateAssetUrl('bucket', 'file', 3600, async () => 'https://private.example/user-b')).toBe('https://private.example/user-b');
    auth.session = null;
    auth.listeners.forEach(listener => listener('SIGNED_OUT', null));
    expect(sessionStorage.getItem('vetoschool:private-asset-urls:v1')).toBeNull();
    expect(await cachedPrivateAssetUrl('bucket', 'file', 3600, async () => null)).toBeNull();
  });
  it('honours token expiry and requested TTL separately, without extending either', async () => {
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const token = `a.${btoa(JSON.stringify({ exp: Math.floor(now / 1000) + 90 }))}.b`;
    const sign = vi.fn().mockResolvedValue(`https://storage.example/file?token=${token}`);
    await cachedPrivateAssetUrl('b', 'file', 3600, sign);
    vi.mocked(Date.now).mockReturnValue(now + 61000);
    await cachedPrivateAssetUrl('b', 'file', 3600, sign);
    expect(sign).toHaveBeenCalledTimes(2);
    await cachedPrivateAssetUrl('b', 'file', 30, sign);
    await cachedPrivateAssetUrl('b', 'file', 30, sign);
    expect(sign).toHaveBeenCalledTimes(4);
  });
  it('does not poison the cache after a failed/denied signing request', async () => {
    const sign = vi.fn().mockRejectedValueOnce(new Error('403')).mockResolvedValueOnce(null).mockResolvedValue('ok');
    await expect(cachedPrivateAssetUrl('b', 'file', 3600, sign)).rejects.toThrow('403');
    expect(await cachedPrivateAssetUrl('b', 'file', 3600, sign)).toBeNull();
    expect(await cachedPrivateAssetUrl('b', 'file', 3600, sign)).toBe('ok');
    expect(sign).toHaveBeenCalledTimes(3);
  });
  it('shares fallback blobs in memory and clears them when the authenticated session changes', async () => {
    const load = vi.fn().mockResolvedValue(new Blob(['image']));
    await Promise.all([cachedAssetBlob('https://private.example/image', load), cachedAssetBlob('https://private.example/image', load)]);
    await cachedAssetBlob('https://private.example/image', load);
    expect(load).toHaveBeenCalledOnce();
    auth.session = session('b', 'session-b');
    auth.listeners.forEach(listener => listener('SIGNED_IN', auth.session));
    await cachedAssetBlob('https://private.example/image', load);
    expect(load).toHaveBeenCalledTimes(2);
  });
  it('reuses the same expiring capability after a page module reload in the same tab/session', async () => {
    const sign = vi.fn().mockResolvedValue('https://storage.example/exact-token');
    await cachedPrivateAssetUrl('b', 'reload', 3600, sign);
    vi.resetModules();
    const reloaded = await import('./privateAssetCache');
    expect(await reloaded.cachedPrivateAssetUrl('b', 'reload', 3600, sign)).toBe('https://storage.example/exact-token');
    expect(sign).toHaveBeenCalledOnce();
    reloaded.clearPrivateAssetCache();
  });
});
