import { describe, expect, it, vi } from 'vitest';
import { supabase } from '@/integrations/supabase/client';
import { giftStars } from './stars';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn() } }));
describe('giftStars', () => {
  it('reports database failure instead of silently succeeding', async () => {
    const eq = vi.fn().mockResolvedValue({ error: { message: 'permission denied' } });
    const update = vi.fn().mockReturnValue({ eq });
    vi.mocked(supabase.from).mockReturnValue({ update } as never);
    await expect(giftStars('student', 10, 33, 50, 0)).rejects.toThrow('permission denied');
    expect(update).toHaveBeenCalledWith({ star_balance: 43, total_stars_earned: 60, pending_celebration: 10 });
    expect(eq).toHaveBeenCalledWith('id', 'student');
  });
});
