import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  createSignedUrl: vi.fn(),
  from: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: mocks.from,
    auth: {
      getSession: mocks.getSession,
      onAuthStateChange: mocks.onAuthStateChange,
    },
    storage: {
      from: mocks.from,
    },
  },
}));

import { createUnit, listUnitsForWorkbooks, signedUrlFor, updateLesson } from './workbooks';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  mocks.getSession.mockReset();
  mocks.onAuthStateChange.mockReset();
  mocks.createSignedUrl.mockReset();
  mocks.from.mockReset();
});

describe('unit icons', () => {
  it('persists the photo path and emoji and returns the saved unit', async () => {
    const saved = { id: 'unit-photo', workbook_id: 'book', title: 'Family', unit_number: 3, emoji: '👪', image_path: 'family.jpg' };
    const insert = vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ single: vi.fn().mockResolvedValue({ data: saved, error: null }) }) });
    mocks.from.mockReturnValueOnce({ select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ order: vi.fn().mockReturnValue({ limit: vi.fn().mockResolvedValue({ data: [{ unit_number: 2 }], error: null }) }) }) }) }).mockReturnValueOnce({ insert });
    expect(await createUnit('book', 'Family', '👪', 'family.jpg')).toMatchObject(saved);
    expect(insert).toHaveBeenCalledWith({ workbook_id: 'book', title: 'Family', unit_number: 3, emoji: '👪', image_path: 'family.jpg' });
  });

  it('loads persisted unit photos and emojis for the student view', async () => {
    const saved = [{ id: 'unit-photo', workbook_id: 'book', title: 'Family', unit_number: 1, emoji: '👪', image_path: 'family.jpg' }];
    const select = vi.fn().mockReturnValue({ in: vi.fn().mockReturnValue({ order: vi.fn().mockReturnValue({ limit: vi.fn().mockResolvedValue({ data: saved, error: null }) }) }) });
    mocks.from.mockReturnValue({ select });
    expect(await listUnitsForWorkbooks(['book'])).toEqual([{ ...saved[0], order: 1 }]);
    expect(select).toHaveBeenCalledWith(expect.stringContaining('emoji,image_path'));
  });
});

describe('updateLesson', () => {
  it('persists a reward within five stars and keeps theory at zero', async () => {
    const eq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn().mockReturnValue({ eq });
    mocks.from.mockReturnValue({ update });
    await updateLesson('practice', { type: 'practice', stars_reward: 3 });
    expect(update).toHaveBeenLastCalledWith({ type: 'practice', stars_reward: 3 });
    await updateLesson('practice', { stars_reward: 100 });
    expect(update).toHaveBeenLastCalledWith({ stars_reward: 5 });
    await updateLesson('theory', { type: 'theory', stars_reward: 3 });
    expect(update).toHaveBeenLastCalledWith({ type: 'theory', stars_reward: 0 });
  });

  it('reports save failures so the editor can retain changes and allow retry', async () => {
    const error = { message: 'Unable to save' };
    mocks.from.mockReturnValue({ update: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error }) }) });
    await expect(updateLesson('lesson', { stars_reward: 3 })).rejects.toEqual(error);
  });
});

describe('signedUrlFor', () => {
  it('waits for an auth session before signing private workbook assets', async () => {
    let authCallback: ((event: string, session: unknown) => void) | undefined;
    mocks.getSession.mockResolvedValue({ data: { session: null } });
    mocks.onAuthStateChange.mockImplementation(callback => {
      authCallback = callback;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    });
    mocks.from.mockReturnValue({ createSignedUrl: mocks.createSignedUrl });
    mocks.createSignedUrl.mockResolvedValue({
      data: { signedUrl: 'https://ggflcriakiudnejmiuwh.supabase.co/storage/v1/object/sign/workbook-assets/asset.png?token=ok' },
      error: null,
    });

    const result = signedUrlFor('asset.png');
    await Promise.resolve();

    expect(mocks.createSignedUrl).not.toHaveBeenCalled();

    authCallback?.('SIGNED_IN', { access_token: 'user-token' });
    await expect(result).resolves.toContain('/storage/v1/object/sign/workbook-assets/asset.png');
    expect(mocks.from).toHaveBeenCalledWith('workbook-assets');
    expect(mocks.createSignedUrl).toHaveBeenCalledWith('asset.png', 3600);
  });

  it('retries masked private-storage 404s after the auth session is ready', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { access_token: 'user-token' } } });
    mocks.onAuthStateChange.mockImplementation(() => ({ data: { subscription: { unsubscribe: vi.fn() } } }));
    mocks.from.mockReturnValue({ createSignedUrl: mocks.createSignedUrl });
    mocks.createSignedUrl
      .mockResolvedValueOnce({
        data: null,
        error: { name: 'StorageApiError', statusCode: '404', message: 'Object not found' },
      })
      .mockResolvedValueOnce({
        data: { signedUrl: 'https://ggflcriakiudnejmiuwh.supabase.co/storage/v1/object/sign/workbook-assets/retried.png?token=ok' },
        error: null,
      });

    await expect(signedUrlFor('retried.png')).resolves.toContain('/storage/v1/object/sign/workbook-assets/retried.png');
    expect(mocks.createSignedUrl).toHaveBeenCalledTimes(2);
  });

  it('keeps full URLs unchanged', async () => {
    await expect(signedUrlFor('https://example.com/image.png')).resolves.toBe('https://example.com/image.png');
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('re-signs stored Supabase workbook asset URLs instead of rendering stale direct URLs', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { access_token: 'user-token' } } });
    mocks.from.mockReturnValue({ createSignedUrl: mocks.createSignedUrl });
    mocks.createSignedUrl.mockResolvedValue({
      data: { signedUrl: 'https://ggflcriakiudnejmiuwh.supabase.co/storage/v1/object/sign/workbook-assets/1785387148381-77xpfb.png?token=new' },
      error: null,
    });

    await expect(
      signedUrlFor('https://ggflcriakiudnejmiuwh.supabase.co/storage/v1/object/sign/workbook-assets/1785387148381-77xpfb.png?token=old'),
    ).resolves.toContain('/storage/v1/object/sign/workbook-assets/1785387148381-77xpfb.png');
    expect(mocks.from).toHaveBeenCalledWith('workbook-assets');
    expect(mocks.createSignedUrl).toHaveBeenCalledWith('1785387148381-77xpfb.png', 3600);
  });

  it('removes duplicate workbook-assets prefixes before signing', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { access_token: 'user-token' } } });
    mocks.from.mockReturnValue({ createSignedUrl: mocks.createSignedUrl });
    mocks.createSignedUrl.mockResolvedValue({
      data: { signedUrl: 'https://ggflcriakiudnejmiuwh.supabase.co/storage/v1/object/sign/workbook-assets/folder/asset.png?token=ok' },
      error: null,
    });

    await expect(signedUrlFor('workbook-assets/folder/asset.png')).resolves.toContain('/workbook-assets/folder/asset.png');
    expect(mocks.createSignedUrl).toHaveBeenCalledWith('folder/asset.png', 3600);
  });
});
