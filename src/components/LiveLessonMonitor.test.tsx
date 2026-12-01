import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LiveLessonMonitor from './LiveLessonMonitor';
import {
  listLiveEvents, listLiveSessions, sendTeacherHint,
  subscribeLiveSessionEvents, subscribeLiveSessions,
  type LiveEvent, type LiveSession,
} from '../lib/live';

vi.mock('../lib/live', () => ({
  listLiveEvents: vi.fn(), listLiveSessions: vi.fn(), sendTeacherHint: vi.fn(),
  subscribeLiveSessionEvents: vi.fn(), subscribeLiveSessions: vi.fn(),
}));
vi.mock('../hooks/useLiveEventTasks', () => ({ useLiveEventTasks: () => [] }));
vi.mock('./WorkbookAssetImage', () => ({ WorkbookAssetImage: () => null }));

const users = [{ id: 'assigned', name: 'Анна' }];
const session = (id: string, studentId: string, status: LiveSession['status'] = 'active'): LiveSession => ({
  id, student_id: studentId, status, lesson_id: `lesson-${id}`, lesson_title: `Lesson ${id}`,
  student_name: studentId === 'other' ? 'Марк' : undefined,
  current_task_id: null, current_task_index: 0,
  started_at: '2026-11-13T10:00:00Z', last_seen_at: '2026-11-13T10:01:00Z', completed_at: null,
});
const sessions = [session('one', 'assigned'), session('two', 'other'), session('finished', 'finished', 'completed')];
const event: LiveEvent = {
  id: 'event', session_id: 'two', lesson_id: 'lesson-two', student_id: 'other',
  actor_user_id: 'other', actor_role: 'student', event_type: 'answer_wrong',
  task_id: 'task', created_at: '2026-11-13T10:01:00Z',
  payload_json: { detailRows: [{ key: 'answer', value: 'cat', expected: 'dog', correct: false }] },
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(listLiveSessions).mockResolvedValue(sessions);
  vi.mocked(listLiveEvents).mockResolvedValue([]);
  vi.mocked(subscribeLiveSessions).mockReturnValue(vi.fn());
  vi.mocked(subscribeLiveSessionEvents).mockReturnValue(vi.fn());
});
afterEach(cleanup);

describe('shared administrator and teacher live lessons', () => {
  it('shows every active administrator session, including students outside the local user list', async () => {
    render(<LiveLessonMonitor users={users} />);
    expect(await screen.findByRole('button', { name: /Анна/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Марк/ })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByText('Lesson finished')).not.toBeInTheDocument();
    expect(listLiveEvents).toHaveBeenCalledWith('one');
  });

  it('keeps the teacher restricted to assigned students, including an empty assignment list', async () => {
    const { rerender } = render(<LiveLessonMonitor users={users} restrictToUsers />);
    expect(await screen.findByText('Анна')).toBeInTheDocument();
    expect(screen.queryByText('Марк')).not.toBeInTheDocument();
    rerender(<LiveLessonMonitor users={[]} restrictToUsers />);
    expect(await screen.findByText('Пока никто не проходит интерактивный урок.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Подсказка ребёнку' })).toBeDisabled();
  });

  it('switches event subscriptions and renders detailed realtime events once', async () => {
    const unsubscribe = vi.fn();
    vi.mocked(subscribeLiveSessionEvents).mockReturnValue(unsubscribe);
    render(<LiveLessonMonitor users={users} />);
    fireEvent.click(await screen.findByRole('button', { name: /Марк/ }));
    await waitFor(() => expect(subscribeLiveSessionEvents).toHaveBeenLastCalledWith('two', expect.any(Function)));
    expect(unsubscribe).toHaveBeenCalled();
    const onEvent = vi.mocked(subscribeLiveSessionEvents).mock.calls.at(-1)![1];
    act(() => { onEvent(event); onEvent(event); });
    expect(screen.getAllByText('ошибся')).toHaveLength(1);
    expect(screen.getByText(/cat/)).toBeInTheDocument();
    expect(screen.getByText(/dog/)).toBeInTheDocument();
  });

  it('sends the trimmed hint to the selected student and clears it after success', async () => {
    render(<LiveLessonMonitor users={users} />);
    const send = screen.getByRole('button', { name: 'Отправить' });
    expect(send).toBeDisabled();
    fireEvent.click(await screen.findByRole('button', { name: /Марк/ }));
    const input = screen.getByRole('textbox', { name: 'Подсказка ребёнку' });
    fireEvent.change(input, { target: { value: '  Попробуй ещё раз  ' } });
    fireEvent.click(send);
    await waitFor(() => expect(sendTeacherHint).toHaveBeenCalledWith(sessions[1], 'Попробуй ещё раз'));
    await waitFor(() => expect(input).toHaveValue(''));
    expect(listLiveEvents).toHaveBeenLastCalledWith('two');
  });

  it('updates sessions in realtime and removes subscriptions on unmount', async () => {
    const unsubscribe = vi.fn();
    vi.mocked(subscribeLiveSessions).mockReturnValue(unsubscribe);
    const { unmount } = render(<LiveLessonMonitor users={users} />);
    await screen.findByText('Анна');
    vi.mocked(listLiveSessions).mockResolvedValue([]);
    act(() => { vi.mocked(subscribeLiveSessions).mock.calls[0][0](); });
    expect(await screen.findByText('Пока никто не проходит интерактивный урок.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Отправить' })).toBeDisabled();
    unmount();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('allows retry after a failed session read and uses the selected language', async () => {
    vi.mocked(listLiveSessions).mockRejectedValueOnce(new Error('offline')).mockResolvedValue([]);
    render(<LiveLessonMonitor users={users} lang="ua" />);
    expect(await screen.findByText(/Live-режим очікує.*offline/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Оновити' }));
    expect(await screen.findByText('Поки ніхто не проходить інтерактивний урок.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Журнал дій' })).toBeInTheDocument();
  });
});
