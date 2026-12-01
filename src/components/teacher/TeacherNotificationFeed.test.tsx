import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import TeacherNotificationFeed from './TeacherNotificationFeed';
import type { TeacherNotification } from '@/lib/teacherNotificationTypes';

const work: TeacherNotification = { id: 'w1', homeworkId: 'h1', type: 'Homework received', kind: 'homework', text: 'Practice 3', studentName: 'Nastya', date: '2026-11-04T14:30:00Z', read: false, relatedSection: 'homework' };
const test: TeacherNotification = { ...work, id: 't1', text: 'Unit Checkpoint', type: 'Interactive test completed', kind: 'grade', scorePercent: 0, read: true };
const school: TeacherNotification = { ...work, id: 's1', homeworkId: undefined, type: 'Admin message', kind: 'school', text: 'Welcome', detail: 'School news', relatedSection: 'notifications', read: true };

describe('teacher notifications', () => {
  it('shows all notification types together without a feed heading, search or category filters', () => {
    render(<TeacherNotificationFeed notifications={[work, test, school]} lang="ru" onRead={vi.fn()} onOpen={vi.fn()} />);
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(screen.getByText('School news')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Лента событий' })).not.toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Все события|От школы|Работы учеников/ })).not.toBeInTheDocument();
  });
  it('passes the exact work to its action and displays a zero percent score', () => {
    const onOpen = vi.fn();
    render(<TeacherNotificationFeed notifications={[work, test]} lang="ru" onRead={vi.fn()} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button', { name: 'Проверить работу' }));
    expect(onOpen).toHaveBeenCalledWith(work);
    expect(screen.getByText('0%')).toBeInTheDocument();
  });
  it('only marks unread events and does not imply that a read work is reviewed', async () => {
    const onRead = vi.fn();
    render(<TeacherNotificationFeed notifications={[work, test]} lang="en" onRead={onRead} onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Read all' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Read all' })).not.toBeDisabled());
    expect(onRead).toHaveBeenCalledTimes(1);
    expect(onRead).toHaveBeenCalledWith(work);
    const readEvent = screen.getByRole('article', { name: /Interactive test/ });
    expect(within(readEvent).getByText('Read')).toBeInTheDocument();
    expect(within(readEvent).queryByRole('button', { name: /Mark as read/ })).not.toBeInTheDocument();
  });
  it('handles an empty inbox, a loading failure and an inbox with all notifications read', () => {
    const props = { lang: 'ua' as const, onRead: vi.fn(), onOpen: vi.fn() };
    const { rerender } = render(<TeacherNotificationFeed {...props} notifications={[]} loadError />);
    expect(screen.getByText('Тут з’являться сповіщення')).toBeInTheDocument();
    expect(screen.getByText(/Не вдалося оновити/)).toBeInTheDocument();
    rerender(<TeacherNotificationFeed {...props} notifications={[test]} />);
    expect(screen.getByRole('article')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Прочитати всі' })).not.toBeInTheDocument();
  });
});
