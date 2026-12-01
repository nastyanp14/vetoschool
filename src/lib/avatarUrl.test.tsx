import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { sign } = vi.hoisted(() => ({ sign: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { storage: { from: () => ({ createSignedUrl: sign }) } } }));
import { resolveAvatarUrl, useAvatarUrl } from './avatarUrl';
beforeEach(() => sign.mockReset());
afterEach(cleanup);

describe('avatar URLs', () => {
  it('renders bundled shop images, external URLs and local upload previews directly', async () => {
    for (const url of ['/shop/avatars-round/avatar-22.png', 'https://example.com/photo.png', 'blob:preview', 'data:image/png;base64,test']) {
      expect(await resolveAvatarUrl(url)).toBe(url);
    }
    expect(sign).not.toHaveBeenCalled();
  });

  it('signs stored teacher photos and reuses the valid signed URL', async () => {
    sign.mockResolvedValue({ data: { signedUrl: 'https://storage.example/signed' }, error: null });
    const stored = 'https://project.supabase.co/storage/v1/object/public/avatars/teacher/photo.png';
    expect(await resolveAvatarUrl(stored)).toBe('https://storage.example/signed');
    expect(await resolveAvatarUrl(stored)).toBe('https://storage.example/signed');
    expect(sign).toHaveBeenCalledExactlyOnceWith('teacher/photo.png', 3600);
  });

  it('does not leak the previous profile’s image while resolving another profile or removing its photo', async () => {
    sign.mockResolvedValueOnce({ data: { signedUrl: 'https://storage.example/first' } });
    const view = renderHook(({ src }) => useAvatarUrl(src), { initialProps: { src: 'first/photo.png' as string | null } });
    await waitFor(() => expect(view.result.current).toBe('https://storage.example/first'));
    let finish!: (value: unknown) => void;
    sign.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    view.rerender({ src: 'second/photo.png' });
    expect(view.result.current).toBeNull();
    view.rerender({ src: null });
    await act(async () => finish({ data: { signedUrl: 'https://storage.example/second' } }));
    expect(view.result.current).toBeNull();
  });

  it('falls back when storage rejects a missing or inaccessible photo', async () => {
    sign.mockResolvedValue({ error: { message: 'missing' }, data: null });
    expect(await resolveAvatarUrl('missing/photo.png')).toBeNull();
  });
});
