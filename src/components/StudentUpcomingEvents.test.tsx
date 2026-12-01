import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScheduleSlot } from '@/lib/schedule';
import type { Conference } from './meet-management/model';
import StudentUpcomingEvents from './StudentUpcomingEvents';
import { selectUpcomingLesson } from '@/lib/studentUpcomingLesson';

const data = vi.hoisted(() => ({ rows: [] as Conference[], loading: false, error: '', syncError: '', refresh: vi.fn() }));
vi.mock('@/hooks/useConferences', () => ({ useConferences: () => data }));
const now = new Date('2026-11-04T12:00:00').getTime();
const slot = (patch: Partial<ScheduleSlot> = {}): ScheduleSlot => ({ id: 'slot', day: 'Thursday', date: '2026-11-05', time: '15:30', topic: 'English adventure', isConducted: false, ...patch });
const conference = (patch: Partial<Conference> = {}): Conference => ({ id: 'meet', title: 'Speaking club', date: '2026-11-05', time: '16:00', duration: 45, status: 'scheduled', roomId: 'room-123', type: 'individual', teacherId: 'teacher', studentIds: ['student'], description: '', code: '', ...patch });
const props = { lang: 'ru' as const, schedule: [], onJoinRoom: vi.fn(), onOpenSchedule: vi.fn() };

describe('StudentUpcomingEvents', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(now); data.rows = []; data.loading = false; data.error = ''; data.syncError = ''; vi.clearAllMocks(); });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it('selects the earliest valid lesson across conferences and schedule, excluding finished, undated and cancelled lessons', () => {
    const result = selectUpcomingLesson([
      slot({ id: 'past', date: '2026-11-03' }), slot({ id: 'done', isConducted: true }), slot({ id: 'cancel', status: 'cancelled' }),
      slot({ id: 'undated', date: null }), slot({ id: 'later', date: '2026-11-08' }), slot(),
    ], [conference({ date: '2026-11-06' }), conference({ id: 'ended', status: 'completed' })], now);
    expect(result?.id).toBe('slot');
  });

  it('prioritizes a live conference and suppresses linked schedule duplicates even for cancelled conferences', () => {
    expect(selectUpcomingLesson([slot()], [conference({ status: 'active', date: '2026-11-04', time: '11:50' })], now)?.id).toBe('meet');
    expect(selectUpcomingLesson([slot()], [conference({ scheduleId: 'slot', status: 'cancelled' })], now)).toBeUndefined();
  });

  it('shows the lesson date and time, and enables joining only after the teacher starts the conference', () => {
    data.rows = [conference()];
    const { rerender } = render(<StudentUpcomingEvents {...props} />);
    expect(screen.getByRole('heading', { name: 'Ближайшие события' })).toBeInTheDocument();
    expect(screen.getByText('Speaking club')).toBeInTheDocument();
    expect(screen.getByText('5 ноября')).toBeInTheDocument();
    expect(screen.getByText('16:00')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Подключиться' })).toBeDisabled();
    data.rows = [conference({ status: 'active' })];
    rerender(<StudentUpcomingEvents {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Подключиться' }));
    expect(props.onJoinRoom).toHaveBeenCalledWith('room-123');
    expect(screen.getByText('Урок идёт')).toBeInTheDocument();
  });

  it('opens a real HTTPS schedule link and rejects other schemes', () => {
    const { rerender } = render(<StudentUpcomingEvents {...props} schedule={[slot({ onlineUrl: 'https://meet.example/english' })]} />);
    expect(screen.getByRole('link', { name: 'Подключиться' })).toHaveAttribute('href', 'https://meet.example/english');
    rerender(<StudentUpcomingEvents {...props} schedule={[slot({ onlineUrl: 'javascript:alert(1)' })]} />);
    expect(screen.queryByRole('link', { name: 'Подключиться' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Подключиться' })).toBeDisabled();
  });

  it('advances to the next lesson when the previous time slot ends', () => {
    render(<StudentUpcomingEvents {...props} schedule={[slot({ id: 'current', date: '2026-11-04', time: '11:30', durationMinutes: 45, topic: 'Current lesson' }), slot()]} />);
    expect(screen.getByText('Current lesson')).toBeInTheDocument();
    // A focus event also refreshes the card after the browser was in the background.
    vi.setSystemTime(new Date('2026-11-04T12:16:00'));
    fireEvent(window, new Event('focus'));
    expect(screen.getByText('English adventure')).toBeInTheDocument();
    expect(screen.queryByText('Current lesson')).not.toBeInTheDocument();
  });

  it.each([['ru', 'Новые уроки впереди', 'Открыть расписание'], ['ua', 'Нові уроки попереду', 'Відкрити розклад'], ['en', 'More lessons ahead', 'View schedule']] as const)('shows an honest empty state in %s', (lang, empty, action) => {
    render(<StudentUpcomingEvents {...props} lang={lang} />);
    expect(screen.getByText(empty)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: action }));
    expect(props.onOpenSchedule).toHaveBeenCalledOnce();
  });

  it('distinguishes loading and failed requests from an empty schedule, with a working retry', () => {
    data.loading = true;
    const { rerender } = render(<StudentUpcomingEvents {...props} />);
    expect(screen.getByText('Ищем ближайший урок…')).toBeInTheDocument();
    data.loading = false; data.error = 'Connection failed';
    rerender(<StudentUpcomingEvents {...props} />);
    expect(screen.queryByText('Новые уроки впереди')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Обновить' }));
    expect(data.refresh).toHaveBeenCalledOnce();
  });
});
