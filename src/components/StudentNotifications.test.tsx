import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StudentNotifications from './StudentNotifications';
import type { ContentItem } from '@/lib/content';
import type { ScheduleSlot } from '@/lib/schedule';
import type { Conference } from '@/components/meet-management/model';
import { notificationDismissedKey, saveDismissedNotifications } from '@/lib/studentNotifications';

const mock = vi.hoisted(() => ({ rows: [] as Conference[] }));
vi.mock('@/hooks/useConferences', () => ({ useConferences: () => ({ rows: mock.rows, error: '', syncError: '', refresh: vi.fn() }) }));
const work: ContentItem = { id: 'work', moduleId: 'unit', type: 'homework', title: 'Hello', emoji: '', unlocked: true, createdAt: '2026-11-01T12:00:00' };
beforeEach(() => {
  mock.rows = [];
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('StudentNotifications', () => {
  it('clears the visible list, persists across remounting and still shows new events', async () => {
    const props = { userId: 'one', lang: 'ru' as const, content: [work], schedule: [], onOpen: vi.fn() };
    const view = render(<StudentNotifications {...props} />);
    fireEvent.click(screen.getByRole('button', { name: /Уведомления:/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Очистить уведомления' }));
    expect(screen.queryByText('Hello')).not.toBeInTheDocument();
    expect(screen.getByText('Пока всё спокойно')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Уведомления' })).toBeInTheDocument();
    view.unmount();
    render(<StudentNotifications {...props} content={[work, { ...work, id: 'new', title: 'New homework' }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Уведомления: непрочитанных 1' }));
    expect(await screen.findByText('New homework')).toBeInTheDocument();
    expect(screen.queryByText('Hello')).not.toBeInTheDocument();
  });
  it('dismisses one event and undoes the action without changing read state or hiding new arrivals', async () => {
    const props = { userId: 'one', lang: 'en' as const, content: [work, { ...work, id: 'second', title: 'Second' }], schedule: [], onOpen: vi.fn() };
    const view = render(<StudentNotifications {...props} />);
    fireEvent.click(screen.getByRole('button', { name: /Notifications:/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Dismiss notification: Homework assigned — Hello' }));
    expect(screen.queryByText('Hello')).not.toBeInTheDocument();
    expect(screen.getByText('Second')).toBeInTheDocument();
    expect(screen.getByText('Unread: 1')).toBeInTheDocument();
    view.rerender(<StudentNotifications {...props} content={[...props.content, { ...work, id: 'new', title: 'New' }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByText('Hello')).toBeInTheDocument();
    expect(screen.getByText('New')).toBeInTheDocument();
    expect(screen.getByText('Unread: 3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear notifications' }));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByText('Unread: 3')).toBeInTheDocument();
  });
  it('syncs dismissal from other tabs and keeps it separate for each student', async () => {
    const props = { userId: 'one', lang: 'ru' as const, content: [work], schedule: [], onOpen: vi.fn() };
    const view = render(<StudentNotifications {...props} />);
    fireEvent.click(screen.getByRole('button', { name: /Уведомления:/ }));
    await screen.findByText('Hello');
    act(() => {
      saveDismissedNotifications('one', new Set(['homework:work']));
      window.dispatchEvent(new StorageEvent('storage', { key: notificationDismissedKey('one') }));
    });
    expect(screen.queryByText('Hello')).not.toBeInTheDocument();
    view.rerender(<StudentNotifications {...props} userId="two" />);
    fireEvent.click(screen.getByRole('button', { name: 'Уведомления: непрочитанных 1' }));
    expect(await screen.findByText('Hello')).toBeInTheDocument();
  });
  it.each(['Dismiss notification: Homework assigned — Hello', 'Clear notifications'])('expires undo after seven seconds for %s, even while closed', (action) => {
    vi.useFakeTimers();
    render(<StudentNotifications userId="one" lang="en" content={[work]} schedule={[]} onOpen={vi.fn()} />);
    const trigger = screen.getByRole('button', { name: /Notifications:/ });
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: action }));
    act(() => vi.advanceTimersByTime(6_999));
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    act(() => vi.advanceTimersByTime(1));
    fireEvent.click(trigger);
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
    expect(screen.queryByText('Notifications cleared')).not.toBeInTheDocument();
    expect(screen.queryByText('Hello')).not.toBeInTheDocument();
    expect(screen.getByText('All quiet for now')).toBeInTheDocument();
  });
  it('gives a new deletion a full seven seconds to undo', () => {
    vi.useFakeTimers();
    render(<StudentNotifications userId="one" lang="en" content={[work, { ...work, id: 'second', title: 'Second' }]} schedule={[]} onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Notifications:/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification: Homework assigned — Hello' }));
    act(() => vi.advanceTimersByTime(6_000));
    fireEvent.click(screen.getByRole('button', { name: 'Clear notifications' }));
    act(() => vi.advanceTimersByTime(6_999));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByText('Second')).toBeInTheDocument();
    expect(screen.queryByText('Hello')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
  });
  it('shows a new lesson status after its earlier reminder was cleared', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-02T14:19:59'));
    mock.rows = [{ id: 'lesson', title: 'Animals', type: 'individual', teacherId: 'teacher', studentIds: [],
      date: '2026-11-02', time: '14:20', duration: 45, description: '', status: 'scheduled', code: 'ABC' }];
    render(<StudentNotifications userId="one" lang="ru" content={[]} schedule={[]} onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Уведомления:/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Очистить уведомления' }));
    expect(screen.queryByText('Animals')).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1_000));
    expect(screen.getByText('Ожидаем начала урока')).toBeInTheDocument();
    expect(screen.getByText('Animals')).toBeInTheDocument();
  });
  it('replaces an expired conference countdown with waiting, then enables entry when the teacher starts it', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-02T14:19:59'));
    const conference: Conference = { id: 'lesson', roomId: 'room', title: 'Animals', type: 'individual', teacherId: 'teacher', studentIds: [],
      date: '2026-11-02', time: '14:20', duration: 45, description: '', status: 'scheduled', code: 'ABC' };
    mock.rows = [conference];
    const props = { userId: 'one', lang: 'ru' as const, content: [], schedule: [], onOpen: vi.fn() };
    const view = render(<StudentNotifications {...props} />);
    fireEvent.click(screen.getByRole('button', { name: /Уведомления:/ }));
    expect(screen.getByRole('timer')).toHaveAccessibleName('До начала 00:01');
    act(() => vi.advanceTimersByTime(1_000));
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    expect(screen.getByText('Ожидаем начала урока')).toBeInTheDocument();
    expect(screen.getByText(/Преподаватель ещё не запустил занятие/)).toBeInTheDocument();
    expect(screen.getByText('Animals').closest('article')).toHaveClass('is-waiting');
    expect(screen.queryByRole('button', { name: 'Войти на урок' })).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(5 * 60_000));
    expect(screen.getByText('Ожидаем начала урока')).toBeInTheDocument();
    mock.rows = [{ ...conference, status: 'active', startedAt: new Date().toISOString() }];
    view.rerender(<StudentNotifications {...props} />);
    expect(screen.queryByText('Ожидаем начала урока')).not.toBeInTheDocument();
    expect(screen.getByText('Урок идёт')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Войти на урок' }));
    expect(props.onOpen).toHaveBeenCalledWith(expect.objectContaining({ kind: 'live', roomId: 'room' }));
  });
  it.each([['ua', 'Очікуємо початку уроку', 'Викладач ще не розпочав заняття.'], ['en', 'Waiting for the lesson to start', 'Your teacher has not started the lesson yet.']] as const)('localizes the %s waiting state', (lang, title, hint) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-02T14:20:00'));
    mock.rows = [{ id: 'lesson', title: 'Animals', type: 'individual', teacherId: 'teacher', studentIds: [],
      date: '2026-11-02', time: '14:20', duration: 45, description: '', status: 'scheduled', code: 'ABC' }];
    render(<StudentNotifications userId="one" lang={lang} content={[]} schedule={[]} onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.getByText(text => text.startsWith(hint))).toBeInTheDocument();
  });
  it('shows attended and missed outcomes with distinct styling and opens history without joining', async () => {
    const conference: Conference = { id: 'present', roomId: 'closed-room', title: 'Animals', type: 'group', teacherId: 'teacher', studentIds: [],
      date: '2026-11-01', time: '14:00', duration: 60, description: '', status: 'completed', code: 'ABC', endedAt: '2026-11-01T15:00:00', attendance: 'present' };
    mock.rows = [conference, { ...conference, id: 'absent', title: 'Colors', attendance: 'absent' }];
    const onOpen = vi.fn();
    render(<StudentNotifications userId="one" lang="ru" content={[]} schedule={[]} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button', { name: /Уведомления:/ }));
    expect(await screen.findByText('Урок окончен')).toBeInTheDocument();
    const missed = screen.getByText('Вы пропустили урок').closest('article');
    expect(missed).toHaveClass('is-missed', 'is-unread');
    expect(screen.getByText('Урок окончен').closest('article')).toHaveClass('is-completed');
    expect(screen.queryByRole('button', { name: 'Войти на урок' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Отметить прочитанным: Вы пропустили урок — Colors' }));
    expect(missed).toHaveClass('is-missed', 'is-read');
    fireEvent.click(missed!.querySelector('button')!);
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ kind: 'missed', target: 'online-class' }));
    expect(onOpen.mock.calls[0][0]).not.toHaveProperty('roomId');
  });
  it('counts down every second, stays highlighted when read and switches at lesson start', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-02T14:19:58'));
    const schedule: ScheduleSlot[] = [{ id: 'lesson', day: 'Monday', date: '2026-11-02', time: '14:20', topic: 'Animals', isConducted: false }];
    render(<StudentNotifications userId="one" lang="ru" content={[]} schedule={schedule} onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Уведомления:/ }));
    expect(screen.getByRole('timer')).toHaveAccessibleName('До начала 00:02');
    expect(screen.getByText('Animals').closest('article')).toHaveClass('is-reminder');
    fireEvent.click(screen.getByRole('button', { name: 'Прочитать все' }));
    expect(screen.getByText('Animals').closest('article')).toHaveClass('is-reminder', 'is-read');
    act(() => vi.advanceTimersByTime(1_000));
    expect(screen.getByRole('timer')).toHaveAccessibleName('До начала 00:01');
    act(() => vi.advanceTimersByTime(1_000));
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    expect(screen.getByText('Занятие началось')).toBeInTheDocument();
  });
  it.each([['ua', 'До початку'], ['en', 'Starts in']] as const)('localizes the %s countdown and refreshes it when reopened', (lang, label) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-02T14:00:00'));
    const schedule: ScheduleSlot[] = [{ id: 'lesson', day: 'Monday', date: '2026-11-02', time: '14:20', topic: 'Animals', isConducted: false }];
    render(<StudentNotifications userId="one" lang={lang} content={[]} schedule={schedule} onOpen={vi.fn()} />);
    const trigger = screen.getByRole('button');
    fireEvent.click(trigger);
    expect(screen.getByRole('timer')).toHaveAccessibleName(`${label} 20:00`);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    act(() => vi.advanceTimersByTime(7_000));
    fireEvent.click(trigger);
    expect(screen.getByRole('timer')).toHaveAccessibleName(`${label} 19:53`);
  });
  it('opens without marking read, closes on Escape and returns focus', async () => {
    render(<StudentNotifications userId="one" lang="ru" content={[work]} schedule={[]} onOpen={vi.fn()} />);
    const trigger = screen.getByRole('button', { name: 'Уведомления: непрочитанных 1' });
    fireEvent.click(trigger);
    const panel = await screen.findByRole('dialog', { name: 'Уведомления' });
    expect(screen.getByText('Hello')).toBeInTheDocument();
    expect(screen.getByText('Непрочитанных: 1')).toBeInTheDocument();
    fireEvent.keyDown(panel, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(trigger).toHaveAccessibleName('Уведомления: непрочитанных 1');
  });
  it('opens the related work, marks it read and preserves the state after remounting', async () => {
    const onOpen = vi.fn();
    const props = { userId: 'one', lang: 'ru' as const, content: [work], schedule: [], onOpen };
    const view = render(<StudentNotifications {...props} />);
    fireEvent.click(screen.getByRole('button', { name: /Уведомления:/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Открыть' }));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ contentId: 'work', target: 'content' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    view.unmount();
    render(<StudentNotifications {...props} />);
    expect(screen.getByRole('button', { name: 'Уведомления' })).toBeInTheDocument();
  });
  it('marks all current events read while newly assigned homework stays unread', async () => {
    const props = { userId: 'one', lang: 'en' as const, content: [work], schedule: [], onOpen: vi.fn() };
    const view = render(<StudentNotifications {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Notifications: unread 1' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Read all' }));
    expect(screen.getByText('All notifications read')).toBeInTheDocument();
    view.rerender(<StudentNotifications {...props} content={[work, { ...work, id: 'new' }]} />);
    expect(screen.getByText('Unread: 1')).toBeInTheDocument();
  });
  it('shows an honest empty state for disabled previews and no events', async () => {
    render(<StudentNotifications userId="preview" lang="ua" content={[work]} schedule={[]} enabled={false} onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Сповіщення' }));
    expect(await screen.findByText('Поки все спокійно')).toBeInTheDocument();
    expect(screen.queryByText('Hello')).not.toBeInTheDocument();
  });
});
