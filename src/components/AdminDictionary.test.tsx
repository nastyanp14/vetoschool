import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/lib/auth';
import { addDictWords, loadDictionary } from '@/lib/dictionary';
import AdminDictionary from './AdminDictionary';

vi.mock('@/lib/dictionary', () => ({ loadDictionary: vi.fn(), addDictWords: vi.fn(), deleteDictWord: vi.fn() }));
vi.mock('@/lib/workbooks', () => ({ signedUrlFor: vi.fn(), uploadWorkbookAsset: vi.fn() }));
vi.mock('@/lib/cardAudio', () => ({ deleteDictionaryWordAudio: vi.fn() }));
vi.mock('./WorkbookAssetImage', () => ({ WorkbookAssetImage: () => null }));
afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(loadDictionary).mockResolvedValue([
    { id: 'word-1', userId: 'one', word: 'Cat', translation: 'Кошка', lesson: '', category: '', emoji: '🐱', audioUrl: 'audio.mp3' },
    { id: 'word-2', userId: 'one', word: 'Dog', translation: 'Собака', lesson: '', category: '', emoji: '🐶' },
  ]);
});
const users = [
  { id: 'one', role: 'student', name: 'Anna', email: 'anna@example.com' },
  { id: 'two', role: 'student', name: 'Boris', email: 'boris@example.com' },
] as User[];

describe('AdminDictionary', () => {
  it('keeps uploaded audio controls and offers no generation buttons', async () => {
    render(<AdminDictionary userId="one" users={users} lang="ru" />);
    expect(await screen.findByText('Cat')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /генерировать/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Аудио прикреплено: Cat' })).toBeInTheDocument();
    expect(screen.getByText('Загрузить аудио')).toBeInTheDocument();
  });
  it('preserves recipient selection when searching and adds only to selected students', async () => {
    vi.mocked(addDictWords).mockResolvedValue([{ id: 'new', userId: 'two', word: 'Cow', translation: 'Корова', lesson: '', category: '', emoji: '✨' }]);
    render(<AdminDictionary userId="one" users={users} lang="ru" />);
    await screen.findByText('Cat');
    fireEvent.click(screen.getByRole('button', { name: /Anna/ }));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'boris' } });
    fireEvent.click(screen.getByRole('button', { name: /Boris/ }));
    fireEvent.change(screen.getByLabelText('Слово (English)'), { target: { value: 'Cow' } });
    fireEvent.change(screen.getByLabelText('Перевод'), { target: { value: 'Корова' } });
    fireEvent.click(screen.getByRole('button', { name: 'Добавить слово' }));
    await waitFor(() => expect(addDictWords).toHaveBeenCalledWith(['two'], expect.objectContaining({ word: 'Cow', translation: 'Корова' })));
    expect(await screen.findByRole('status')).toHaveTextContent('Слово добавлено');
  });
});
