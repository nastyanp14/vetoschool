import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BonusStarsForm from './BonusStarsForm';

afterEach(cleanup);
function setup(onGrant = vi.fn().mockResolvedValue(43)) {
  const onBalanceChange = vi.fn();
  render(<BonusStarsForm lang="ru" balance={33} loading={false} onGrant={onGrant} onBalanceChange={onBalanceChange} />);
  return { onGrant, onBalanceChange };
}

describe('BonusStarsForm', () => {
  it.each(['0', '-1', '501', '1.5', ''])('rejects invalid amounts (%s)', value => {
    const { onGrant } = setup();
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value } });
    expect(screen.getByRole('button', { name: 'Начислить' })).toBeDisabled();
    fireEvent.submit(screen.getByRole('spinbutton').closest('form')!);
    expect(onGrant).not.toHaveBeenCalled();
  });
  it('previews a preset and submits it only once while waiting', async () => {
    let finish!: (value: number) => void;
    const { onGrant, onBalanceChange } = setup(vi.fn().mockImplementation(() => new Promise<number>(resolve => { finish = resolve; })));
    fireEvent.click(screen.getByRole('button', { name: '10 ★' }));
    expect(screen.getByRole('spinbutton')).toHaveValue(10);
    expect(screen.getByText('Баланс после начисления')).toHaveTextContent('33 → 43 ★');
    const form = screen.getByRole('spinbutton').closest('form')!;
    fireEvent.submit(form); fireEvent.submit(form);
    expect(onGrant).toHaveBeenCalledTimes(1);
    expect(onGrant).toHaveBeenCalledWith(10);
    expect(screen.getByRole('spinbutton')).toBeDisabled();
    finish(43);
    await waitFor(() => expect(onBalanceChange).toHaveBeenCalledWith(43));
    expect(await screen.findByRole('status')).toHaveTextContent('Начислено: 10 ★');
  });
  it('shows a failure without increasing the displayed balance', async () => {
    const { onBalanceChange } = setup(vi.fn().mockRejectedValue(new Error('denied')));
    fireEvent.click(screen.getByRole('button', { name: 'Начислить' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось начислить');
    expect(onBalanceChange).not.toHaveBeenCalled();
    expect(screen.getByRole('spinbutton')).toHaveValue(5);
  });
});
