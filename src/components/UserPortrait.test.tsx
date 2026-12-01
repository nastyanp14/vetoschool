import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UserPortrait } from './UserPortrait';
import { TeacherAvatar } from './teacher/TeacherAvatar';

const state = vi.hoisted(() => ({ resolved: null as string | null }));
vi.mock('@/lib/avatarUrl', () => ({ useAvatarUrl: () => state.resolved }));
afterEach(() => { cleanup(); state.resolved = null; });

describe('shared user portraits', () => {
  it.each(['Veronika Ivanishcheva', '  Veronika Ivanishcheva  '])('uses the cabinet’s single first initial for %s', name => {
    render(<UserPortrait name={name} label="Profile" />);
    expect(screen.getByRole('img', { name: 'Profile' })).toHaveTextContent(/^V$/);
  });

  it('renders a student’s equipped avatar in a teacher card and handles unequipping', () => {
    const view = render(<TeacherAvatar name="Nastya" avatarId="l-princess" />);
    expect(view.container.querySelector('img')).toHaveAttribute('src', '/shop/avatars-round/avatar-22.png');
    view.rerender(<TeacherAvatar name="Nastya" avatarId={null} />);
    expect(view.container.querySelector('img')).toBeNull();
    expect(view.container).toHaveTextContent(/^N$/);
  });

  it('shows signed teacher photos, falls back on image errors, and retries a changed photo', () => {
    state.resolved = 'https://storage.example/signed-photo';
    const view = render(<UserPortrait src="private/photo" name="Анастасия Ветощук" label="Teacher" />);
    const photo = screen.getByRole('img', { name: 'Teacher' });
    expect(photo).toHaveAttribute('data-photo', 'true');
    fireEvent.error(photo);
    expect(screen.getByRole('img', { name: 'Teacher' })).toHaveTextContent(/^А$/);
    state.resolved = 'https://storage.example/new-photo';
    view.rerender(<UserPortrait src="private/new-photo" name="Анастасия Ветощук" label="Teacher" />);
    expect(screen.getByRole('img', { name: 'Teacher' })).toHaveAttribute('src', state.resolved);
  });

  it('uses a safe fallback for empty names and broken shop images', () => {
    const view = render(<UserPortrait name=" " label="Profile" />);
    expect(screen.getByRole('img', { name: 'Profile' })).toHaveTextContent(/^V$/);
    view.rerender(<UserPortrait name="Nastya" avatarId="l-princess" label="Profile" />);
    fireEvent.error(screen.getByRole('img', { name: 'Profile' }));
    expect(screen.getByRole('img', { name: 'Profile' })).toHaveTextContent(/^N$/);
  });
});
