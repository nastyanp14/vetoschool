import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { supabaseAccess } from './context';
import { requestSchema } from './policy';
vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn() }));
const getUser = vi.fn();
const from = vi.fn();
const queries: { table: string; calls: unknown[][] }[] = [];
const rows: Record<string, unknown[]> = {};
beforeEach(() => {
  vi.clearAllMocks(); queries.length = 0; for (const k of Object.keys(rows)) delete rows[k];
  getUser.mockResolvedValue({ data: { user: { id: 'student-one' } }, error: null });
  rows.user_roles = [{ role: 'student' }];
  from.mockImplementation(table => {
    const calls: unknown[][] = []; queries.push({ table, calls });
    const q = { select: (...args: unknown[]) => { calls.push(['select', ...args]); return q; }, eq: (...args: unknown[]) => { calls.push(['eq', ...args]); return q; }, in: (...args: unknown[]) => { calls.push(['in', ...args]); return q; }, order: () => q, limit: async () => ({ data: rows[table] ?? [], error: null }) };
    return q;
  });
  vi.mocked(createClient).mockReturnValue({ auth: { getUser }, from } as unknown as ReturnType<typeof createClient>);
});
const authenticate = () => supabaseAccess({ VITE_SUPABASE_URL: 'https://test.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'existing-public-key' })('student-jwt', new AbortController().signal);

describe('AI Tutor Supabase context access', () => {
  it('verifies the JWT remotely and uses the student JWT for RLS reads', async () => {
    await authenticate();
    expect(getUser).toHaveBeenCalledWith('student-jwt');
    expect(createClient).toHaveBeenCalledWith('https://test.supabase.co', 'existing-public-key', expect.objectContaining({ global: expect.objectContaining({ headers: { Authorization: 'Bearer student-jwt' } }) }));
    expect(queries[0].calls).toContainEqual(['eq', 'user_id', 'student-one']);
  });
  it('rejects invalid sessions and accounts without the student role', async () => {
    getUser.mockResolvedValueOnce({ data: { user: null }, error: new Error('invalid') });
    await expect(authenticate()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    rows.user_roles = []; await expect(authenticate()).rejects.toMatchObject({ code: 'STUDENT_REQUIRED' });
  });
  it('uses approved workbooks and reference theory text without student profiles or task answers', async () => {
    rows.workbooks = [{ id: 'global-book', is_global: true }, { id: 'other-book', is_global: false }];
    rows.workbook_assignments = [{ workbook_id: 'assigned-book' }]; rows.units = [{ id: 'allowed-unit' }];
    rows.lessons = [{ id: 'lesson', title: 'Present Simple' }];
    rows.interactive_tasks = [{ lesson_id: 'lesson', payload_json: { title: 'Present Simple', blocks: [{ type: 'rule', body: 'Add -s with she.' }], answer: 'private answer', user_name: 'Private Child' } }];
    const session = await authenticate();
    const result = await session.materials(requestSchema.parse({ text: 'Present Simple', context: { interfaceLanguage: 'en' } }));
    expect(result).toContain('Add -s'); expect(result).not.toContain('Private'); expect(result).not.toContain('private answer');
    expect(queries.find(x => x.table === 'units')!.calls).toContainEqual(['in', 'workbook_id', ['global-book', 'assigned-book']]);
    expect(queries.some(x => x.table === 'profiles')).toBe(false);
  });
});
