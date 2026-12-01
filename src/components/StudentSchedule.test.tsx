import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import StudentSchedule from './StudentSchedule';
import { partitionStudentSchedule, scheduleDate, scheduleState, scheduleWeekday } from '@/lib/studentSchedule';
import type { ScheduleSlot } from '@/lib/schedule';

const now = new Date('2026-11-05T12:00:00').getTime();
const slot = (patch: Partial<ScheduleSlot> = {}): ScheduleSlot => ({ id: 'lesson', day: 'Monday', date: '2026-11-06', time: '15:30:00', topic: 'My family', isConducted: false, durationMinutes: 45, ...patch });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('student schedule dates and history', () => {
  it('uses the calendar date for the weekday and rejects impossible dates', () => {
    expect(scheduleWeekday(slot(), 'ru')).toBe('пятница');
    expect(scheduleWeekday(slot(), 'ua').replace(/[ʼ’']/g, '')).toBe('пятниця');
    expect(scheduleDate('2026-02-30')).toBeNull();
    expect(scheduleDate('bad')).toBeNull();
    expect(scheduleDate('2028-02-29')?.getDate()).toBe(29);
  });
  it('localizes legacy weekdays without inventing a date', () => {
    expect(scheduleWeekday(slot({ date: null }), 'ru')).toBe('понедельник');
    expect(scheduleDate(null)).toBeNull();
  });
  it('sorts upcoming dates forward and past dates backward without mutating source data', () => {
    const rows = [slot({ id: 'late', date: '2026-11-08' }), slot({ id: 'old', date: '2026-11-01' }), slot({ id: 'undated', date: null }), slot({ id: 'soon' }), slot({ id: 'recent', date: '2026-11-04' })];
    const result = partitionStudentSchedule(rows, now);
    expect(result.upcoming.map(row => row.id)).toEqual(['soon', 'late', 'undated']);
    expect(result.history.map(row => row.id)).toEqual(['recent', 'old']);
    expect(rows[0].id).toBe('late');
    expect(scheduleState(rows[1], now)).toBe('pending');
  });
  it('keeps terminal states in history and handles a current lesson through its duration', () => {
    const rows = ['completed', 'cancelled', 'rescheduled', 'student_absent', 'teacher_absent'].map(status => slot({ id: status, status }));
    expect(partitionStudentSchedule(rows, now).history).toHaveLength(5);
    expect(scheduleState(slot({ isConducted: true }), now)).toBe('completed');
    expect(scheduleState(slot({ date: '2026-11-05', time: '11:45', durationMinutes: 30 }), now)).toBe('live');
    expect(scheduleState(slot({ date: '2026-11-05', time: '11:30', durationMinutes: 30 }), now)).toBe('pending');
  });
});

describe('student schedule view', () => {
  it('shows the real day, month, year, localized weekday and full time', () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    render(<StudentSchedule schedule={[slot()]} lang="ru" />);
    expect(screen.getByLabelText('6 ноября 2026 г.')).toBeInTheDocument();
    expect(screen.getByText('6')).toBeInTheDocument();
    expect(screen.getByText('пятница')).toBeInTheDocument();
    expect(screen.getByText('15:30')).toHaveAttribute('datetime', '2026-11-06T15:30:00');
    expect(screen.getByText('Индивидуальный урок · 45 мин')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });
  it('switches between future and past lessons and preserves outcome labels', () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    render(<StudentSchedule schedule={[slot(), slot({ id: 'done', topic: 'Animals', isConducted: true, date: '2026-11-04' }), slot({ id: 'pending', topic: 'Colors', date: '2026-11-03' })]} lang="ru" />);
    expect(screen.queryByText('Animals')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Пройденные уроки/ }));
    expect(screen.getByText('Animals')).toBeInTheDocument();
    expect(screen.getByText('Пройден')).toBeInTheDocument();
    expect(screen.getByText('Ожидает отметки')).toBeInTheDocument();
    expect(screen.queryByText('My family')).not.toBeInTheDocument();
  });
  it('shows undated entries honestly and only offers safe links for upcoming lessons', () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    render(<StudentSchedule schedule={[slot({ id: 'legacy', date: null, onlineUrl: 'javascript:alert(1)' }), slot({ id: 'safe', topic: 'Speaking', onlineUrl: 'https://example.com/lesson' }), slot({ id: 'done', isConducted: true, onlineUrl: 'https://example.com/past' })]} lang="en" />);
    expect(screen.getByLabelText('Date to be confirmed')).toBeInTheDocument();
    expect(screen.getByText('Monday')).toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link')).toHaveAttribute('href', 'https://example.com/lesson');
    fireEvent.click(screen.getByRole('button', { name: /Past lessons/ }));
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
  it('shows the assigned teacher in upcoming and past lessons', () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    render(<StudentSchedule schedule={[slot({ teacherName: 'Anna Smith' }), slot({ id: 'past', isConducted: true, teacherName: 'Kate Jones' })]} lang="ru" />);
    expect(screen.getByText('Anna Smith')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Моё расписание' })).not.toBeInTheDocument();
    expect(screen.queryByText('Все твои занятия — в одном месте')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Пройденные уроки/ }));
    expect(screen.getByText('Kate Jones')).toBeInTheDocument();
  });
  it('updates both parts of the teacher name when the dashboard language changes', () => {
    const schedule = [slot({ isConducted: true, teacherName: 'Анастасия Ветощук' })];
    const { rerender } = render(<StudentSchedule schedule={schedule} lang="ru" />);
    fireEvent.click(screen.getByRole('button', { name: /Пройденные уроки/ }));
    expect(screen.getByText('Анастасия Ветощук')).toBeInTheDocument();
    rerender(<StudentSchedule schedule={schedule} lang="ua" />);
    expect(screen.getByText('Анастасія Ветощук')).toBeInTheDocument();
    expect(screen.queryByText('Анастасия Ветощук')).not.toBeInTheDocument();
    rerender(<StudentSchedule schedule={schedule} lang="en" />);
    expect(screen.getByText('Anastasiia Vetoshchuk')).toBeInTheDocument();
  });
  it('offers helpful empty states in both tabs', () => {
    render(<StudentSchedule schedule={[]} lang="ua" />);
    expect(screen.getByText('Нові уроки попереду')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Пройдені уроки/ }));
    expect(within(screen.getByRole('region')).getByText('Тут буде історія занять')).toBeInTheDocument();
  });
});
