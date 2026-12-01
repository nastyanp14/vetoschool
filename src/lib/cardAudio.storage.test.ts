import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from '@/integrations/supabase/client';
import { signedLessonAudioUrl } from './cardAudio';
import { clearPrivateAssetCache } from './privateAssetCache';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { storage: { from: vi.fn() } } }));
const generated = vi.fn(); const workbook = vi.fn();
beforeEach(() => {
  clearPrivateAssetCache(); vi.clearAllMocks();
  generated.mockResolvedValue({ data: { signedUrl: 'https://assets.test/generated' }, error: null });
  workbook.mockResolvedValue({ data: { signedUrl: 'https://assets.test/workbook' }, error: null });
  vi.mocked(supabase.storage.from).mockImplementation(bucket => ({ createSignedUrl: bucket === 'lesson-audio' ? generated : workbook }) as unknown as ReturnType<typeof supabase.storage.from>);
});
describe('Merged lesson audio storage support', () => {
  it('signs generated audio and caches the capability', async () => {
    expect(await signedLessonAudioUrl('lesson-audio/word.mp3')).toBe('https://assets.test/generated');
    expect(await signedLessonAudioUrl('lesson-audio/word.mp3')).toBe('https://assets.test/generated');
    expect(generated).toHaveBeenCalledOnce(); expect(generated).toHaveBeenCalledWith('word.mp3', 3600); expect(workbook).not.toHaveBeenCalled();
  });
  it('retains the remote workbook audio fallback with normalized bucket prefixes', async () => {
    generated.mockResolvedValue({ data: null, error: new Error('not in generated bucket') });
    expect(await signedLessonAudioUrl('/workbook-assets/uploads/word.mp3')).toBe('https://assets.test/workbook');
    expect(workbook).toHaveBeenCalledWith('uploads/word.mp3', 3600);
  });
  it('keeps direct URLs and rejects missing or unavailable assets gracefully', async () => {
    expect(await signedLessonAudioUrl('https://assets.test/direct')).toBe('https://assets.test/direct');
    expect(await signedLessonAudioUrl('')).toBeNull();
    generated.mockResolvedValue({ data: null, error: new Error('missing') }); workbook.mockResolvedValue({ data: null, error: new Error('missing') });
    expect(await signedLessonAudioUrl('missing.mp3')).toBeNull();
  });
});
