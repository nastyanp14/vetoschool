import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import TeachersAdmin from '../TeachersAdmin';
import { createTeacher, listTeacherDirectory, setTeacherGroups, setTeacherStudents, updateTeacher } from '@/lib/teachers';
import type { TeacherDirectoryItem } from '@/lib/teachers';
import type { User } from '@/lib/auth';

vi.mock('@/lib/teachers', () => ({
  listTeacherDirectory: vi.fn(), setTeacherGroups: vi.fn(), setTeacherStudents: vi.fn(),
  createStudentGroupForAdmin: vi.fn(), createTeacher: vi.fn(), deleteStudentGroupForAdmin: vi.fn(),
  deleteTeacher: vi.fn(), setTeacherStatus: vi.fn(), updateTeacher: vi.fn(),
}));
vi.mock('../teacher/AvatarImage', () => ({ AvatarImage: ({ fallback }: { fallback: string }) => fallback }));

const anna: TeacherDirectoryItem = {
  id: 'anna', teacherUserId: null, firstName: 'Anna', lastName: 'Smith', email: 'anna@example.com',
  phone: null, avatarUrl: null, teachingLanguages: ['English'], levels: ['A1'], description: null,
  adminNote: null, status: 'active', lastLoginAt: null, inviteEmailSentAt: null,
  createdAt: '2026-11-01', updatedAt: '2026-11-01', studentsCount: 1, groupsCount: 1,
  lessonsToday: 2, lessonsWeek: 5, totalLessons: 20, averageAttendance: 90,
  assignedStudentIds: ['student-1'], assignedGroupIds: ['group-1'],
};
const boris: TeacherDirectoryItem = { ...anna, id: 'boris', firstName: 'Boris', email: 'boris@example.com', status: 'vacation' };
const students = [{ id: 'student-1', name: 'Alice' }, { id: 'student-2', name: 'Ben' }] as User[];
const onToast = vi.fn();
const directory = { teachers: [anna, boris], groups: [{ id: 'group-1', name: 'English A1', description: null, teacherId: anna.id, studentIds: ['student-1'], createdAt: '', updatedAt: '' }] };
const originalScrollIntoView = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
beforeAll(() => Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() }));
afterAll(() => {
  if (originalScrollIntoView) Object.defineProperty(Element.prototype, 'scrollIntoView', originalScrollIntoView);
  else Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
});
function mount() { return render(<TeachersAdmin lang="en" students={students} onToast={onToast} />); }
beforeEach(() => { vi.mocked(listTeacherDirectory).mockResolvedValue(directory); });
afterEach(() => { cleanup(); vi.resetAllMocks(); });

it('opens the first profile, searches and filters without fetching the directory on selection', async () => {
  mount();
  await screen.findByRole('heading', { name: 'Anna Smith' });
  expect(screen.queryByRole('heading', { name: 'Teachers' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '  BORIS@  ' } });
  await screen.findByRole('heading', { name: 'Boris Smith' });
  const statusFilter = screen.getByRole('combobox', { name: 'Status' });
  statusFilter.focus();
  fireEvent.keyDown(statusFilter, { key: 'Enter' });
  expect(await screen.findAllByRole('option')).toHaveLength(5);
  fireEvent.click(screen.getByRole('option', { name: 'Active' }));
  await screen.findByRole('heading', { name: 'No matches found' });
  expect(screen.queryByRole('heading', { name: 'Boris Smith' })).not.toBeInTheDocument();
  fireEvent.click(within(screen.getByRole('heading', { name: 'No matches found' }).parentElement!).getByRole('button', { name: 'Reset filters' }));
  await screen.findByRole('heading', { name: 'Anna Smith' });
  expect(listTeacherDirectory).toHaveBeenCalledTimes(1);
});

it('keeps assignments across tabs and saves students and groups for the selected teacher', async () => {
  mount();
  await screen.findByRole('heading', { name: 'Anna Smith' });
  fireEvent.click(screen.getByRole('tab', { name: 'Students 1' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Ben' }));
  fireEvent.click(screen.getByRole('tab', { name: 'Groups 1' }));
  expect(screen.getByRole('checkbox', { name: /English A1/ })).toBeChecked();
  fireEvent.click(screen.getByRole('tab', { name: 'Students 2' }));
  expect(screen.getByRole('checkbox', { name: 'Ben' })).toBeChecked();
  expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(setTeacherGroups).toHaveBeenCalledWith('anna', ['group-1']));
  expect(setTeacherStudents).toHaveBeenCalledWith('anna', ['student-1', 'student-2']);
});

it('opens and closes the teacher form without submitting data', async () => {
  mount();
  await screen.findByRole('heading', { name: 'Anna Smith' });
  fireEvent.click(screen.getByRole('button', { name: 'Add teacher' }));
  const form = screen.getByRole('form', { name: 'Add teacher' });
  expect(within(form).getByRole('textbox', { name: 'First name' })).toBeRequired();
  fireEvent.click(within(form).getByRole('button', { name: 'Close form' }));
  await waitFor(() => expect(screen.queryByRole('form')).not.toBeInTheDocument());
});

it('saves the status chosen in the teacher form without changing the directory filter', async () => {
  vi.mocked(updateTeacher).mockResolvedValue(anna);
  mount();
  await screen.findByRole('heading', { name: 'Anna Smith' });
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  const form = screen.getByRole('form', { name: 'Edit' });
  const status = within(form).getByRole('combobox', { name: 'Status' });
  status.focus();
  fireEvent.keyDown(status, { key: 'Enter' });
  expect(await screen.findAllByRole('option')).toHaveLength(4);
  fireEvent.click(screen.getByRole('option', { name: 'On vacation' }));
  expect(status).toHaveTextContent('On vacation');
  expect(updateTeacher).not.toHaveBeenCalled();
  expect(within(form).getByRole('textbox', { name: 'Email' })).toHaveValue(anna.email);
  expect(screen.getAllByRole('combobox', { name: 'Status' }).find(control => control !== status)).toHaveTextContent('All statuses');
  fireEvent.click(within(form).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(updateTeacher).toHaveBeenCalledWith(anna.id, expect.objectContaining({ status: 'vacation', email: anna.email })));
});

it('shows a load error with a working retry', async () => {
  vi.mocked(listTeacherDirectory).mockRejectedValueOnce(new Error('offline'));
  mount();
  await screen.findByRole('alert');
  expect(screen.queryByText('No teachers yet')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await screen.findByRole('heading', { name: 'Anna Smith' });
});

it('creates a teacher with a country code and multiple selected languages and levels', async () => {
  vi.mocked(createTeacher).mockResolvedValue(anna);
  mount();
  await screen.findByRole('heading', { name: 'Anna Smith' });
  fireEvent.click(screen.getByRole('button', { name: 'Add teacher' }));
  const form = screen.getByRole('form', { name: 'Add teacher' });
  fireEvent.change(within(form).getByRole('textbox', { name: 'First name' }), { target: { value: 'New' } });
  fireEvent.change(within(form).getByRole('textbox', { name: 'Last name' }), { target: { value: 'Teacher' } });
  fireEvent.change(within(form).getByRole('textbox', { name: 'Email' }), { target: { value: 'new@example.com' } });
  const country = within(form).getByRole('combobox', { name: 'Country code' });
  country.focus();
  fireEvent.keyDown(country, { key: 'Enter' });
  expect(screen.queryByRole('option', { name: /Russia|Other country/ })).not.toBeInTheDocument();
  fireEvent.click(await screen.findByRole('option', { name: /Czechia/ }));
  await waitFor(() => expect(country).toHaveFocus());
  fireEvent.change(within(form).getByLabelText('Phone'), { target: { value: '777123456' } });

  const languageMenu = within(form).getByRole('button', { name: 'Teaching languages' });
  languageMenu.focus();
  fireEvent.keyDown(languageMenu, { key: 'Enter' });
  expect(within(await screen.findByRole('menu')).queryByRole('textbox')).not.toBeInTheDocument();
  fireEvent.click(await screen.findByRole('menuitemcheckbox', { name: 'English' }));
  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Czech' }));
  expect(screen.getByRole('menuitemcheckbox', { name: 'English' })).toBeChecked();
  expect(screen.getByRole('menuitemcheckbox', { name: 'Czech' })).toBeChecked();
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
  await waitFor(() => expect(within(form).getByRole('button', { name: 'Teaching languages' })).toHaveFocus());
  const levelMenu = within(form).getByRole('button', { name: 'Levels' });
  levelMenu.focus();
  fireEvent.keyDown(levelMenu, { key: 'Enter' });
  expect(within(await screen.findByRole('menu')).queryByRole('textbox')).not.toBeInTheDocument();
  fireEvent.click(await screen.findByRole('menuitemcheckbox', { name: 'A1' }));
  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'B2' }));
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
  fireEvent.submit(form);
  await waitFor(() => expect(createTeacher).toHaveBeenCalledWith(expect.objectContaining({
    phone: '+420777123456', teachingLanguages: ['English', 'Czech'], levels: ['A1', 'B2'],
  })));
});

it('preserves existing custom choices and an unknown international phone when editing', async () => {
  const custom = { ...anna, phone: '+819012345678', teachingLanguages: ['Japanese'], levels: ['Business'] };
  vi.mocked(listTeacherDirectory).mockResolvedValue({ ...directory, teachers: [custom] });
  vi.mocked(updateTeacher).mockResolvedValue(custom);
  mount();
  await screen.findByRole('heading', { name: 'Anna Smith' });
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  const form = screen.getByRole('form', { name: 'Edit' });
  expect(within(form).getByLabelText('Phone')).toHaveValue(custom.phone);
  expect(within(form).getByText('Japanese')).toBeInTheDocument();
  expect(within(form).getByText('Business')).toBeInTheDocument();
  fireEvent.submit(form);
  await waitFor(() => expect(updateTeacher).toHaveBeenCalledWith('anna', expect.objectContaining({
    phone: custom.phone, teachingLanguages: ['Japanese'], levels: ['Business'],
  })));
});

it('recognizes a pasted international phone and removes selected tags without resetting other fields', async () => {
  vi.mocked(updateTeacher).mockResolvedValue(anna);
  mount();
  await screen.findByRole('heading', { name: 'Anna Smith' });
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  const form = screen.getByRole('form', { name: 'Edit' });
  fireEvent.change(within(form).getByLabelText('Phone'), { target: { value: '+420 777 123 456' } });
  expect(within(form).getByRole('combobox', { name: 'Country code' })).toHaveTextContent('+420');
  expect(within(form).getByLabelText('Phone')).toHaveValue('777123456');
  fireEvent.click(within(form).getByRole('button', { name: 'Delete: English' }));
  fireEvent.click(within(form).getByRole('button', { name: 'Delete: A1' }));
  fireEvent.submit(form);
  await waitFor(() => expect(updateTeacher).toHaveBeenCalledWith('anna', expect.objectContaining({
    email: anna.email, phone: '+420777123456', teachingLanguages: [], levels: [],
  })));
});
