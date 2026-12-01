import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  optimize: vi.fn(), upload: vi.fn(), remove: vi.fn(), storage: vi.fn(),
  update: vi.fn(), eq: vi.fn(), user: vi.fn(),
}));
vi.mock('./imageOptimizer', () => ({ optimizeImageForUpload: mocks.optimize }));
vi.mock('./privateAssetCache', () => ({ cachedPrivateAssetUrl: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  storage: { from: mocks.storage }, auth: { getUser: mocks.user },
  from: () => ({ update: mocks.update }),
} }));
import { uploadWorkbookAsset } from './workbooks';
import { uploadContentFile } from './content';
import { uploadTeacherAvatar } from './teachers';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.storage.mockReturnValue({ upload: mocks.upload, remove: mocks.remove, getPublicUrl: (path: string) => ({ data: { publicUrl: `https://example.test/avatars/${path}` } }) });
  mocks.upload.mockResolvedValue({ error: null });
  mocks.user.mockResolvedValue({ data: { user: { id: 'user' } }, error: null });
  mocks.update.mockReturnValue({ eq: mocks.eq });mocks.eq.mockResolvedValue({ error: null });
  mocks.optimize.mockImplementation(async (file: File) => file);
  vi.stubGlobal('crypto', { randomUUID: () => 'unique-id' });
});

afterEach(() => vi.unstubAllGlobals());

describe('common Storage upload entry points', () => {
  const original = new File(['original'], 'Lesson.PNG', { type: 'image/png' });
  const optimized = new File(['webp'], 'Lesson.webp', { type: 'image/webp' });
  it('prepares workbook, theory, task and dictionary assets before upload with matching MIME and path', async () => {
    let finish: (file: File) => void;
    mocks.optimize.mockReturnValue(new Promise(resolve => { finish = resolve; }));
    const pending = uploadWorkbookAsset(original);
    expect(mocks.upload).not.toHaveBeenCalled();finish!(optimized);
    expect(await pending).toMatch(/\.webp$/);
    expect(mocks.optimize).toHaveBeenCalledWith(original);
    expect(mocks.storage).toHaveBeenCalledWith('workbook-assets');
    expect(mocks.upload).toHaveBeenCalledWith(expect.stringMatching(/\.webp$/), optimized, { contentType: 'image/webp', cacheControl: '3600', upsert: false });
  });
  it('keeps the content account prefix and persists the optimized filename, never overwriting an original', async () => {
    mocks.optimize.mockResolvedValue(optimized);
    const result = await uploadContentFile('student', original);
    expect(result).toEqual({ url: expect.stringMatching(/^student\/.*_unique-id_Lesson.webp$/), name: 'Lesson.webp' });
    expect(mocks.upload).toHaveBeenCalledWith(result.url, optimized, { contentType: 'image/webp', cacheControl: '3600', upsert: false });
  });
  it('retains audio and PDF bytes and filenames', async () => {
    for (const [name, type] of [['voice.mp3', 'audio/mpeg'], ['exercise.pdf', 'application/pdf']]) {
      const file = new File(['unchanged'], name, { type });
      await uploadWorkbookAsset(file);
      expect(mocks.upload).toHaveBeenLastCalledWith(expect.stringContaining(name.split('.').pop()!), file, expect.objectContaining({ contentType: type }));
    }
  });
  it('optimizes allowed avatars, preserves the previous object, and retains original validation', async () => {
    mocks.optimize.mockResolvedValue(optimized);
    await uploadTeacherAvatar('teacher', original, 'https://example.test/avatars/old.png');
    expect(mocks.upload).toHaveBeenCalledWith(expect.stringMatching(/^user\/teacher-.*\.webp$/), optimized, { contentType: 'image/webp', cacheControl: '3600', upsert: false });
    expect(mocks.update).toHaveBeenCalledWith({ avatar_url: expect.stringMatching(/\.webp$/) });
    expect(mocks.remove).not.toHaveBeenCalled();
    mocks.optimize.mockClear();
    await expect(uploadTeacherAvatar('teacher', new File(['gif'], 'animated.gif', { type: 'image/gif' }))).rejects.toThrow('Only JPG');
    expect(mocks.optimize).not.toHaveBeenCalled();
  });
  it('preserves existing upload error handling', async () => {
    mocks.upload.mockResolvedValue({ error: new Error('Denied') });
    await expect(uploadContentFile('student', original)).rejects.toThrow('Denied');
    await expect(uploadTeacherAvatar('teacher', original)).rejects.toThrow('Denied');
    const warn = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await uploadWorkbookAsset(original)).toBeNull();warn.mockRestore();
  });
});
