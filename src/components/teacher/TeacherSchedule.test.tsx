import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TeacherSchedule from './TeacherSchedule';
import type { TeacherLesson, TeacherWorkspace } from '@/lib/teachers';

const now = new Date('2026-11-10T15:50:00').getTime();
const lesson = (patch: Partial<TeacherLesson> = {}): TeacherLesson => ({ id: 'next', studentId: 'student', groupId: null, teacherId: 'teacher', sourceLessonId: null, day: 'Tuesday', date: '2026-11-10', time: '16:00', title: 'English', topic: 'My family', type: 'individual', status: 'scheduled', comment: null, isConducted: false, room: null, onlineUrl: null, durationMinutes: 45, lessonNumber: null, startedAt: null, completedAt: null, homeworkBrief: null, carryOverToNextLesson: null, structure: [], result: null, ...patch });
const workspace = (lessons: TeacherLesson[]): Pick<TeacherWorkspace, 'lessons' | 'groups' | 'students'> => ({ lessons, groups: [], students: [] });
const actions = () => ({ onOpenLesson: vi.fn(), onStartLesson: vi.fn() });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('teacher schedule', () => {
  it('shows all assigned current lessons, including unresolved past and undated lessons', () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    render(<TeacherSchedule lang="ru" workspace={workspace([lesson(), lesson({ id: 'old', date: '2026-11-01', topic: 'Needs a result' }), lesson({ id: 'later', date: '2026-12-01', topic: 'Winter' }), lesson({ id: 'undated', date: null, topic: 'Undated' })])} {...actions()} />);
    expect(screen.getByText('Winter')).toBeInTheDocument();
    expect(screen.getByText('Needs a result')).toBeInTheDocument();
    expect(screen.getByText('Нужно завершить')).toBeInTheDocument();
    expect(screen.getByLabelText('Дата уточняется')).toBeInTheDocument();
    expect(screen.getByText('Ближайший урок').closest('article')).toHaveTextContent('My family');
  });
  it('routes open and start actions to the correct lesson', () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const row = lesson();
    const handlers = actions();
    render(<TeacherSchedule lang="ru" workspace={workspace([row])} {...handlers} />);
    fireEvent.click(screen.getByRole('button', { name: 'Открыть урок' }));
    fireEvent.click(screen.getByRole('button', { name: 'Начать урок' }));
    expect(screen.queryByRole('button', { name: 'Запросить изменение' })).not.toBeInTheDocument();
    Object.values(handlers).forEach(handler => expect(handler).toHaveBeenCalledWith(row));
  });
  it('keeps completed and cancelled lessons in history without start or change actions', () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    render(<TeacherSchedule lang="ru" workspace={workspace([lesson({ id: 'done', topic: 'Finished', status: 'completed' }), lesson({ id: 'cancelled', topic: 'Cancelled lesson', status: 'cancelled' })])} {...actions()} />);
    expect(screen.queryByText('Finished')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /История занятий/ }));
    expect(screen.getByText('Проведён')).toBeInTheDocument();
    expect(screen.getByText('Отменён')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Начать урок' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Запросить изменение' })).not.toBeInTheDocument();
    const cancelled = screen.getByRole('heading', { name: 'Cancelled lesson' }).closest('article')!;
    expect(within(cancelled).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Открыть урок' })).toHaveLength(1);
  });
  it('lets the teacher select a date and clear an empty date filter', () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    render(<TeacherSchedule lang="en" workspace={workspace([lesson({ date: '2026-12-01' })])} {...actions()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Choose a date' }));
    fireEvent.click(screen.getAllByRole('gridcell').find(cell => cell.textContent === '10')!);
    expect(screen.getByText('No lessons match these filters')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByRole('heading', { name: 'My family' })).toBeInTheDocument();
  });
  it('offers continuation for a running lesson and preserves state across language changes', () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const props = { workspace: workspace([lesson({ status: 'in_progress', startedAt: new Date(now).toISOString() })]), ...actions() };
    const { rerender } = render(<TeacherSchedule lang="ru" {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить урок' }));
    expect(props.onOpenLesson).toHaveBeenCalledWith(props.workspace.lessons[0]);
    expect(screen.queryByRole('button', { name: 'Начать урок' })).not.toBeInTheDocument();
    rerender(<TeacherSchedule lang="ua" {...props} />);
    expect(screen.getByText('Урок триває')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Продовжити урок' })).toBeInTheDocument();
  });
  it('opens the styled group menu and filters the schedule without changing the trigger label', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
    try {
      const data = workspace([lesson(), lesson({ id: 'group-lesson', groupId: 'group', type: 'group', topic: 'Group topic' })]);
      data.groups = [{ id: 'group', name: '1-A', studentIds: ['student'], teacherId: 'teacher', description: null, createdAt: '', updatedAt: '' }];
      render(<TeacherSchedule lang="ru" workspace={data} {...actions()} />);
      fireEvent.keyDown(screen.getByRole('combobox', { name: 'Группа или ученик' }), { key: 'ArrowDown' });
      const option = await screen.findByRole('option', { name: /1-A/ });
      expect(option).toHaveTextContent('Ученики: 1');
      fireEvent.click(option);
      expect(screen.getByRole('combobox')).toHaveTextContent('1-A');
      expect(screen.getByRole('heading', { name: 'Group topic' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'My family' })).not.toBeInTheDocument();
    } finally {
      if (original) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', original);
      else delete HTMLElement.prototype.scrollIntoView;
    }
  });

  it('opens the calendar with localized month navigation', async () => {
    render(<TeacherSchedule lang="ru" workspace={workspace([])} {...actions()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Выбрать дату' }));
    expect(await screen.findByRole('button', { name: 'Предыдущий месяц' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Следующий месяц' })).toBeInTheDocument();
  });

});
