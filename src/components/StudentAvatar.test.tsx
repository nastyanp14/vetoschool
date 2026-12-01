import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import StudentAvatar from './StudentAvatar';

afterEach(cleanup);

describe('StudentAvatar', () => {
  it('opens the equipped avatar and restores focus after Escape', async () => {
    render(<StudentAvatar name="Nastya" lang="ru" avatar={{ id: 'owl', imageSrc: '/owl.png', emoji: '🦉', name: 'Owl', rarity: 'epic', cost: 60 }} />);
    const trigger = screen.getByRole('button', { name: 'Посмотреть аватарку' });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Моя аватарка' });
    expect(within(dialog).getByRole('img')).toHaveAttribute('src', '/owl.png');
    expect(dialog).toHaveAccessibleDescription('Nastya');
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('closes the preview before opening the shop', async () => {
    const onChoose = vi.fn();
    render(<StudentAvatar name="Nastya" lang="en" onChoose={onChoose} />);
    fireEvent.click(screen.getByRole('button', { name: 'View avatar' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('N');
    fireEvent.click(screen.getByRole('button', { name: 'Choose an avatar' }));
    expect(onChoose).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('supports Ukrainian labels and viewing without shop access', async () => {
    render(<StudentAvatar name="Оля" lang="ua" />);
    fireEvent.click(screen.getByRole('button', { name: 'Переглянути аватарку' }));
    const dialog = screen.getByRole('dialog', { name: 'Моя аватарка' });
    expect(within(dialog).queryByRole('button', { name: 'Обрати аватарку' })).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getAllByRole('button', { name: 'Закрити' })[1]);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
