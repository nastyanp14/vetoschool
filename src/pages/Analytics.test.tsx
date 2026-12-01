import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getCurrentUser, loadAllUsers, type User } from '@/lib/auth';
import { loadStudentContent, type ContentItem } from '@/lib/content';
import { loadStudentSchedule } from '@/lib/schedule';
import Analytics from './Analytics';

vi.mock('@/lib/auth', () => ({ getCurrentUser: vi.fn(), loadAllUsers: vi.fn() }));
vi.mock('@/lib/content', () => ({ loadStudentContent: vi.fn(), isGradedContentType: (type: string) => type !== 'lesson' }));
vi.mock('@/lib/schedule', () => ({
  loadStudentSchedule: vi.fn(),
  isActiveScheduleSlot: (slot: { isConducted: boolean; status?: string }) => !slot.isConducted && !['completed', 'cancelled'].includes(slot.status || ''),
  scheduleSlotTimeValue: (slot: { date?: string; time: string }) => new Date(`${slot.date || '2999-12-31'}T${slot.time}`).getTime(),
}));
vi.mock('@/lib/stars', () => ({ findAvatar: () => null }));
const student: User = { id: 'anna', name: 'Anna', email: 'anna@example.com', role: 'student', hasAccess: true, accessStatus: 'active', paymentStatus: 'paid', emailConfirmed: true, createdAt: '2026-05-03', joinedAt: '2026-05-03' };
const item = (id: string, type: ContentItem['type'], extra: Partial<ContentItem> = {}): ContentItem => ({ id, title: id, moduleId: 'm', type, emoji: '', unlocked: true, ...extra });
const items = [item('Open lesson', 'lesson'), item('Locked lesson', 'lesson', { unlocked: false }), item('Homework A', 'homework', { starRating: 4 }), item('Grammar A', 'grammar', { starRating: 5 })];
function AdminDestination() {
  const location = useLocation();
  return <p>{location.state?.section === 'studentCenter' ? 'Student center page' : 'Students page'}</p>;
}
function mount() {
  return render(<MemoryRouter initialEntries={['/analytics/anna']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Routes><Route path="/analytics/:userId" element={<Analytics lang="en" setLang={() => {}} />} /><Route path="/admin" element={<AdminDestination />} /><Route path="/login" element={<p>Login page</p>} /></Routes></MemoryRouter>);
}
beforeEach(() => {
  vi.mocked(getCurrentUser).mockReturnValue({ ...student, id: 'admin', role: 'admin' });
  vi.mocked(loadAllUsers).mockResolvedValue([student]);
  vi.mocked(loadStudentContent).mockResolvedValue(items);
  vi.mocked(loadStudentSchedule).mockResolvedValue([]);
});
afterEach(() => { cleanup(); vi.resetAllMocks(); });

describe('Analytics redesign', () => {
  it('derives progress and grades from loaded content and retains material access states', async () => {
    mount();
    await screen.findByRole('heading', { name: 'Anna' });
    expect(screen.getByRole('progressbar', { name: 'Material access' })).toHaveAttribute('aria-valuenow', '75');
    expect(screen.getByRole('progressbar', { name: 'Lessons' })).toHaveAttribute('aria-valuenow', '50');
    expect(screen.getByText('4.5/5')).toBeInTheDocument();
    const materials = within(screen.getByRole('region', { name: 'Learning materials' }));
    expect(materials.getByText('Open lesson').closest('li')).toHaveTextContent('Open');
    expect(materials.getByText('Locked lesson').closest('li')).toHaveTextContent('Locked');
    const back = screen.getByRole('link', { name: 'Back to student center' });
    expect(back).toHaveAttribute('href', '/admin');
    fireEvent.click(back);
    expect(await screen.findByText('Student center page')).toBeInTheDocument();
  });

  it('switches results and material categories independently', async () => {
    mount();
    await screen.findByRole('heading', { name: 'Anna' });
    const results = within(screen.getByRole('region', { name: 'Grades and results' }));
    fireEvent.click(results.getByRole('button', { name: 'Grammar 1' }));
    expect(results.getByRole('button', { name: 'Grammar 1' })).toHaveAttribute('aria-pressed', 'true');
    expect(results.getByRole('img')).toHaveAttribute('aria-label', 'Grades and results: Grammar A: 5/5');
    expect(results.queryByRole('heading', { name: 'Homework A' })).not.toBeInTheDocument();
    const materials = within(screen.getByRole('region', { name: 'Learning materials' }));
    expect(materials.getByRole('button', { name: 'Lessons 2' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(materials.getByRole('button', { name: 'Homework 1' }));
    expect(materials.getByRole('heading', { name: 'Homework A' })).toBeInTheDocument();
    expect(materials.queryByRole('heading', { name: 'Locked lesson' })).not.toBeInTheDocument();
  });

  it('renders real calendar dates and separates scheduled lessons from the archive', async () => {
    vi.mocked(loadStudentSchedule).mockResolvedValue([
      { id: 'a', day: 'Monday', date: '2026-07-27', time: '15:00', topic: 'Next lesson', isConducted: false },
      { id: 'b', day: 'Tuesday', date: '2026-07-28', time: '14:00', topic: 'Completed lesson', isConducted: true },
      { id: 'c', day: 'Wednesday', date: '2026-07-29', time: '13:00', topic: 'Cancelled lesson', isConducted: false, status: 'cancelled' },
    ]);
    mount();
    await screen.findByRole('heading', { name: 'Anna' });
    const schedule = within(screen.getByRole('region', { name: 'Lesson schedule' }));
    expect(schedule.getByText('27')).toBeInTheDocument();
    expect(schedule.getByText('15:00')).toHaveAttribute('datetime', '2026-07-27T15:00');
    expect(schedule.queryByRole('heading', { name: 'Completed lesson' })).not.toBeInTheDocument();
    fireEvent.click(schedule.getByRole('button', { name: 'Lesson history 2' }));
    expect(schedule.getByRole('heading', { name: 'Completed lesson' })).toBeInTheDocument();
    expect(schedule.getByText('Completed')).toBeInTheDocument();
    expect(schedule.getByText('Cancelled')).toBeInTheDocument();
    expect(schedule.queryByRole('heading', { name: 'Next lesson' })).not.toBeInTheDocument();
  });

  it('retries failures without showing invented zero metrics', async () => {
    vi.mocked(loadStudentContent).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(items);
    mount();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load analytics.');
    expect(screen.queryByText('0/0')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByRole('heading', { name: 'Anna' });
    expect(screen.getByText('4.5/5')).toBeInTheDocument();
  });

  it('redirects non-admin visitors before requesting student data', async () => {
    vi.mocked(getCurrentUser).mockReturnValue(student);
    mount();
    expect(await screen.findByText('Login page')).toBeInTheDocument();
    expect(loadAllUsers).not.toHaveBeenCalled();
    expect(loadStudentContent).not.toHaveBeenCalled();
  });
});
