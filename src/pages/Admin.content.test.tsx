// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { addDays, format } from 'date-fns';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContentItem } from '@/lib/content';

const mocks = vi.hoisted(() => ({
  admin: { id: 'admin', name: 'Admin', email: 'admin@example.com', createdAt: '', role: 'admin' },
  student: { id: 'student', name: 'Student One', email: 'student@example.com', createdAt: '', role: 'student', hasAccess: true },
  load: vi.fn(),
  save: vi.fn(),
  updateAccess: vi.fn(),
  deleteItem: vi.fn(),
  listDirectory: vi.fn(),
}));

vi.mock('@/lib/auth', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/auth')>(),
  getCurrentUser: () => mocks.admin,
  getUsers: () => [mocks.student],
}));
vi.mock('@/lib/content', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/content')>(),
  loadStudentContent: mocks.load,
  saveStudentContent: mocks.save,
  setStudentContentAccess: mocks.updateAccess,
  deleteContentItem: mocks.deleteItem,
}));
vi.mock('@/lib/teachers', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/teachers')>(),
  listTeacherDirectory: mocks.listDirectory,
}));
vi.mock('@/lib/workbooks', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/workbooks')>(),
  listWorkbooks: async () => [],
}));
vi.mock('@/components/DashboardHeader', () => ({ default: () => null }));
vi.mock('@/components/admin/AdminNotifications', () => ({ default: () => null }));
vi.mock('@/components/admin/SchoolStudentCenter', () => ({ default: () => null }));

import Admin from './Admin';

const lesson: ContentItem = {
  id: 'lesson',
  moduleId: 'module-3',
  title: 'Lesson 3',
  type: 'lesson',
  emoji: '📚',
  unlocked: false,
};
const homework: ContentItem = {
  ...lesson, id: 'homework', title: 'Homework 3', type: 'homework', unlocked: true, starRating: 4,
};

async function openPlanner() {
  render(<MemoryRouter initialEntries={[{ pathname: '/admin', state: { section: 'studentCenter' } }]}>
    <Admin lang="en" setLang={vi.fn()} />
  </MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Content & Grades' }));
  return within(await screen.findByRole('region', { name: 'Assign learning blocks' }));
}

async function openContent() {
  await openPlanner();
  const directory = screen.getByRole('region', { name: 'All Students' });
  fireEvent.click(within(directory).getByRole('button', { name: 'Edit' }));
  return screen.findByRole('switch', { name: 'Material access «Lesson 3»' });
}

beforeEach(() => {
  vi.resetAllMocks();
  HTMLElement.prototype.scrollIntoView = vi.fn();
  mocks.load.mockResolvedValue([lesson, homework]);
  mocks.listDirectory.mockResolvedValue({
    teachers: [{ id: 'teacher', firstName: 'Teacher', lastName: 'One', assignedStudentIds: ['student'], assignedGroupIds: ['group'] }],
    groups: [{ id: 'group', name: 'Group One', teacherId: 'teacher', studentIds: ['student', 'student-two'] }],
  });
});
afterEach(cleanup);

describe('Admin Content & Grades', () => {
  it('assigns the chosen file to every selected block and group member', async () => {
    const planner = await openPlanner();
    const choose = async (field: string, option: string) => {
      fireEvent.keyDown(planner.getByRole('combobox', { name: field }), { key: 'Enter' });
      fireEvent.click(await screen.findByRole('option', { name: option }));
    };
    await choose('Teacher', 'Teacher One');
    await choose('Group', 'Group One · 2');
    fireEvent.click(planner.getByRole('button', { name: 'Theory' }));
    fireEvent.click(planner.getByRole('button', { name: 'Homework' }));

    const file = new File(['%PDF-1.4'], 'worksheet.pdf', { type: 'application/pdf' });
    fireEvent.change(planner.getByLabelText('Attach file from device'), { target: { files: [file] } });
    expect(planner.getByText(file.name)).toBeInTheDocument();
    expect(planner.getByRole('textbox', { name: 'Material link' })).toBeDisabled();
    expect(mocks.save).not.toHaveBeenCalled();

    fireEvent.click(planner.getByRole('button', { name: 'Assign blocks' }));
    await waitFor(() => expect(planner.queryByText(file.name)).not.toBeInTheDocument());
    const attachment = { fileName: file.name, fileUrl: 'data:application/pdf;base64,JVBERi0xLjQ=', externalLink: null };
    expect(mocks.save.mock.calls).toEqual(['student', 'student-two'].map(studentId => [studentId, [
      expect.objectContaining({ ...attachment, type: 'lesson' }),
      expect.objectContaining({ ...attachment, type: 'homework' }),
    ]]));
  });

  it('restores the material link after removing a file and assigns it to one student', async () => {
    const planner = await openPlanner();
    fireEvent.keyDown(planner.getByRole('combobox', { name: 'Teacher' }), { key: 'Enter' });
    fireEvent.click(await screen.findByRole('option', { name: 'Teacher One' }));
    fireEvent.click(planner.getByRole('button', { name: 'Student' }));
    fireEvent.keyDown(planner.getByRole('combobox', { name: 'Student' }), { key: 'Enter' });
    fireEvent.click(await screen.findByRole('option', { name: 'Student One' }));
    fireEvent.click(planner.getByRole('button', { name: 'Theory' }));

    const link = planner.getByRole('textbox', { name: 'Material link' });
    fireEvent.change(link, { target: { value: 'https://example.com/worksheet' } });
    fireEvent.change(planner.getByLabelText('Attach file from device'), {
      target: { files: [new File(['worksheet'], 'worksheet.pdf', { type: 'application/pdf' })] },
    });
    fireEvent.click(planner.getByRole('button', { name: 'Remove file' }));
    expect(link).toBeEnabled();
    expect(link).toHaveValue('https://example.com/worksheet');

    fireEvent.click(planner.getByRole('button', { name: 'Assign blocks' }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith('student', [
      expect.objectContaining({ fileUrl: null, fileName: null, externalLink: 'https://example.com/worksheet' }),
    ]));
  });

  it('changes only the selected material after the access update succeeds', async () => {
    let resolveUpdate!: (patch: Pick<ContentItem, 'unlocked'>) => void;
    mocks.updateAccess.mockImplementationOnce(() => new Promise(resolve => { resolveUpdate = resolve; }));
    const toggle = await openContent();

    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(screen.getAllByText('1/2 unlocked')).toHaveLength(2);
    fireEvent.click(toggle);
    expect(mocks.updateAccess).toHaveBeenCalledWith('student', lesson, true);
    expect(toggle).toHaveAttribute('aria-busy', 'true');
    expect(toggle).toHaveAttribute('aria-checked', 'false');

    await act(async () => resolveUpdate({ unlocked: true }));
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('switch', { name: 'Material access «Homework 3»' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getAllByText('2/2 unlocked')).toHaveLength(2);
  });

  it('keeps the access state on failure and opens the add and delete forms', async () => {
    mocks.updateAccess.mockRejectedValueOnce(new Error('Save failed'));
    const toggle = await openContent();
    fireEvent.click(toggle);
    expect(await screen.findByText(/Save failed/)).toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(toggle).toBeEnabled();

    const add = screen.getByRole('button', { name: 'Add checkpoint' });
    fireEvent.click(add);
    expect(add).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Due date')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete «Lesson 3»' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete material?' });
    expect(within(dialog).getByText('Lesson 3')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(mocks.deleteItem).not.toHaveBeenCalled();
  });

  it('saves the picked lesson date, exact time and separate homework deadline', async () => {
    await openContent();
    fireEvent.click(screen.getByRole('button', { name: 'Add block' }));
    const lessonFields = within(screen.getByRole('group', { name: 'Lesson' }));
    const homeworkFields = within(screen.getByRole('group', { name: 'Homework' }));

    fireEvent.click(lessonFields.getByLabelText('Lesson date'));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Lesson date' })).getByRole('button', { name: 'Today' }));
    fireEvent.click(homeworkFields.getByLabelText('Due date'));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Due date' })).getByRole('button', { name: 'Tomorrow' }));

    const timeTrigger = lessonFields.getByLabelText('Time');
    fireEvent.click(timeTrigger);
    const timePicker = within(screen.getByRole('dialog', { name: 'Time' }));

    fireEvent.keyDown(timePicker.getByRole('combobox', { name: 'Hours' }), { key: 'Enter' });
    fireEvent.click(screen.getByRole('option', { name: '14' }));
    fireEvent.keyDown(timePicker.getByRole('combobox', { name: 'Minutes' }), { key: 'Enter' });
    fireEvent.click(screen.getByRole('option', { name: '37' }));
    expect(timeTrigger).toHaveTextContent('Choose time');
    fireEvent.click(timePicker.getByRole('button', { name: 'Done' }));
    expect(timeTrigger).toHaveTextContent('14:37');

    fireEvent.click(screen.getByRole('button', { name: 'Create Block' }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith('student', [
      expect.objectContaining({ type: 'lesson', scheduledDate: format(new Date(), 'yyyy-MM-dd'), scheduledTime: '14:37' }),
      expect.objectContaining({ type: 'homework', dueDate: format(addDays(new Date(), 1), 'yyyy-MM-dd'), scheduledDate: null, scheduledTime: null }),
      expect.objectContaining({ type: 'practice', scheduledDate: null, scheduledTime: null }),
    ]));
  });

  it('previews a hovered grade and restores the selected grade on mouse leave', async () => {
    await openContent();
    fireEvent.click(screen.getByRole('button', { name: 'Edit «Homework 3»' }));
    const grade = screen.getByRole('group', { name: 'Grade' });
    const stars = within(grade).getAllByRole('button');
    const filled = () => stars.filter(star => star.dataset.filled === 'true');

    expect(filled()).toHaveLength(4);
    fireEvent.mouseEnter(stars[1]);
    expect(filled()).toHaveLength(2);
    expect(stars[3]).toHaveAttribute('aria-pressed', 'true');
    fireEvent.mouseLeave(stars[1]);
    expect(filled()).toHaveLength(4);

    fireEvent.click(stars[2]);
    expect(stars[2]).toHaveAttribute('aria-pressed', 'true');
    expect(filled()).toHaveLength(3);
    expect(mocks.save).not.toHaveBeenCalled();
  });
});
