import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import StudentAccountMenu from './StudentAccountMenu';

afterEach(cleanup);

function setup() {
  const onLogout = vi.fn();
  render(
    <MemoryRouter>
      <StudentAccountMenu lang="ru" onLogout={onLogout} />
      <Routes>
        <Route path="/" element={null} />
        <Route path="/account/security" element={<h1>Настройки пароля</h1>} />
      </Routes>
    </MemoryRouter>,
  );
  const trigger = screen.getByRole('button', { name: 'Меню профиля' });
  trigger.focus();
  fireEvent.keyDown(trigger, { key: 'Enter' });
  return { onLogout, trigger };
}

describe('StudentAccountMenu', () => {
  it('opens with the keyboard and closes on Escape without logging out', async () => {
    const { onLogout, trigger } = setup();
    const menu = await screen.findByRole('menu');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menuitem', { name: 'Пароль' })).toHaveAttribute('href', '/account/security');
    fireEvent.keyDown(menu, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(onLogout).not.toHaveBeenCalled();
  });

  it('runs logout only when the logout item is selected', async () => {
    const { onLogout } = setup();
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Выйти' }));
    expect(onLogout).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
  });

  it('navigates to password settings and dismisses the menu', async () => {
    const { onLogout } = setup();
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Пароль' }));
    expect(await screen.findByRole('heading', { name: 'Настройки пароля' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(onLogout).not.toHaveBeenCalled();
  });
});
