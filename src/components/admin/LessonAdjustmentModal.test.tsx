import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import LessonAdjustmentModal from './LessonAdjustmentModal';

afterEach(cleanup);

function setup(busy = false) {
  const onCancel = vi.fn();
  const onConfirm = vi.fn();
  function Example() {
    const [lessons, setLessons] = useState('0');
    const [reason, setReason] = useState('');
    return <LessonAdjustmentModal lang="ru" student={{ name: 'Test Student', lessonsRemaining: 0 }} lessons={lessons} reason={reason} busy={busy} onLessonsChange={setLessons} onReasonChange={setReason} onCancel={onCancel} onConfirm={() => onConfirm({ lessons, reason })} />;
  }
  render(<Example />);
  return { onCancel, onConfirm };
}

describe('LessonAdjustmentModal', () => {
  it('supports buttons and direct numeric entry within the existing balance limits', () => {
    setup();
    const input = screen.getByRole('spinbutton', { name: 'Новый остаток уроков' });
    const minus = screen.getByRole('button', { name: 'Уменьшить на один урок' });
    const plus = screen.getByRole('button', { name: 'Добавить один урок' });
    expect(minus).toBeDisabled();
    fireEvent.click(plus);
    expect(input).toHaveValue(1);
    fireEvent.click(minus);
    expect(input).toHaveValue(0);
    fireEvent.change(input, { target: { value: '1000' } });
    expect(plus).toBeDisabled();
    fireEvent.click(minus);
    expect(input).toHaveValue(999);
  });

  it('submits the entered balance and reason only on confirmation', () => {
    const { onConfirm } = setup();
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '12' } });
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Перенос оплаченных уроков' } });
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Подтвердить' }));
    expect(onConfirm).toHaveBeenCalledWith({ lessons: '12', reason: 'Перенос оплаченных уроков' });
  });

  it('cancels without submitting', () => {
    const { onCancel, onConfirm } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Отмена' }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('blocks edits, repeat confirmation and Escape while saving', () => {
    const { onCancel, onConfirm } = setup(true);
    expect(screen.getByRole('spinbutton')).toBeDisabled();
    expect(screen.getByRole('textbox')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Отмена' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Сохранение…' })).toBeDisabled();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onCancel).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
