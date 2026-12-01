import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import InteractiveLessonRoom from './InteractiveLessonRoom';
import LiveEventDetails from './LiveEventDetails';
import { recordLiveEvent } from '../lib/live';
import type { LiveEvent } from '../lib/live';
import type { Lesson } from '../lib/workbooks';

vi.mock('../lib/workbooks', () => ({
  listTasks: vi.fn().mockResolvedValue([{ id: 'task', lesson_id: 'lesson', order: 0, mechanic_type: 'word_lego', payload_json: { pairs: [{ left: { text: 'rain' }, right: { text: 'bow' } }, { left: { text: 'sun' }, right: { text: 'shine' } }] } }]),
  signedUrlFor: vi.fn(), markLessonComplete: vi.fn(), completeAssignedInteractiveContent: vi.fn(),
}));
vi.mock('../lib/live', () => ({
  startLiveSession: vi.fn().mockResolvedValue({ id: 'session' }),
  recordLiveEvent: vi.fn().mockResolvedValue(undefined), updateLiveSession: vi.fn(),
  subscribeLiveSessionEvents: vi.fn(() => () => {}), listLatestTeacherHint: vi.fn().mockResolvedValue(null),
  abandonLiveSession: vi.fn(), completeLiveSession: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }) } }));
vi.mock('./TheoryLessonView', () => ({ default: () => null }));
vi.mock('./OwlPlayer', () => ({ default: () => null }));
vi.mock('./StudentAvatar', () => ({ default: () => null }));
vi.mock('./StudentAccountMenu', () => ({ default: () => null }));
vi.mock('./ThemeToggle', () => ({ default: () => null }));
vi.mock('./WorkbookAssetImage', () => ({ WorkbookAssetImage: () => null }));
vi.mock('../lib/stars', () => ({ findAvatar: () => null }));
afterEach(cleanup);

describe('child actions reaching the teacher live journal', () => {
  it('records and displays the chosen card, wrong destination, correction and subsequent successful pair', async () => {
    const lesson: Lesson = { id: 'lesson', unit_id: 'unit', title: 'Words', lesson_number: 1, order: 0, type: 'practice', stars_reward: 5 };
    render(<MemoryRouter><InteractiveLessonRoom lesson={lesson} userId="student" onExit={vi.fn()} onCompleted={vi.fn()} /></MemoryRouter>);
    const left = await screen.findByRole('button', { name: 'rain' });
    await waitFor(() => expect(vi.mocked(recordLiveEvent).mock.calls.some(([call]) => call.eventType === 'task_opened')).toBe(true));
    fireEvent.click(left);
    fireEvent.click(screen.getByRole('button', { name: 'shine' }));
    fireEvent.click(screen.getByRole('button', { name: 'bow' }));
    const calls = vi.mocked(recordLiveEvent).mock.calls.map(([call]) => call);
    expect(calls.find(call => call.eventType === 'choice_selected')?.payload.detailRows).toMatchObject([{ key: 'selected', value: 'rain' }]);
    const wrong = calls.find(call => call.eventType === 'answer_wrong');
    const correct = calls.find(call => call.eventType === 'answer_correct');
    expect(wrong).toMatchObject({ sessionId: 'session', taskId: 'task', payload: { questionKey: 'task:word_lego:0' } });
    expect(correct?.payload.detailRows).toMatchObject([{ key: 'connection', value: 'rain → bow' }]);
    cleanup();
    const saved: LiveEvent = { id: 'event', session_id: 'session', lesson_id: 'lesson', student_id: 'student', actor_user_id: 'student', actor_role: 'student', task_id: 'task', created_at: '', event_type: 'answer_wrong', payload_json: wrong?.payload };
    render(<LiveEventDetails event={saved} lang="ru" />);
    expect(screen.getByText('rain → shine')).toBeInTheDocument();
    expect(screen.getByText('rain → bow')).toBeInTheDocument();
  });
});
