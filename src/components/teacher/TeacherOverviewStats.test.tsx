import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TeacherOverviewStats, { overviewAchievements } from './TeacherOverviewStats';
import { teacherOverview } from '@/lib/teacherOverview';
import type { TeacherHomework, TeacherLesson, TeacherStudent, TeacherWorkspace } from '@/lib/teachers';

const now = new Date('2026-11-11T14:59:58').getTime();
const lesson = (patch: Partial<TeacherLesson> = {}): TeacherLesson => ({
  id: 'next', studentId: 'student', groupId: null, teacherId: null, sourceLessonId: null, day: 'Wednesday',
  date: '2026-11-11', time: '15:00', title: 'English', topic: 'Family', type: 'individual', status: 'scheduled',
  comment: null, isConducted: false, room: null, onlineUrl: null, durationMinutes: 45, lessonNumber: null,
  startedAt: null, completedAt: null, homeworkBrief: null, carryOverToNextLesson: null, structure: [], result: null, ...patch,
});
const workspace = (lessons: TeacherLesson[] = []): TeacherWorkspace => ({
  teacher: null, lessons, students: [], groups: [], homeworks: [], grades: [], dictionary: [], notes: [], attendance: [],
  stats: { todayLessons: 999, studentsCount: 0, groupsCount: 0, homeworkToReview: 999, notifications: 0,
    missedLessons: 0, nextLesson: null, lessonsThisWeek: 0, completedLessons: 0, upcomingLessons: 0 },
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('teacher overview', () => {
  it('shows active classes with recorded progress and opens the selected group', () => {
    const data = workspace();
    data.groups = [
      { id: 'one', name: 'Mini', studentIds: ['a', 'b', 'c'], progress: 92, status: 'Active', ageRange: '5–6' },
      { id: 'two', name: 'Kids', studentIds: ['d'], progress: 45 },
      { id: 'archived', name: 'Archived', studentIds: ['e'], status: 'inactive' },
    ] as TeacherWorkspace['groups'];
    const onOpenGroup = vi.fn();
    const onNavigate = vi.fn();
    render(<TeacherOverviewStats workspace={data} lang="ru" onNavigate={onNavigate} onOpenGroup={onOpenGroup} />);
    expect(screen.getByRole('heading', { name: 'Мои классы' })).toBeInTheDocument();
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    expect(screen.queryByText('Archived')).not.toBeInTheDocument();
    expect(screen.getByText('3 ученика')).toBeInTheDocument();
    expect(screen.getByText('1 ученик')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Mini: Прогресс' })).toHaveAttribute('aria-valuenow', '92');
    fireEvent.click(screen.getByRole('button', { name: /Mini/ }));
    expect(onOpenGroup).toHaveBeenCalledWith('one');
    fireEvent.click(screen.getByRole('button', { name: 'Управление классами' }));
    expect(onNavigate).toHaveBeenCalledWith('groups');
  });

  it('skips closed, expired and undated lessons and keeps a lesson actually in progress', () => {
    const data = workspace([
      lesson({ id: 'closed', isConducted: true }), lesson({ id: 'cancelled', status: 'cancelled' }),
      lesson({ id: 'moved', status: 'rescheduled' }), lesson({ id: 'absent', status: 'student_absent' }),
      lesson({ id: 'undated', date: null }), lesson({ id: 'bad-time', time: '' }),
      lesson({ id: 'expired', time: '12:00' }), lesson({ id: 'future', date: '2026-11-12' }),
    ]);
    expect(teacherOverview(data, now).nextLesson?.id).toBe('future');
    data.lessons.push(lesson({ id: 'live', time: '12:00', status: 'in_progress' }));
    expect(teacherOverview(data, now).nextLesson?.id).toBe('live');
  });

  it('counts the local calendar day and completed lessons from current records', () => {
    const data = workspace([
      lesson({ id: 'done', status: 'completed' }), lesson(), lesson({ id: 'cancelled', status: 'cancelled' }),
      lesson({ id: 'tomorrow', date: '2026-11-12' }),
    ]);
    expect(teacherOverview(data, now)).toMatchObject({ todayTotal: 2, todayCompleted: 1 });
    expect(teacherOverview(data, new Date('2026-11-12T00:00:01').getTime())).toMatchObject({ todayTotal: 1, todayCompleted: 0 });
  });

  it('counts pending manual reviews and active students without duplicating group members', () => {
    const data = workspace();
    data.homeworks = [
      { reviewStatus: 'submitted' }, { reviewStatus: 'reviewed', submittedAt: '2026-11-10' },
      { reviewStatus: 'revision_requested', submittedAt: '2026-11-10' },
      { reviewStatus: 'submitted', interactiveCompletedAt: '2026-11-10' },
      { reviewStatus: 'not_submitted' }, { reviewStatus: 'not_submitted', submittedAt: '2026-11-10' },
    ] as TeacherHomework[];
    data.students = [{ id: 'a', statusLabel: 'active' }, { id: 'b', statusLabel: 'trial' },
      { id: 'c', statusLabel: 'active' }, { id: 'd', statusLabel: 'inactive' }] as TeacherStudent[];
    data.groups = ['one', 'two'].map(id => ({ id, name: id, studentIds: ['a', 'b'], teacherId: null, description: null, createdAt: '', updatedAt: '' }));
    expect(teacherOverview(data, now)).toMatchObject({ reviewCount: 2, studentCount: 3, groupCount: 2, individualCount: 1 });
  });

  it('opens classes, tasks and student progress from empty states', () => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    const onNavigate = vi.fn();
    render(<TeacherOverviewStats workspace={workspace()} lang="ua" onNavigate={onNavigate} />);
    expect(screen.getByText('Усе ще попереду!')).toBeInTheDocument();
    expect(screen.getByText('Поки немає активних класів')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Керування класами/ }));
    fireEvent.click(screen.getByRole('button', { name: /Роботи на перевірку/ }));
    fireEvent.click(screen.getByRole('button', { name: /На доопрацювання/ }));
    fireEvent.click(screen.getByRole('button', { name: /Сповіщення/ }));
    fireEvent.click(screen.getByRole('button', { name: /Відкрити прогрес/ }));
    expect(onNavigate.mock.calls.map(call => call[0])).toEqual(['groups', 'homework', 'homework', 'notifications', 'students']);
  });

  it('uses recorded results and excludes unreviewed scores and absent lessons', () => {
    const data = workspace([lesson({ status: 'completed', groupId: 'group', studentId: 'a' })]);
    data.students = ['a', 'b', 'c'].map(id => ({ id, name: id, statusLabel: 'active', progress: 10 })) as TeacherStudent[];
    data.groups = [{ id: 'group', studentIds: ['a', 'b', 'c'] }] as TeacherWorkspace['groups'];
    data.homeworks = [{ studentId: 'a', resultPercent: 98, reviewStatus: 'reviewed' }, { studentId: 'b', resultPercent: 100, reviewStatus: 'submitted' }] as TeacherHomework[];
    data.attendance = [{ studentId: 'b', lessonId: 'next', status: 'absent_unexcused' }] as TeacherWorkspace['attendance'];
    expect(overviewAchievements(data).map(item => [item.student.id, item.kind, item.value])).toEqual([
      ['a', 'best', 98], ['c', 'lessons', 1], ['b', 'course', 10],
    ]);
  });
});
