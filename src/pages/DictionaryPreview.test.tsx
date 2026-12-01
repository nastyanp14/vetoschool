import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DictionaryPreview from './DictionaryPreview';
import { loadDictionary } from '../lib/dictionary';
import { loadReviewProgress } from '../lib/dailyReview';
vi.mock('../lib/dictionary', async original => ({ ...await original<typeof import('../lib/dictionary')>(), loadDictionary: vi.fn() }));
vi.mock('../lib/dailyReview', async original => ({ ...await original<typeof import('../lib/dailyReview')>(), loadReviewProgress: vi.fn() }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe('Merged public dictionary demo', () => {
  it('preserves all four sample learning stages without loading student data', async () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() });
    render(<DictionaryPreview />);
    const cards = await screen.findAllByTestId('dictionary-word-card');
    expect(cards).toHaveLength(4);
    for (const [index, label] of ['Новое', 'Изучаю', 'Закрепляю', 'Выучено'].entries()) expect(within(cards[index]).getByText(label)).toBeInTheDocument();
    expect(loadDictionary).not.toHaveBeenCalled(); expect(loadReviewProgress).not.toHaveBeenCalled();
  });
});
