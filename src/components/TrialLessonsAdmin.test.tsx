import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import TrialLessonsAdmin from './TrialLessonsAdmin';
import type { TrialBookingRecord } from '@/lib/trialBookings';

const mocks = vi.hoisted(() => ({ load: vi.fn(), update: vi.fn(), confirm: vi.fn(), history: vi.fn(), resend: vi.fn() }));
vi.mock('@/lib/trialBookings', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/trialBookings')>(),
  loadTrialBookings: mocks.load,
  updateTrialBooking: mocks.update,
  confirmTrialLesson: mocks.confirm,
  loadTrialNotificationHistory: mocks.history,
  resendTrialNotification: mocks.resend,
}));
vi.mock('@/lib/avatarUrl', () => ({ useAvatarUrl: () => null }));
vi.mock('framer-motion', async importOriginal => ({ ...await importOriginal<typeof import('framer-motion')>(), useReducedMotion: () => true }));

const first: TrialBookingRecord = {
  id: 'booking-one', idempotency_key: null, parent_name: 'Anna', parent_email: 'anna@example.com', parent_phone: '+380000000000', preferred_language: 'ua',
  child_name: 'Alice', child_age: 5, school_grade: '0', english_experience: 'none', parent_notes: 'Enjoys songs.', assessment_score: 0,
  preliminary_recommendation: 'Mini Kids', correct_answers: 0, total_questions: 12, percentage: 0, english_level: 'Pre-A1', recommended_group: 'Mini Kids', age_group: 'Mini Kids 5–6', test_version: 'mini-kids-5-6-v1',
  selected_date: '2026-11-30', selected_time: '14:00:00', timezone: 'Europe/Kiev', privacy_accepted_at: '2026-11-28T12:00:00Z', guardian_confirmed_at: '2026-11-28T12:00:00Z', marketing_consent_at: null,
  status: 'submitted', teacher_confirmed_level: null, teacher_confirmed_direction: null, internal_notes: null, lesson_url: null, created_at: '2026-11-28T12:00:00Z', updated_at: '2026-11-28T12:00:00Z',
};
const second: TrialBookingRecord = { ...first, id: 'booking-two', child_name: 'Ben', parent_name: 'Tom', parent_email: 'tom@example.com', preferred_language: 'en', child_age: 9, status: 'confirmed', preliminary_recommendation: 'Kids A1', selected_date: '2026-12-01', lesson_url: 'https://meet.google.com/abc-defg-hij' };

beforeEach(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn();
  mocks.load.mockResolvedValue([{ ...first }, { ...second }]);
  mocks.history.mockResolvedValue([]);
  mocks.update.mockImplementation(async (id, patch) => ({ ...(id === first.id ? first : second), ...patch }));
  mocks.confirm.mockImplementation(async (id, lesson_url, patch) => ({ ...first, ...patch, lesson_url, status: 'confirmed' }));
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });
async function mount() {
  render(<TrialLessonsAdmin lang="en" />);
  await screen.findByRole('heading', { name: 'Alice' });
  return within(screen.getByRole('region', { name: 'Booking details' }));
}
async function chooseFilter(label: string, option: string) {
  fireEvent.keyDown(screen.getByRole('combobox', { name: label }), { key: 'Enter' });
  fireEvent.click(await screen.findByRole('option', { name: option }));
}

it('opens requests without the removed heading, displays zero assessment values and closes details', async () => {
  const reader = await mount();
  expect(screen.queryByRole('heading', { name: 'Trial Lessons' })).not.toBeInTheDocument();
  expect(reader.getByText('0 / 12')).toBeInTheDocument();
  expect(reader.getByRole('progressbar', { name: 'Percentage' })).toHaveAttribute('aria-valuenow', '0');
  fireEvent.click(reader.getByText('More test details'));
  expect(reader.getByText('mini-kids-5-6-v1')).toBeVisible();
  const score = reader.getByText('Internal score').closest('div');
  expect(within(score!).getByText('0')).toBeInTheDocument();
  fireEvent.click(reader.getByRole('button', { name: 'Close request' }));
  expect(screen.queryByRole('heading', { name: 'Alice' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Ben Age/ }));
  expect(screen.getByRole('heading', { name: 'Ben' })).toBeInTheDocument();
});

it('combines search and filters, selects a matching booking and resets an empty result', async () => {
  await mount();
  await chooseFilter('Language', 'English');
  expect(screen.getByRole('heading', { name: 'Ben' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Alice Age/ })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'anna@example.com' } });
  expect(screen.getByRole('heading', { name: 'No matches' })).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: 'Reset' })[0]);
  expect(screen.getByRole('heading', { name: 'Alice' })).toBeInTheDocument();
  await chooseFilter('Recommendation', 'Kids A1');
  expect(screen.getByRole('heading', { name: 'Ben' })).toBeInTheDocument();
});

it('uses a calendar filter and filters by status from the overview', async () => {
  await mount();
  fireEvent.click(screen.getByRole('button', { name: 'Confirmed 1' }));
  expect(screen.getByRole('heading', { name: 'Ben' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Confirmed 1' }));
  expect(screen.getByRole('button', { name: /Alice Age/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Date: Choose a date' }));
  expect(screen.getByRole('button', { name: 'Next month' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'No date' }));
  expect(screen.queryByRole('button', { name: 'Next month' })).not.toBeInTheDocument();
});

it('keeps edits when switching tabs and saves the selected request', async () => {
  const reader = await mount();
  fireEvent.change(reader.getByRole('textbox', { name: 'Teacher-confirmed level' }), { target: { value: 'A1' } });
  fireEvent.change(reader.getByRole('textbox', { name: 'Internal notes' }), { target: { value: 'Ready to start.' } });
  fireEvent.click(reader.getByRole('tab', { name: 'Profile' }));
  expect(reader.getByText('Enjoys songs.')).toBeInTheDocument();
  expect(reader.getByText('+380000000000')).toBeInTheDocument();
  fireEvent.click(reader.getByRole('tab', { name: 'History' }));
  await waitFor(() => expect(mocks.history).toHaveBeenCalledWith(first.id));
  fireEvent.click(reader.getByRole('tab', { name: 'Trial lesson' }));
  expect(reader.getByRole('textbox', { name: 'Teacher-confirmed level' })).toHaveValue('A1');
  expect(reader.getByRole('textbox', { name: 'Internal notes' })).toHaveValue('Ready to start.');
  fireEvent.click(reader.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(mocks.update).toHaveBeenCalledWith(first.id, expect.objectContaining({ teacher_confirmed_level: 'A1', internal_notes: 'Ready to start.', selected_date: first.selected_date, selected_time: '14:00' })));
  expect(await screen.findByRole('status')).toHaveTextContent('Changes saved');
});

it('validates Meet links and confirms only with a valid link and the chosen time', async () => {
  const reader = await mount();
  const confirm = reader.getByRole('button', { name: 'Confirm and send' });
  expect(confirm).toBeDisabled();
  fireEvent.change(reader.getByRole('textbox', { name: 'Lesson link (Google Meet)' }), { target: { value: 'https://example.com' } });
  expect(confirm).toBeDisabled();
  fireEvent.click(reader.getByRole('button', { name: 'Time' }));
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Hours' }), { key: 'Enter' });
  fireEvent.click(await screen.findByRole('option', { name: '15' }));
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  fireEvent.change(reader.getByRole('textbox', { name: 'Lesson link (Google Meet)' }), { target: { value: 'https://meet.google.com/abc-defg-hij' } });
  expect(confirm).toBeEnabled();
  fireEvent.click(confirm);
  await waitFor(() => expect(mocks.confirm).toHaveBeenCalledWith(first.id, 'https://meet.google.com/abc-defg-hij', { selected_date: first.selected_date, selected_time: '15:00' }));
});

it('reports a failed save and retains entered notes', async () => {
  mocks.update.mockRejectedValueOnce(new Error('Save failed'));
  const reader = await mount();
  fireEvent.change(reader.getByRole('textbox', { name: 'Internal notes' }), { target: { value: 'Keep this text' } });
  fireEvent.click(reader.getByRole('button', { name: 'Save changes' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Save failed');
  expect(reader.getByRole('textbox', { name: 'Internal notes' })).toHaveValue('Keep this text');
});

it('renders readable notification events and resends using the original event key', async () => {
  mocks.history.mockResolvedValue([{ id: 'event-one', event_type: 'trial_request_created', event_version: 1, channel: 'email', recipient_email: 'anna@example.com', language: 'en', status: 'sent', sent_at: first.created_at, created_at: first.created_at }]);
  const reader = await mount();
  fireEvent.click(reader.getByRole('tab', { name: 'History' }));
  expect(await screen.findByText('Request received', { selector: 'strong' })).toBeInTheDocument();
  fireEvent.click(reader.getByRole('button', { name: 'Send again: Request received' }));
  await waitFor(() => expect(mocks.resend).toHaveBeenCalledWith(first.id, 'trial_request_created'));
});

it('supports arrow key navigation between detail tabs', async () => {
  const reader = await mount();
  const lessonTab = reader.getByRole('tab', { name: 'Trial lesson' });
  lessonTab.focus();
  fireEvent.keyDown(lessonTab, { key: 'ArrowRight' });
  expect(reader.getByRole('tab', { name: 'Profile' })).toHaveFocus();
  expect(reader.getByRole('tab', { name: 'Profile' })).toHaveAttribute('aria-selected', 'true');
  expect(reader.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'trial-tab-profile');
});
