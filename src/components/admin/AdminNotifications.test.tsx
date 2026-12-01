import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/lib/auth';
import { buildAdminNotifications } from '@/lib/adminNotifications';
import AdminNotifications from './AdminNotifications';

vi.mock('@/lib/auth', () => ({ loadAllUsers: vi.fn().mockResolvedValue([]) }));

const student: User = { id: 'student-1', name: 'Anna', email: 'anna@example.com', role: 'student', hasAccess: false,
  accessStatus: 'pending', paymentStatus: 'unpaid', emailConfirmed: true, createdAt: '2026-11-12T12:00:00Z', joinedAt: '2026-11-12' };

beforeEach(() => {
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('admin notifications', () => {
  it('routes access and payment events separately and makes a later failure unread', () => {
    const failed = { ...student, hasAccess: true, accessStatus: 'active' as const, paymentStatus: 'failed' as const, paymentFailedAt: '2026-11-12T15:00:00Z' };
    const original = buildAdminNotifications([failed], 'en', new Set());
    const next = buildAdminNotifications([{ ...failed, paymentFailedAt: '2026-11-13T15:00:00Z' }], 'en', new Set([original[0].id]));
    expect(next[0]).toMatchObject({ target: 'subscriptions', read: false, type: 'Payment failed', topic: 'Anna' });
    expect(buildAdminNotifications([student], 'ua', new Set())[0]).toMatchObject({ target: 'students', type: 'Учень очікує доступу' });
    expect(buildAdminNotifications([{ ...student, hasAccess: true, accessStatus: 'active', paymentStatus: 'paid' }, { ...student, role: 'teacher' }], 'en', new Set())).toEqual([]);
  });

  it('marks all read, persists across reloads and isolates administrators', async () => {
    const props = { adminId: 'admin-1', users: [student], lang: 'en' as const, onOpen: vi.fn() };
    const view = render(<AdminNotifications {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Notifications: unread 1' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Read all' }));
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument();
    view.unmount();
    const remount = render(<AdminNotifications {...props} />);
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument();
    remount.unmount();
    render(<AdminNotifications {...props} adminId="admin-2" />);
    expect(screen.getByRole('button', { name: 'Notifications: unread 1' })).toBeInTheDocument();
  });

  it('clears and restores notifications, then opens the relevant student', async () => {
    const onOpen = vi.fn();
    render(<AdminNotifications adminId="admin-1" users={[student]} lang="ru" onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button', { name: 'Уведомления: непрочитанных 1' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Очистить уведомления' }));
    expect(screen.getByText('Пока всё спокойно')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Отменить' }));
    fireEvent.click(screen.getByRole('button', { name: 'Открыть ученика' }));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ studentId: student.id, target: 'students' }));
    expect(screen.getByRole('button', { name: 'Уведомления' })).toBeInTheDocument();
  });
});
