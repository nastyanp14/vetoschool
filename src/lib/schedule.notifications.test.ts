import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), teacherError: false, attendanceError: false, calls: [] as Array<{ table: string; method: string; args: unknown[] }> }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mock.from, rpc: mock.rpc } }));
vi.mock('./storage', () => ({ cacheGet: vi.fn(), cacheSet: vi.fn() }));
vi.mock('./telegram', () => ({ notifyLessonConducted: vi.fn(), notifyScheduleSaved: vi.fn() }));
vi.mock('./queryCache', () => ({ cachedQuery: (_key: string, _ttl: number, fn: () => unknown) => fn(), invalidateQueryCache: vi.fn(), QUERY_LIMITS: { smallList: 100, userList: 1000 } }));
import { loadStudentSchedule, saveStudentSchedule } from './schedule';

beforeEach(() => {
  mock.calls = [];
  mock.attendanceError = false;
  mock.teacherError = false;
  mock.rpc.mockImplementation(() => Promise.resolve(mock.teacherError ? { error: { message: 'Offline' } } : { data: [{ schedule_id: 'lesson', teacher_name: 'Anna Smith' }] }));
  mock.from.mockImplementation((table: string) => {
    const query: Record<string, unknown> = {};
    for (const method of ['select', 'eq', 'or', 'order', 'limit', 'upsert', 'delete']) {
      query[method] = (...args: unknown[]) => {
        mock.calls.push({ table, method, args });
        if (method === 'upsert') return Promise.resolve({ error: null });
        if (method !== 'limit') return query;
        if (table === 'student_group_members') return Promise.resolve({ data: [{ group_id: 'group' }] });
        if (table === 'lesson_attendance') return Promise.resolve(mock.attendanceError ? { error: { message: 'Offline' } } : { data: [{ lesson_id: 'lesson', status: 'absent_unexcused', updated_at: '2026-11-01T15:00:00Z' }] });
        return Promise.resolve({ data: [{ id: 'lesson', group_id: 'group', scheduled_date: '2026-11-01', day: 'Sunday', time: '14:00', topic: 'Animals', lesson_status: 'completed' }] });
      };
    }
    return query;
  });
});

describe('student schedule attendance for notifications', () => {
  it('attaches the assigned teacher name using the student-scoped lookup', async () => {
    const rows = await loadStudentSchedule('child');
    expect(rows[0].teacherName).toBe('Anna Smith');
    expect(mock.rpc).toHaveBeenCalledWith('student_schedule_teacher_names', { _student_id: 'child' });
  });
  it('keeps the schedule available if teacher names cannot be loaded', async () => {
    mock.teacherError = true;
    const rows = await loadStudentSchedule('child');
    expect(rows[0]).toMatchObject({ id: 'lesson', teacherName: null });
  });
  it('loads only the requested student’s attendance and attaches it to group lessons', async () => {
    const rows = await loadStudentSchedule('child');
    expect(rows[0]).toMatchObject({ id: 'lesson', isConducted: true, attendanceStatus: 'absent_unexcused', attendanceUpdatedAt: '2026-11-01T15:00:00Z' });
    expect(mock.calls).toContainEqual({ table: 'lesson_attendance', method: 'eq', args: ['student_id', 'child'] });
  });
  it('keeps attendance unknown when loading fails instead of inferring absence', async () => {
    mock.attendanceError = true;
    const rows = await loadStudentSchedule('child');
    expect(rows[0]).toMatchObject({ isConducted: true, attendanceStatus: null, attendanceUpdatedAt: null });
  });
});

it('saves only edited personal slots without deleting other lessons', async () => {
  const edited = { id: 'edited', day: 'Tuesday', time: '15:00', topic: 'Numbers', isConducted: false };
  const unchanged = { ...edited, id: 'unchanged' };
  const group = { ...edited, id: 'group-lesson', groupId: 'group' };

  await saveStudentSchedule('child', [edited, unchanged, group], new Set([edited.id, group.id]));

  expect(mock.calls.filter(call => call.method === 'delete')).toHaveLength(0);
  expect(mock.calls.filter(call => call.method === 'upsert')).toEqual([{
    table: 'schedules',
    method: 'upsert',
    args: [[expect.objectContaining({ id: 'edited', user_id: 'child', topic: 'Numbers' })], { onConflict: 'id' }],
  }]);
});
