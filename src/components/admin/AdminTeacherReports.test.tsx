import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { User } from '@/lib/auth';
import AdminTeacherReports from './AdminTeacherReports';

const mocks = vi.hoisted(() => ({ directory: vi.fn(), from: vi.fn() }));
vi.mock('@/lib/teachers', () => ({ listTeacherDirectory: mocks.directory }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));

const students = [{ id: 'alice', name: 'Alice' }, { id: 'ben', name: 'Ben' }] as User[];
const results = [
  { id: 'r1', lesson_id: 'l1', teacher_id: 't1', summary: 'Used new vocabulary confidently.', teacher_comment: 'Good progress.', homework_brief: 'Read page 12.', carry_over_to_next_lesson: 'Practise questions.', admin_note: 'Discuss the next level.', schedules: { user_id: 'alice', group_id: null, topic: 'Past simple', scheduled_date: '2026-11-25', day: null, time: '10:00' } },
  { id: 'r2', lesson_id: 'l2', teacher_id: 't2', summary: null, teacher_comment: 'Practised conversation.', homework_brief: null, carry_over_to_next_lesson: null, admin_note: null, schedules: { user_id: 'ben', group_id: 'g1', topic: 'Travel plans', scheduled_date: '2026-11-24', day: null, time: '12:30' } },
];
const notes = [
  { id: 'n1', teacher_id: 't1', student_id: 'alice', text: 'Alice is ready for the next level.', target_type: 'student', target_id: 'alice', created_at: '2026-11-25T10:00:00Z' },
  { id: 'n2', teacher_id: 't2', student_id: null, text: 'Group needs more speaking practice.', target_type: 'group', target_id: 'g1', created_at: '2026-11-24T10:00:00Z' },
];
let tables: Record<string, { data: unknown[]; error: { message: string } | null }>;

beforeEach(() => {
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  mocks.directory.mockResolvedValue({
    teachers: [{ id: 't1', firstName: 'Anna', lastName: 'Smith' }, { id: 't2', firstName: 'Tom', lastName: 'Brown' }],
    groups: [{ id: 'g1', name: 'English A2' }],
  });
  tables = {
    lesson_results: { data: results, error: null },
    teacher_student_notes: { data: notes, error: null },
    lesson_attendance: { data: [{ id: 'a1', lesson_id: 'l1', student_id: 'alice', status: 'present' }], error: null },
    grades: { data: [{ id: 'g1', lesson_id: 'l1', user_id: 'alice', score: 5 }], error: null },
  };
  mocks.from.mockImplementation((table: string) => {
    const query = { select: () => query, eq: () => query, order: () => query, in: () => query, limit: () => Promise.resolve(tables[table]) };
    return query;
  });
  HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { cleanup(); vi.clearAllMocks(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

async function mount() {
  render(<AdminTeacherReports lang="en" users={students} />);
  return screen.findByRole('article', { name: 'Lesson report' });
}
async function chooseFilter(label: string, option: string) {
  fireEvent.keyDown(screen.getByRole('combobox', { name: label }), { key: 'Enter' });
  fireEvent.click(await screen.findByRole('option', { name: option }));
}

it('opens the first report with all details and combines attendance and grades for each student', async () => {
  const report = within(await mount());
  expect(report.getByRole('heading', { name: 'Past simple' })).toBeInTheDocument();
  for (const text of ['Used new vocabulary confidently.', 'Good progress.', 'Read page 12.', 'Practise questions.', 'Discuss the next level.']) expect(report.getByText(text)).toBeInTheDocument();
  const participants = within(report.getByRole('region', { name: 'Students & results' }));
  expect(participants.getByText('Alice')).toBeInTheDocument();
  expect(participants.getByText('Present')).toBeInTheDocument();
  expect(participants.getByRole('img', { name: 'Grades: 5/5' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Previous report' })).toBeDisabled();
});

it('selects reports from the list and navigates back without fetching again', async () => {
  await mount();
  fireEvent.click(screen.getByRole('button', { name: /Travel plans/ }));
  expect(within(screen.getByRole('article', { name: 'Lesson report' })).getByRole('heading', { name: 'Travel plans' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Next report' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Previous report' }));
  expect(within(screen.getByRole('article', { name: 'Lesson report' })).getByRole('heading', { name: 'Past simple' })).toBeInTheDocument();
  expect(mocks.directory).toHaveBeenCalledTimes(1);
  expect(mocks.from).toHaveBeenCalledTimes(4);
});

it('shows no matches for combined filters and restores the list with Reset', async () => {
  await mount();
  expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  await chooseFilter('Teacher', 'Anna Smith');
  await chooseFilter('Student', 'Ben');
  expect(screen.queryByRole('article')).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'No lesson results' })).toBeInTheDocument();
  fireEvent.click(within(screen.getByRole('group', { name: 'Report filters' })).getByRole('button', { name: 'Reset' }));
  expect(screen.getByRole('button', { name: /Past simple/ })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Travel plans/ })).toBeInTheDocument();
  expect(screen.getByRole('article', { name: 'Lesson report' })).toBeInTheDocument();
});

it('filters by teacher, group and student and selects a matching report', async () => {
  await mount();
  await chooseFilter('Teacher', 'Tom Brown');
  await chooseFilter('Group', 'English A2');
  await chooseFilter('Student', 'Ben');
  expect(screen.queryByRole('button', { name: /Past simple/ })).not.toBeInTheDocument();
  expect(within(screen.getByRole('article', { name: 'Lesson report' })).getByRole('heading', { name: 'Travel plans' })).toBeInTheDocument();
  fireEvent.click(within(screen.getByRole('group', { name: 'Report filters' })).getByRole('button', { name: 'Reset' }));
  expect(screen.getByRole('button', { name: /Past simple/ })).toBeInTheDocument();
});

it('opens notes, filters unread notes and persists read state while moving to the next note', async () => {
  await mount();
  fireEvent.click(screen.getByRole('button', { name: /Teacher notes/ }));
  expect(screen.queryByRole('article', { name: 'Lesson report' })).not.toBeInTheDocument();
  expect(within(screen.getByRole('article', { name: 'Teacher note' })).getByText(notes[0].text)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /^Unread/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Mark as read' }));
  expect(JSON.parse(localStorage.getItem('admin:teacher-notes-read')!)).toEqual(['n1']);
  expect(within(screen.getByRole('article', { name: 'Teacher note' })).getByText(notes[1].text)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Mark as read' }));
  expect(screen.getByRole('heading', { name: 'All notes are read' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /^Unread/ }));
  expect(within(screen.getByRole('article', { name: 'Teacher note' })).getByText('Read')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Mark as read' })).not.toBeInTheDocument();
});

it('keeps the controls usable and reports a loading failure', async () => {
  tables.lesson_results.error = { message: 'Unavailable' };
  tables.teacher_student_notes.error = { message: 'Unavailable' };
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  render(<AdminTeacherReports lang="en" users={students} />);
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Could not load reports.'));
  expect(screen.queryByRole('article')).not.toBeInTheDocument();
  expect(screen.getAllByRole('combobox')).toHaveLength(3);
  log.mockRestore();
});

it('moves focus to the reader on a phone and provides a return to the list', async () => {
  const matchMedia = window.matchMedia;
  vi.spyOn(window, 'matchMedia').mockImplementation(query => ({ ...matchMedia(query), matches: query.includes('max-width') }));
  await mount();
  fireEvent.click(screen.getByRole('button', { name: /Travel plans/ }));
  const back = screen.getByRole('button', { name: 'Back to list' });
  await waitFor(() => expect(back).toHaveFocus());
  expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalled();
  fireEvent.click(back);
  expect(back.closest('[data-mobile-detail]')).toHaveAttribute('data-mobile-detail', 'false');
});
