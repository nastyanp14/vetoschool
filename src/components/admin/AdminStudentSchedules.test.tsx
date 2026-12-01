// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { User } from '@/lib/auth';
import type { ScheduleSlot } from '@/lib/schedule';
import AdminStudentSchedules from './AdminStudentSchedules';

const mocks = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn() }));
vi.mock('@/lib/auth', () => ({ friendlyActionError: () => 'Unable to load the schedule' }));
vi.mock('@/lib/schedule', () => ({ loadStudentSchedule: mocks.load, saveStudentSchedule: mocks.save }));

const user = (id: string, name: string): User => ({ id, name, email: `${id}@example.com`, createdAt: '', role: 'student' });
const first = user('ada', 'Ada');
const second = user('bea', 'Bea');
const personal: ScheduleSlot = { id: 'individual', day: 'Tuesday', time: '15:00', topic: 'Animals', isConducted: false };
const group: ScheduleSlot = { ...personal, id: 'group', groupId: 'class', topic: 'Group lesson' };

afterEach(cleanup);

it('retains unsaved edits when switching students and submits only the edited personal slot', async () => {
  mocks.load.mockImplementation(async id => id === first.id ? [personal, group] : []);
  mocks.save.mockResolvedValue([{ ...personal, topic: 'Numbers' }, group]);
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })));
  const onChange = vi.fn();

  try {
    render(<AdminStudentSchedules lang="en" users={[first, second]} query="" renderAvatar={() => null} revision={0} onChange={onChange} onToast={vi.fn()} />);
    const directory = within(screen.getByRole('region', { name: 'Students' }));
    fireEvent.click(directory.getByRole('button', { name: /Ada/ }));
    const topic = await screen.findByRole('textbox', { name: 'Lesson topic' });
    fireEvent.change(topic, { target: { value: 'Numbers' } });

    fireEvent.click(directory.getByRole('button', { name: /Bea/ }));
    await screen.findByText('No lessons scheduled yet');
    expect(screen.queryByDisplayValue('Numbers')).toBeNull();
    fireEvent.click(directory.getByRole('button', { name: /Ada/ }));
    expect(await screen.findByDisplayValue('Numbers')).toBeInTheDocument();
    expect(screen.getByText('Group lesson')).toBeInTheDocument();

    fireEvent.submit(screen.getByRole('button', { name: 'Save Schedule' }).closest('form')!);
    await waitFor(() => expect(onChange).toHaveBeenCalledOnce());
    expect(mocks.save).toHaveBeenCalledWith(first.id, [{ ...personal, topic: 'Numbers' }, group], new Set([personal.id]));
  } finally {
    vi.unstubAllGlobals();
  }
});

it('edits a dated lesson with the shared calendar and time picker and saves the matching weekday', async () => {
  const dated = { ...personal, date: '2026-11-12', day: 'Thursday' };
  mocks.load.mockResolvedValue([dated]);
  mocks.save.mockResolvedValue([dated]);
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })));
  HTMLElement.prototype.scrollIntoView = vi.fn();
  try {
    render(<AdminStudentSchedules lang="en" users={[first]} query="" renderAvatar={() => null} revision={0} onChange={vi.fn()} onToast={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Ada/ }));
    const dateButton = await screen.findByRole('button', { name: /^Date:/ });
    expect(screen.queryByText('Date and time')).toBeNull();
    fireEvent.click(dateButton);
    fireEvent.click(await screen.findByRole('button', { name: 'Tomorrow' }));
    await waitFor(() => expect(dateButton).toHaveFocus());
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const nextDate = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
    const nextDay = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][tomorrow.getDay()];

    fireEvent.click(screen.getByRole('button', { name: 'Time' }));
    const hours = await screen.findByRole('combobox', { name: 'Hours' });
    await waitFor(() => expect(hours).toHaveFocus());
    fireEvent.keyDown(hours, { key: 'Enter' });
    fireEvent.click(await screen.findByRole('option', { name: '16' }));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    fireEvent.submit(screen.getByRole('button', { name: 'Save Schedule' }).closest('form')!);
    await waitFor(() => expect(mocks.save).toHaveBeenLastCalledWith(first.id,
      [{ ...dated, date: nextDate, day: nextDay, time: '16:00' }], new Set([dated.id])));
  } finally {
    vi.unstubAllGlobals();
  }
});

it('uses the styled weekday selector for lessons without a date', async () => {
  mocks.load.mockResolvedValue([personal]);
  mocks.save.mockResolvedValue([personal]);
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })));
  HTMLElement.prototype.scrollIntoView = vi.fn();
  try {
    render(<AdminStudentSchedules lang="en" users={[first]} query="" renderAvatar={() => null} revision={0} onChange={vi.fn()} onToast={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Ada/ }));
    const weekday = await screen.findByRole('combobox', { name: 'Day of week' });
    fireEvent.keyDown(weekday, { key: 'Enter' });
    fireEvent.click(await screen.findByRole('option', { name: 'Friday' }));
    fireEvent.submit(screen.getByRole('button', { name: 'Save Schedule' }).closest('form')!);
    await waitFor(() => expect(mocks.save).toHaveBeenLastCalledWith(first.id,
      [{ ...personal, day: 'Friday' }], new Set([personal.id])));
  } finally {
    vi.unstubAllGlobals();
  }
});

it.each([undefined, '2026-11-12'])('locks conducted lesson fields while upcoming lessons remain editable (date: %s)', async date => {
  mocks.load.mockResolvedValue([
    personal,
    { ...personal, id: 'conducted', date, topic: 'Completed topic', isConducted: true },
  ]);
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })));
  try {
    render(<AdminStudentSchedules lang="en" users={[first]} query="" renderAvatar={() => null} revision={0} onChange={vi.fn()} onToast={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Ada/ }));
    const upcomingTopic = await screen.findByDisplayValue('Animals');
    expect(upcomingTopic).toBeEnabled();
    const upcoming = within(upcomingTopic.closest('li')!);
    expect(upcoming.getByRole('combobox', { name: 'Day of week' })).toBeEnabled();
    expect(upcoming.getByRole('button', { name: 'Time' })).toBeEnabled();

    fireEvent.click(screen.getByText(/conducted lessons/i));
    const conducted = within(screen.getByDisplayValue('Completed topic').closest('li')!);
    expect(conducted.getByRole('textbox', { name: 'Lesson topic' })).toBeDisabled();
    const day = date
      ? conducted.getByRole('button', { name: /^Date:/ })
      : conducted.getByRole('combobox', { name: 'Day of week' });
    expect(day).toBeDisabled();
    const time = conducted.getByRole('button', { name: 'Time' });
    expect(time).toBeDisabled();
    fireEvent.click(day);
    fireEvent.click(time);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Save Schedule' })).toBeDisabled();
  } finally {
    vi.unstubAllGlobals();
  }
});
