import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LiveEventDetails from './LiveEventDetails';
import { useLiveEventTasks } from '../hooks/useLiveEventTasks';
import { listTasks } from '../lib/workbooks';
import { clearQueryCache } from '../lib/queryCache';
import type { LiveEvent } from '../lib/live';

const backend = vi.hoisted(() => ({ limit: vi.fn(), rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ order: () => ({ limit: backend.limit }) }) }) }),
    rpc: backend.rpc,
  },
}));
vi.mock('./WorkbookAssetImage', () => ({ WorkbookAssetImage: () => null }));

const tasks = [{ id: 'task', lesson_id: 'lesson', order: 0, mechanic_type: 'word_lego', payload_json: { pairs: [{ left: { text: 'lo' }, right: { text: 've' } }, { left: { text: 'ca' }, right: { text: 't' } }] } }];
const event: LiveEvent = { id: 'event', session_id: 'session', lesson_id: 'lesson', student_id: 'student', actor_user_id: 'student', actor_role: 'student', task_id: 'task', created_at: '', event_type: 'answer_wrong', payload_json: { mechanic: 'word_lego', left: 0, right: 1, expected: 0 } };
const events = [event];
function LegacyJournal() {
  const tasks = useLiveEventTasks('lesson', events);
  return <LiveEventDetails event={event} lang="ru" tasks={tasks} />;
}

beforeEach(() => {
  clearQueryCache();
  vi.clearAllMocks();
  backend.limit.mockResolvedValue({ data: [], error: null });
  backend.rpc.mockResolvedValue({ data: tasks, error: null });
});
afterEach(cleanup);

describe('live journal when RLS hides tasks from the teacher', () => {
  it('loads through RPC after a successful empty select and resolves old numbers to the actual task text', async () => {
    render(<LegacyJournal />);
    expect(await screen.findByText('lo → t')).toBeInTheDocument();
    expect(screen.getByText('lo → ve')).toBeInTheDocument();
    expect(screen.queryByText('#1 → #2')).not.toBeInTheDocument();
    expect(backend.rpc).toHaveBeenCalledWith('get_interactive_tasks_for_lesson', { _lesson_id: 'lesson' });
  });

  it('avoids the extra RPC when the direct select already contains the task', async () => {
    backend.limit.mockResolvedValue({ data: tasks, error: null });
    expect(await listTasks('lesson')).toEqual(tasks);
    expect(backend.rpc).not.toHaveBeenCalled();
  });

  it('keeps an actually empty lesson empty after both reads', async () => {
    backend.rpc.mockResolvedValue({ data: [], error: null });
    expect(await listTasks('empty-lesson')).toEqual([]);
    expect(backend.rpc).toHaveBeenCalledTimes(1);
  });
});
