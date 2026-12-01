import { beforeEach, describe, expect, it, vi } from 'vitest';

const database = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: database }));
import { loadTeacherNotificationInbox, saveTeacherNotificationState } from './teachers';

describe('teacher inbox persistence', () => {
  beforeEach(() => vi.clearAllMocks());
  it('updates an existing school notification by both row and teacher IDs', async () => {
    const eq = vi.fn();
    eq.mockReturnValueOnce({ eq }).mockResolvedValueOnce({ error: null });
    const update = vi.fn().mockReturnValue({ eq });
    database.from.mockReturnValue({ update });
    await saveTeacherNotificationState({ teacherId: 't1', databaseId: 'db1', eventKey: 'school:db1', type: 'Admin message', title: 'School news', opened: true });
    expect(database.from).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ read_at: expect.any(String), opened_at: expect.any(String) }));
    expect(eq.mock.calls).toEqual([['id', 'db1'], ['teacher_id', 't1']]);
  });
  it('surfaces failed reads so the view can restore its previous state', async () => {
    const failure = new Error('Network unavailable');
    const eq = vi.fn(); eq.mockReturnValueOnce({ eq }).mockResolvedValueOnce({ error: failure });
    database.from.mockReturnValue({ update: () => ({ eq }) });
    await expect(saveTeacherNotificationState({ teacherId: 't1', databaseId: 'db1', eventKey: 'school:db1', type: 'Admin message', title: 'School news' })).rejects.toThrow('Network unavailable');
  });
  it('loads only the selected teacher inbox and decodes persisted read status', async () => {
    const limit = vi.fn().mockResolvedValue({ data: [{ id: 'db1', type: 'admin_message', title: 'School news', created_at: '2026-11-09', read_at: '2026-11-09' }], error: null });
    const order = vi.fn().mockReturnValue({ limit });
    const eq = vi.fn().mockReturnValue({ order });
    database.from.mockReturnValue({ select: vi.fn().mockReturnValue({ eq }) });
    const result = await loadTeacherNotificationInbox('t1');
    expect(eq).toHaveBeenCalledWith('teacher_id', 't1');
    expect(result.messages[0]).toMatchObject({ databaseId: 'db1', read: true });
    expect(result.states['school:db1'].read).toBe(true);
  });
});
