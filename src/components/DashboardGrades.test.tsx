import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DashboardGrades from './DashboardGrades';
import type { ContentItem } from '../lib/content';

const item = (patch: Partial<ContentItem>): ContentItem => ({
  id: 'item', moduleId: 'module-1', type: 'homework', title: 'Assignment', emoji: '', unlocked: true, ...patch,
});

const itemsByType = {
  homework: [
    item({ id: 'planned', title: 'My daily routine', dueDate: '2099-09-11', homeworkStatus: 'not_submitted' }),
    item({ id: 'graded', title: 'At the zoo', submittedAt: '2026-08-28', checkedAt: '2026-08-29', homeworkStatus: 'reviewed', starRating: 4 }),
  ],
  practice: [item({ id: 'practice', type: 'practice', title: 'Everyday English', dueDate: '2099-09-12' })],
  checkpoint: [],
  grammar: [],
  listening: [],
};

describe('DashboardGrades', () => {
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it('shows only rated work by default and separates assignments by state and category', async () => {
    const onOpenItem = vi.fn();
    const { container } = render(<DashboardGrades lang="ru" ratingAverage={4.3} totalEarned={43} itemsByType={itemsByType} onOpenItem={onOpenItem} />);

    const grades = screen.getByTestId('dashboard-grades');
    expect(within(grades).getByRole('tab', { name: 'Все оценки 1' })).toHaveAttribute('aria-selected', 'true');
    expect(within(grades).getByText('4.3 / 5')).toBeInTheDocument();
    expect(within(grades).getByText('At the zoo')).toBeInTheDocument();
    expect(within(grades).queryByText('My daily routine')).not.toBeInTheDocument();
    expect(within(grades).queryByText('Everyday English')).not.toBeInTheDocument();
    expect(within(grades).queryByText('Оценки по категориям')).not.toBeInTheDocument();
    expect(container.querySelector('img[src*="grades-hero-owl"]')).not.toBeInTheDocument();

    fireEvent.click(within(grades).getByRole('tab', { name: /Все задания 3/ }));
    await waitFor(() => expect(within(grades).getByText('My daily routine')).toBeInTheDocument());
    expect(within(grades).getByText('At the zoo')).toBeInTheDocument();
    expect(within(grades).getByText('Everyday English')).toBeInTheDocument();

    fireEvent.click(within(grades).getByRole('tab', { name: /Нужно сделать 2/ }));
    await waitFor(() => expect(within(grades).queryByText('At the zoo')).not.toBeInTheDocument());
    expect(within(grades).getByText('My daily routine')).toBeInTheDocument();

    fireEvent.keyDown(within(grades).getByRole('button', { name: 'Категории заданий: Все категории' }), { key: 'Enter' });
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Практика 1' }));
    await waitFor(() => expect(within(grades).getByText('Everyday English')).toBeInTheDocument());
    expect(within(grades).queryByText('My daily routine')).not.toBeInTheDocument();
  });

  it('filters grades by category without switching to ungraded assignments', () => {
    render(<DashboardGrades lang="ru" ratingAverage={4.3} totalEarned={43} itemsByType={itemsByType} onOpenItem={() => {}} />);
    expect(screen.getByRole('tab', { name: 'Все оценки 1' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(screen.getByRole('button', { name: 'Категории заданий: Все категории' }), { key: 'Enter' });
    expect(screen.getAllByRole('menuitemradio')).toHaveLength(6);
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Домашние задания 1' }));
    expect(screen.getByRole('button', { name: 'Категории заданий: Домашние задания' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Все оценки 1' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('At the zoo')).toBeInTheDocument();
    expect(screen.queryByText('My daily routine')).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Категории заданий: Домашние задания' }), { key: 'Enter' });
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Практика 0' }));
    expect(screen.getByRole('tab', { name: 'Все оценки 0' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Пока нет оценок')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Сбросить фильтры' })[0]);
    expect(screen.getByRole('tab', { name: 'Все оценки 1' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('At the zoo')).toBeInTheDocument();
    expect(screen.queryByText('Everyday English')).not.toBeInTheDocument();
  });

  it('lists grades from every category newest first, including rated revisions, and opens the work', () => {
    const onOpenItem = vi.fn();
    const revision = item({ id: 'revision-grade', title: 'Grammar revision', type: 'grammar', starRating: 2, checkedAt: '2026-09-05', dueDate: '2099-09-15', homeworkStatus: 'revision_requested', teacherComment: 'Check the verb forms.' });
    const { container } = render(<DashboardGrades lang="en" ratingAverage={4} totalEarned={50} itemsByType={{
      homework: [...itemsByType.homework, item({ id: 'pending', title: 'Awaiting review', homeworkStatus: 'submitted' }), item({ id: 'feedback-only', title: 'Feedback without a score', homeworkStatus: 'reviewed', teacherComment: 'Thanks!' })],
      practice: [item({ id: 'practice-grade', title: 'Speaking practice', type: 'practice', starRating: 5, checkedAt: '2026-09-04' })],
      checkpoint: [item({ id: 'checkpoint-grade', title: 'Unit test', type: 'checkpoint', starRating: 3, checkedAt: '2026-09-03' })],
      grammar: [revision],
      listening: [item({ id: 'listening-grade', title: 'Listening test', type: 'listening', starRating: 4 })],
    }} onOpenItem={onOpenItem} />);
    expect(screen.getByRole('tab', { name: 'All grades 5' })).toHaveAttribute('aria-selected', 'true');
    const rows = () => Array.from(container.querySelectorAll('.grades-work-row'));
    expect(rows().map(row => row.querySelector('.grades-work-name>strong')?.textContent)).toEqual(['Grammar revision', 'Speaking practice', 'Unit test', 'At the zoo', 'Listening test']);
    expect(screen.queryByText('Feedback without a score')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'All statuses' })).not.toBeInTheDocument();
    expect(within(rows()[0] as HTMLElement).getByText('Check the verb forms.')).toBeInTheDocument();
    expect(rows()[0].querySelector('.grades-work-date')).toHaveTextContent('Checked:');
    expect(rows()[0].querySelector('.grades-work-date')).not.toHaveTextContent('2099');
    fireEvent.click(rows()[0]);
    expect(onOpenItem).toHaveBeenCalledWith(revision);

    expect(screen.queryByRole('heading', { name: 'All grades' })).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Assignment order/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /^Submitted / }));
    fireEvent.keyDown(screen.getByRole('button', { name: 'All statuses' }), { key: 'Enter' });
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Awaiting review 1' }));
    expect(rows()).toHaveLength(1);
    fireEvent.click(screen.getByRole('tab', { name: 'All grades 5' }));
    expect(rows().map(row => row.querySelector('.grades-work-name>strong')?.textContent)).toEqual(['Grammar revision', 'Speaking practice', 'Unit test', 'At the zoo', 'Listening test']);
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reset filters' })).not.toBeInTheDocument();
  });

  it.each([
    ['ru', 'Все оценки 0', 'Пока нет оценок'],
    ['en', 'All grades 0', 'No grades yet'],
    ['ua', 'Усі оцінки 0', 'Оцінок поки немає'],
  ] as const)('shows the empty grades view in %s', (lang, tabName, emptyTitle) => {
    render(<DashboardGrades lang={lang} ratingAverage={0} totalEarned={0} itemsByType={{ homework: [], practice: [], checkpoint: [], grammar: [], listening: [] }} onOpenItem={() => {}} />);
    expect(screen.getByRole('tab', { name: tabName })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(emptyTitle)).toBeInTheDocument();
  });

  it('opens the selected assignment row', () => {
    const onOpenItem = vi.fn();
    render(<DashboardGrades lang="en" ratingAverage={0} totalEarned={0} itemsByType={itemsByType} onOpenItem={onOpenItem} />);
    fireEvent.click(screen.getByRole('tab', { name: /All assignments 3/ }));
    fireEvent.click(screen.getByRole('button', { name: /My daily routine/ }));
    expect(onOpenItem).toHaveBeenCalledWith(expect.objectContaining({ id: 'planned' }));
  });

  it('includes revisions in to-do work and takes the next-step button straight to them', () => {
    const onOpenItem = vi.fn();
    const revision = item({ id: 'revision', title: 'Family revision', submittedAt: '2026-08-20', checkedAt: '2026-08-21', homeworkStatus: 'revision_requested', teacherComment: 'Add two more sentences.' });
    render(<DashboardGrades lang="en" ratingAverage={4} totalEarned={10} itemsByType={{ ...itemsByType, homework: [...itemsByType.homework, revision] }} onOpenItem={onOpenItem} />);
    expect(screen.getByRole('tab', { name: 'To do 3' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Submitted 1' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View revisions' }));
    expect(screen.getByRole('tab', { name: 'To do 3' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Add two more sentences.')).toBeInTheDocument();
    expect(screen.queryByText('My daily routine')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Family revision/ }));
    expect(onOpenItem).toHaveBeenCalledWith(revision);
  });

  it('keeps the category, updates counts and clears incompatible statuses when switching tabs', () => {
    const { container } = render(<DashboardGrades lang="en" ratingAverage={4} totalEarned={10} itemsByType={itemsByType} onOpenItem={() => {}} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Submitted 1' }));
    fireEvent.keyDown(screen.getByRole('button', { name: 'Assignment categories: All categories' }), { key: 'Enter' });
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Homework 1' }));
    expect(screen.getByRole('tab', { name: 'All assignments 2' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('button', { name: 'All statuses' }), { key: 'Enter' });
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Reviewed 1' }));
    expect(screen.getByText('At the zoo')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'To do 1' }));
    expect(screen.getByRole('button', { name: 'All statuses' })).toBeInTheDocument();
    expect(screen.getByText('My daily routine')).toBeInTheDocument();
    expect(screen.queryByText('At the zoo')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Assignment categories: Homework' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('button', { name: 'All statuses' }), { key: 'Enter' });
    expect(screen.getAllByRole('menuitemradio').map(option => option.textContent)).toEqual(['All statuses1', 'Awaiting submission1', 'Needs revision0']);
    expect(screen.getByRole('menuitemradio', { name: 'All statuses 1' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Needs revision 0' }));
    expect(screen.getByText('No assignments with this status')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByRole('button', { name: 'Assignment categories: All categories' })).toBeInTheDocument();
    expect(container.querySelectorAll('.grades-work-row')).toHaveLength(2);
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Assignment order/ })).not.toBeInTheDocument();
  });

  it('shows all assignments newest first with a status filter beside categories', () => {
    const { container } = render(<DashboardGrades lang="en" ratingAverage={4} totalEarned={10} itemsByType={{ ...itemsByType, homework: [
      ...itemsByType.homework,
      item({ id: 'revision', title: 'First revision', homeworkStatus: 'revision_requested', createdAt: '2026-07-02' }),
      item({ id: 'high', title: 'Best score', starRating: 5, checkedAt: '2026-07-01', createdAt: '2026-09-01' }),
      item({ id: 'newest', title: 'Newest assignment', createdAt: '2026-10-01', dueDate: '2099-01-01' }),
    ] }} onOpenItem={() => {}} />);
    fireEvent.click(screen.getByRole('tab', { name: 'All assignments 6' }));
    expect(container.querySelectorAll('.grades-work-row')[0]).toHaveTextContent('Newest assignment');
    expect(screen.queryByRole('heading', { name: 'All assignments' })).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Assignment order/ })).not.toBeInTheDocument();
    const controls = container.querySelector('.grades-header-filters') as HTMLElement;
    expect(within(controls).getByRole('button', { name: 'All statuses' })).toBeInTheDocument();
    expect(within(controls).getByRole('button', { name: 'Assignment categories: All categories' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('button', { name: 'All statuses' }), { key: 'Enter' });
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Needs revision 1' }));
    expect(container.querySelectorAll('.grades-work-row')).toHaveLength(1);
    expect(screen.getByText('First revision')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Needs revision' }), { key: 'Enter' });
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'All statuses 6' }));
    expect(container.querySelectorAll('.grades-work-row')).toHaveLength(6);
    expect(container.querySelectorAll('.grades-work-row')[0]).toHaveTextContent('Newest assignment');
  });

  it('uses current submission status before stale review fields and handles reviews without grades', () => {
    render(<DashboardGrades lang="en" ratingAverage={0} totalEarned={0} itemsByType={{ ...itemsByType, homework: [
      item({ id: 'resubmitted', title: 'New version', homeworkStatus: 'submitted', checkedAt: '2026-08-20', studentResult: 'Revision Requested' }),
      item({ id: 'checked', title: 'Feedback only', homeworkStatus: 'reviewed', teacherComment: 'Good effort!' }),
    ] }} onOpenItem={() => {}} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Submitted 2' }));
    expect(screen.getByText('Awaiting review')).toBeInTheDocument();
    expect(screen.getByText('Checked without a grade')).toBeInTheDocument();
    expect(screen.getByText('Good effort!')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('button', { name: 'All statuses' }), { key: 'Enter' });
    expect(screen.queryByRole('menuitemradio', { name: /Needs revision/ })).not.toBeInTheDocument();
    expect(screen.getByRole('menuitemradio', { name: 'Reviewed 1' })).toBeInTheDocument();
  });

  it('filters every assignment state with matching counts and opens work in both tabs', () => {
    const onOpenItem = vi.fn();
    const waiting = item({ id: 'waiting', title: 'Waiting work', homeworkStatus: 'not_submitted', createdAt: '2026-10-01' });
    const overdue = item({ id: 'overdue', type: 'practice', title: 'Overdue work', dueDate: '2020-01-01', createdAt: '2026-09-01' });
    const revision = item({ id: 'revision', type: 'checkpoint', title: 'Revision work', homeworkStatus: 'revision_requested', starRating: 2, teacherComment: 'Please revise.', createdAt: '2026-08-01' });
    const review = item({ id: 'review', type: 'grammar', title: 'Sent work', homeworkStatus: 'submitted', submittedAt: '2026-10-02', createdAt: '2026-10-01' });
    const checked = item({ id: 'checked', type: 'listening', title: 'Checked work', homeworkStatus: 'reviewed', teacherComment: 'Well done.', checkedAt: '2026-09-02', createdAt: '2026-09-01' });
    const rated = item({ id: 'rated', title: 'Rated work', homeworkStatus: 'reviewed', starRating: 5, checkedAt: '2026-08-02', createdAt: '2026-08-01' });
    render(<DashboardGrades lang="en" ratingAverage={3.5} totalEarned={10} itemsByType={{ homework: [waiting, rated], practice: [overdue], checkpoint: [revision], grammar: [review], listening: [checked] }} onOpenItem={onOpenItem} />);
    const chooseStatus = (trigger: string, option: string) => {
      fireEvent.keyDown(screen.getByRole('button', { name: trigger }), { key: 'Enter' });
      fireEvent.click(screen.getByRole('menuitemradio', { name: option }));
    };
    fireEvent.click(screen.getByRole('tab', { name: 'To do 3' }));
    expect(within(screen.getByRole('tabpanel')).getAllByRole('button').map(row => row.textContent)).toEqual([
      expect.stringContaining('Waiting work'), expect.stringContaining('Overdue work'), expect.stringContaining('Revision work'),
    ]);
    chooseStatus('All statuses', 'Awaiting submission 2');
    expect(screen.queryByText('Revision work')).not.toBeInTheDocument();
    expect(screen.getByText('Past due')).toBeInTheDocument();
    chooseStatus('Awaiting submission', 'Needs revision 1');
    expect(screen.getByText('Please revise.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Revision work/ }));
    expect(onOpenItem).toHaveBeenLastCalledWith(revision);
    fireEvent.click(screen.getByRole('tab', { name: 'Submitted 3' }));
    expect(screen.getByRole('button', { name: 'All statuses' })).toBeInTheDocument();
    chooseStatus('All statuses', 'Awaiting review 1');
    fireEvent.click(screen.getByRole('button', { name: /Sent work/ }));
    expect(onOpenItem).toHaveBeenLastCalledWith(review);
    chooseStatus('Awaiting review', 'Reviewed 2');
    expect(screen.getByText('Well done.')).toBeInTheDocument();
    expect(screen.getByText('5 / 5')).toBeInTheDocument();
    expect(screen.queryByText('Sent work')).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Assignment categories: All categories' }), { key: 'Enter' });
    expect(screen.getByRole('menuitemradio', { name: 'Unit Checkpoint 0' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Listening 1' }));
    fireEvent.click(screen.getByRole('button', { name: /Checked work/ }));
    expect(onOpenItem).toHaveBeenLastCalledWith(checked);
    expect(screen.getByRole('tab', { name: 'Submitted 1' })).toBeInTheDocument();
  });

  it.each([
    ['ru', 'Нужно сделать 0', 'Нет заданий к сдаче или на доработке', 'Сданные 0', 'Сданных работ пока нет'],
    ['en', 'To do 0', 'No assignments to submit or revise', 'Submitted 0', 'No submitted assignments yet'],
    ['ua', 'Треба зробити 0', 'Немає завдань до здачі чи на доопрацюванні', 'Здані 0', 'Зданих робіт поки немає'],
  ] as const)('shows distinct empty assignment tabs in %s', (lang, plannedTab, plannedEmpty, submittedTab, submittedEmpty) => {
    render(<DashboardGrades lang={lang} ratingAverage={0} totalEarned={0} itemsByType={{ homework: [], practice: [], checkpoint: [], grammar: [], listening: [] }} onOpenItem={() => {}} />);
    fireEvent.click(screen.getByRole('tab', { name: plannedTab }));
    expect(screen.getByText(plannedEmpty)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: submittedTab }));
    expect(screen.getByText(submittedEmpty)).toBeInTheDocument();
  });

  it('switches tabs with arrow keys and keeps focus on the selected tab', () => {
    render(<DashboardGrades lang="en" ratingAverage={4} totalEarned={10} itemsByType={itemsByType} onOpenItem={() => {}} />);
    const grades = screen.getByRole('tab', { name: 'All grades 1' });
    grades.focus();
    fireEvent.keyDown(grades, { key: 'ArrowRight' });
    const all = screen.getByRole('tab', { name: 'All assignments 3' });
    expect(all).toHaveFocus();
    fireEvent.keyDown(all, { key: 'ArrowRight' });
    const planned = screen.getByRole('tab', { name: 'To do 2' });
    expect(planned).toHaveFocus();
    expect(planned).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(planned, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Submitted 1' })).toHaveFocus();
    expect(screen.getByText('At the zoo')).toBeInTheDocument();
  });

  it('does not mark a date-only deadline overdue before the end of that day', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 2, 12));
    render(<DashboardGrades lang="en" ratingAverage={0} totalEarned={0} itemsByType={{ ...itemsByType, homework: [item({ title: 'Due today', dueDate: '2026-11-02' })] }} onOpenItem={() => {}} />);
    fireEvent.click(screen.getByRole('tab', { name: 'To do 2' }));
    expect(screen.getAllByText('Awaiting submission')).toHaveLength(2);
    expect(screen.queryByText('Past due')).not.toBeInTheDocument();
  });

});
