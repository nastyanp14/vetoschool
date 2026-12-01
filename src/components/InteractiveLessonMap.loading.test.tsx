import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { interactiveUnitsQuery } from '@/lib/interactiveUnits';
import InteractiveLessonMap from './InteractiveLessonMap';

const mocks = vi.hoisted(() => ({ workbooks: vi.fn(), units: vi.fn(), lessons: vi.fn(), progress: vi.fn() }));
vi.mock('@/lib/workbooks', () => ({
  listAvailableWorkbooks: mocks.workbooks, listUnitsForWorkbooks: mocks.units,
  listLessonsForUnits: mocks.lessons, getLessonProgress: mocks.progress,
}));
vi.mock('./InteractiveLessonRoom', () => ({
  default: ({ onExit }: { onExit: () => void }) => <button onClick={onExit}>Exit lesson</button>,
}));

const workbook = { id: 'w', title: 'Workbook', description: null, is_published: true };
const unit = { id: 'u', workbook_id: 'w', title: 'English Start', unit_number: 1 };
const lesson = { id: 'l', unit_id: 'u', title: 'Hello', type: 'class_task', lesson_number: 1, order: 1, stars_reward: 5 };
let client: QueryClient;
beforeEach(() => {
  vi.clearAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  mocks.workbooks.mockResolvedValue([workbook]);
  mocks.units.mockResolvedValue([unit]);
  mocks.lessons.mockResolvedValue([lesson]);
  mocks.progress.mockResolvedValue({});
});
afterEach(() => { cleanup(); client.clear(); });
function show(userId = 'student') {
  return render(<QueryClientProvider client={client}><InteractiveLessonMap userId={userId} hasAccess lang="en" /></QueryClientProvider>);
}
function deferWorkbooks() {
  let resolve!: (value: typeof workbook[]) => void;
  mocks.workbooks.mockReturnValue(new Promise<typeof workbook[]>(done => { resolve = done; }));
  return resolve;
}

describe('interactive section opening', () => {
  it('renders the section without a spinner during a first request', async () => {
    const resolve = deferWorkbooks();
    const { container } = show();
    expect(container.querySelector('.interactive-loading-card, .interactive-loading-spinner')).toBeNull();
    expect(screen.queryByText('Loading interactive…')).not.toBeInTheDocument();
    await act(async () => resolve([workbook]));
    expect(await screen.findByText('Hello')).toBeInTheDocument();
  });

  it('uses data prefetched from the dashboard immediately while updating in the background', async () => {
    await client.prefetchQuery(interactiveUnitsQuery('student'));
    deferWorkbooks();
    show();
    expect(screen.getByText('Hello')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start' })).toBeEnabled();
    expect(screen.queryByText('Your units are being prepared.')).not.toBeInTheDocument();
    expect(mocks.units).toHaveBeenCalledWith(['w']);
    expect(mocks.lessons).toHaveBeenCalledWith(['u']);
  });

  it('retains the unit when returning to the section and after leaving a lesson', async () => {
    const first = show();
    await screen.findByText('Hello');
    first.unmount();
    const resolve = deferWorkbooks();
    show();
    expect(screen.getByText('Hello')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    fireEvent.click(screen.getByRole('button', { name: 'Exit lesson' }));
    expect(screen.getByText('Hello')).toBeInTheDocument();
    await act(async () => resolve([workbook]));
    await waitFor(() => expect(client.isFetching()).toBe(0));
  });

  it('does not display another student’s cached units', async () => {
    await client.prefetchQuery(interactiveUnitsQuery('student'));
    deferWorkbooks();
    show('another-student');
    expect(screen.queryByText('Hello')).not.toBeInTheDocument();
    expect(mocks.workbooks).toHaveBeenLastCalledWith('another-student');
  });

  it('allows retrying a failed first request', async () => {
    mocks.workbooks.mockRejectedValueOnce(new Error('Offline'));
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your lessons.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Hello')).toBeInTheDocument();
  });
});
