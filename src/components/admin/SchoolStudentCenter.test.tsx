import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/lib/auth';
import { loadStudentContent, type ContentItem } from '@/lib/content';
import { loadStudentSchedule } from '@/lib/schedule';
import { listTeacherDirectory } from '@/lib/teachers';
import SchoolStudentCenter from './SchoolStudentCenter';

vi.mock('@/lib/content', () => ({ loadStudentContent: vi.fn() }));
vi.mock('@/lib/schedule', () => ({
  loadStudentSchedule: vi.fn(),
  isActiveScheduleSlot: (slot: { isConducted: boolean; status?: string }) => !slot.isConducted && slot.status !== 'completed',
  scheduleSlotTimeValue: (slot: { date?: string; time?: string }) => new Date(`${slot.date || '2999-12-31'}T${slot.time || '00:00'}`).getTime(),
}));
vi.mock('@/lib/teachers', () => ({ listTeacherDirectory: vi.fn() }));
vi.mock('@/lib/stars', () => ({ findAvatar: () => null }));

const anna: User = { id: 'anna', name: 'Anna', email: 'anna@example.com', role: 'student', hasAccess: true, accessStatus: 'active',
  paymentStatus: 'paid', emailConfirmed: true, createdAt: '2026-11-01', joinedAt: '2026-11-01' };
const boris: User = { ...anna, id: 'boris', name: 'Boris', email: 'boris@example.com', hasAccess: false, accessStatus: 'pending', paymentStatus: 'unpaid' };
const users = [boris, anna];
const homework = (rating: number): ContentItem[] => [{ id: 'hw', moduleId: 'module', type: 'homework', title: 'Homework', emoji: '', unlocked: true, starRating: rating }];

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}
function mount(people = users) {
  return render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><SchoolStudentCenter users={people} lang="en" /></MemoryRouter>);
}

beforeEach(() => {
  vi.mocked(listTeacherDirectory).mockResolvedValue({ teachers: [], groups: [] });
  vi.mocked(loadStudentContent).mockResolvedValue([]);
  vi.mocked(loadStudentSchedule).mockResolvedValue([]);
});
afterEach(() => { cleanup(); vi.resetAllMocks(); });

describe('SchoolStudentCenter', () => {
  it('opens an alphabetically sorted student, localizes status and links to their analytics', async () => {
    mount();
    await screen.findByText('No lessons scheduled yet');
    expect(screen.getByRole('heading', { name: 'Anna' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open analytics' })).toHaveAttribute('href', '/analytics/anna');
    expect(screen.getByText('Paid')).toBeInTheDocument();
    expect(screen.queryByText('School Student Center')).not.toBeInTheDocument();
    expect(screen.queryByText('Fast access to all school student information.')).not.toBeInTheDocument();
  });

  it('searches by email without case or surrounding spaces and clears the profile for no matches', async () => {
    mount();
    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: '  BORIS@  ' } });
    await screen.findByText('Unpaid');
    expect(screen.getByRole('heading', { name: 'Boris' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Anna anna@example.com' })).not.toBeInTheDocument();
    fireEvent.change(input, { target: { value: 'not-a-student' } });
    expect(screen.getByRole('heading', { name: 'No students found' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open analytics' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    await screen.findByRole('heading', { name: 'Anna' });
  });

  it('filters students by access and keeps the selected profile within the visible results', async () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Pending' }));
    await screen.findByText('Unpaid');
    expect(screen.getByRole('button', { name: 'Pending' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { name: 'Boris' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Active' }));
    await screen.findByRole('heading', { name: 'Anna' });
    expect(screen.queryByRole('button', { name: 'Boris boris@example.com' })).not.toBeInTheDocument();
  });

  it('ignores a previous student response after switching profiles', async () => {
    const oldRequest = deferred<ContentItem[]>();
    const newRequest = deferred<ContentItem[]>();
    vi.mocked(loadStudentContent).mockImplementation(id => id === 'anna' ? oldRequest.promise : newRequest.promise);
    mount();
    await waitFor(() => expect(loadStudentContent).toHaveBeenCalledWith('anna'));
    fireEvent.click(screen.getByRole('button', { name: 'Boris boris@example.com' }));
    expect(screen.getByRole('status')).toHaveTextContent('Loading student data');
    await act(async () => { newRequest.resolve(homework(2)); });
    await screen.findByText('2.0');
    await act(async () => { oldRequest.resolve(homework(5)); });
    expect(screen.getByRole('heading', { name: 'Boris' })).toBeInTheDocument();
    expect(screen.getByText('2.0')).toBeInTheDocument();
    expect(screen.queryByText('5.0')).not.toBeInTheDocument();
  });

  it('shows a loading failure and retries without showing fabricated zero metrics', async () => {
    vi.mocked(loadStudentContent).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(homework(4));
    mount();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load student data.');
    expect(screen.queryByText('Completed lessons')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText('4.0');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('does not request a profile when the directory is empty', async () => {
    await act(async () => { mount([]); });
    expect(screen.getByRole('heading', { name: 'No students found' })).toBeInTheDocument();
    expect(loadStudentContent).not.toHaveBeenCalled();
    expect(loadStudentSchedule).not.toHaveBeenCalled();
  });

  it('does not present an unfinished past lesson as the next lesson', async () => {
    vi.mocked(loadStudentSchedule).mockResolvedValue([
      { id: 'old', date: '2000-12-02', day: 'Saturday', time: '10:00', topic: 'Past lesson', isConducted: false },
      { id: 'next', date: '2100-01-01', day: 'Friday', time: '12:00', topic: 'Future lesson', isConducted: false },
    ]);
    mount();
    const nextLabel = await screen.findByText('Next lesson');
    expect(nextLabel.parentElement).toHaveTextContent('1 Jan · 12:00');
    expect(nextLabel.parentElement).not.toHaveTextContent('2 Dec');
  });
});
