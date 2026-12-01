import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import FillBlanksEditor from './FillBlanksEditor';

afterEach(cleanup);
function Editor({ initial = { text: 'I am a student. She is happy.', answers: [] as string[] } }) {
  const [payload, setPayload] = useState({ ...initial, hint: 'Keep me' });
  return <><FillBlanksEditor payload={payload} onChange={setPayload} lang="ru" /><output data-testid="payload">{JSON.stringify(payload)}</output></>;
}
const saved = () => JSON.parse(screen.getByTestId('payload').textContent!);
const select = (start: number, end: number) => {
  const text = screen.getByRole('textbox', { name: 'Текст задания' }) as HTMLTextAreaElement;
  text.focus(); text.setSelectionRange(start, end); fireEvent.select(text);
};

describe('Fill blanks authoring', () => {
  it('creates gaps in sentence order regardless of click order and restores words', () => {
    render(<Editor />);
    fireEvent.click(screen.getByRole('button', { name: 'Сделать пропуск: is' }));
    fireEvent.click(screen.getByRole('button', { name: 'Сделать пропуск: am' }));
    expect(saved()).toEqual({ text: 'I ___ a student. She ___ happy.', answers: ['am', 'is'], hint: 'Keep me' });
    expect(screen.getByRole('textbox', { name: 'Ответ 1' })).toHaveValue('am');
    fireEvent.click(screen.getAllByRole('button', { name: 'Убрать пропуск 1' })[0]);
    expect(saved()).toEqual({ text: 'I am a student. She ___ happy.', answers: ['is'], hint: 'Keep me' });
  });

  it('supports letters and phrases without swallowing punctuation or surrounding spaces', () => {
    render(<Editor initial={{ text: 'cat, red fox!', answers: [] }} />);
    expect(screen.getByRole('button', { name: 'Сделать пропуск' })).toBeDisabled();
    select(1, 2);
    fireEvent.click(screen.getByRole('button', { name: 'Сделать пропуск' }));
    expect(saved().text).toBe('c___t, red fox!');
    select(4, 12);
    fireEvent.click(screen.getByRole('button', { name: 'Сделать пропуск' }));
    expect(saved().answers).toEqual(['a', 'red fox']);
    expect(saved().text).toBe('c___t, ___!');
    select(0, 3);
    expect(screen.getByRole('button', { name: 'Сделать пропуск' })).toBeDisabled();
  });

  it('loads existing tasks and keeps answers attached after text and answer edits', () => {
    render(<Editor initial={{ text: 'I ___ a student. She ___ happy.', answers: ['am', 'is'] }} />);
    const text = screen.getByRole('textbox', { name: 'Текст задания' });
    expect(text).toHaveValue('I am a student. She is happy.');
    fireEvent.change(text, { target: { value: 'Hello! I am a student. She is happy.' } });
    expect(saved().answers).toEqual(['am', 'is']);
    fireEvent.change(screen.getByRole('textbox', { name: 'Ответ 1' }), { target: { value: 'was' } });
    expect(text).toHaveValue('Hello! I was a student. She is happy.');
    expect(saved()).toMatchObject({ text: 'Hello! I ___ a student. She ___ happy.', answers: ['was', 'is'] });
    fireEvent.change(text, { target: { value: 'Hello! I was a pupil. She is happy.' } });
    expect(saved().answers).toEqual(['was', 'is']);
    fireEvent.change(text, { target: { value: 'Hello! I was a pupil. She was happy.' } });
    expect(saved().answers).toEqual(['was', 'was']);
    fireEvent.change(text, { target: { value: 'She was happy.' } });
    expect(saved()).toMatchObject({ text: 'She ___ happy.', answers: ['was'] });
  });

  it('repairs missing legacy answers without shifting subsequent gaps', () => {
    render(<Editor initial={{ text: 'I ___ happy. She ___ too.', answers: [] }} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Ответ 1' }), { target: { value: 'am' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Ответ 2' }), { target: { value: 'is' } });
    expect(saved()).toMatchObject({ text: 'I ___ happy. She ___ too.', answers: ['am', 'is'] });
  });
});
