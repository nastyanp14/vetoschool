import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeacherWorkspace } from '@/lib/teachers';

const mocks = vi.hoisted(() => ({
  load: vi.fn(), inbox: vi.fn(), attendance: vi.fn(), conferences: { rows: [] },
  user: { id: 'user-1', name: 'Анна', email: 'teacher@example.com', createdAt: '', role: 'teacher' },
}));
vi.mock('@/lib/auth', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/auth')>(),
  getCurrentUser: () => mocks.user,
}));
vi.mock('@/lib/teachers', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/teachers')>(),
  loadTeacherWorkspace: mocks.load, loadTeacherNotificationInbox: mocks.inbox,
}));
vi.mock('@/lib/conferences', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/conferences')>(),
  listTeacherConferenceAttendance: mocks.attendance,
}));
vi.mock('@/hooks/useConferences', () => ({ useConferences: () => mocks.conferences }));
vi.mock('@/components/LiveLessonMonitor', () => ({ default: () => null }));
vi.mock('@/components/InteractiveLessonRoom', () => ({ default: () => null }));
import TeacherDashboard from './TeacherDashboard';

function deferredWorkspace() {
  let resolve!: (workspace: TeacherWorkspace) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<TeacherWorkspace>((res, rej) => { resolve = res; reject = rej; });
  mocks.load.mockReturnValue(promise);
  return { resolve, reject };
}
function show() {
  return render(<MemoryRouter><TeacherDashboard lang="ru" /></MemoryRouter>);
}
const workspace = (): TeacherWorkspace => ({
  teacher: {
    id: 'teacher-1', teacherUserId: 'user-1', firstName: 'Мария', lastName: '', email: mocks.user.email,
    phone: null, avatarUrl: null, teachingLanguages: [], levels: [], description: null, adminNote: null,
    status: 'active', lastLoginAt: null, inviteEmailSentAt: null, createdAt: '', updatedAt: '',
  },
  students: [], groups: [], lessons: [], homeworks: [], grades: [], dictionary: [], notes: [], attendance: [],
  stats: { todayLessons: 0, studentsCount: 0, groupsCount: 0, homeworkToReview: 0, notifications: 0,
    missedLessons: 0, nextLesson: null, lessonsThisWeek: 0, completedLessons: 0, upcomingLessons: 0 },
});
beforeEach(() => {
  vi.clearAllMocks();
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  mocks.inbox.mockResolvedValue({ states: {}, messages: [] });
  mocks.attendance.mockResolvedValue([]);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('teacher cabinet initial render', () => {
  it('shows an equipped student avatar in both the student list and selected profile', async () => {
    const request = deferredWorkspace();
    const { container } = show();
    const data = workspace();
    data.students = [{
      id: 'student-1', name: 'Nastya', email: 'student@example.com', role: 'student',
      avatarId: 'l-princess', hasAccess: true, paymentStatus: 'paid', accessStatus: 'active',
      emailConfirmed: true, createdAt: '', joinedAt: '', groupNames: [], lessonsCount: 0,
      averageGrade: 0, attendance: 0, progress: 0, statusLabel: 'active', homeworkCompletion: 0,
      age: null, level: null, tariff: null, course: null,
      lastLesson: null, nextLesson: null, lastActivity: '',
    }];
    await act(async () => request.resolve(data));
    fireEvent.click(screen.getByRole('button', { name: 'Ученики' }));
    await waitFor(() => {
      const portraits = container.querySelectorAll('.teacher-students__picker .user-portrait img, .teacher-students__identity .user-portrait img');
      expect(portraits).toHaveLength(2);
      portraits.forEach(image => expect(image).toHaveAttribute('src', '/shop/avatars-round/avatar-22.png'));
    });
  });

  it('shows the real interface before the workspace request finishes, then applies the teacher profile', async () => {
    const request = deferredWorkspace();
    const { container } = show();
    expect(screen.getByRole('heading', { name: 'Панель учителя' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Панель учителя' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Мои классы' })).toBeInTheDocument();
    expect(container.querySelector('.app-loading-screen, .animate-pulse')).toBeNull();
    expect(mocks.inbox).not.toHaveBeenCalled();
    expect(mocks.attendance).not.toHaveBeenCalled();
    await act(async () => request.resolve(workspace()));
    expect(screen.getAllByText('Мария').length).toBeGreaterThan(0);
    expect(mocks.inbox).toHaveBeenCalledWith('teacher-1');
  });

  it('does not mount a profile editor with the initial display data', async () => {
    const request = deferredWorkspace();
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Профиль', exact: true }));
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    await act(async () => request.resolve(workspace()));
    expect(await screen.findByDisplayValue('Мария')).toBeInTheDocument();
  });

  it('shows a missing profile only after the request confirms it', async () => {
    const request = deferredWorkspace();
    show();
    expect(screen.queryByText('Профиль учителя ещё не привязан')).not.toBeInTheDocument();
    await act(async () => request.resolve({ ...workspace(), teacher: null }));
    expect(screen.getByText('Профиль учителя ещё не привязан')).toBeInTheDocument();
  });

  it('keeps a request failure visible', async () => {
    const request = deferredWorkspace();
    show();
    await act(async () => request.reject(new Error('Connection failed')));
    expect(screen.getByText('Кабинет учителя не загрузился.')).toBeInTheDocument();
    expect(screen.getByText('Connection failed')).toBeInTheDocument();
  });
});
