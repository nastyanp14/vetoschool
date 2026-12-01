import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from '@/integrations/supabase/client';
import TheoryLessonEditor from './TheoryLessonEditor';
import type { InteractiveTask } from '../lib/workbooks';
import type { TheoryContent, TheoryVocabularyBlock, TheoryVocabularyItem } from '../lib/theory';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: vi.fn() } } }));
vi.mock('./WorkbookEmojiPicker', () => ({ default: ({ onSelect }: { onSelect: (emoji: string) => void }) => <button type="button" onClick={() => onSelect('🧑🏽‍🚀')}>Космонавт</button> }));

const originalScrollIntoView = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
beforeAll(() => Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() }));
afterAll(() => {
  if (originalScrollIntoView) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', originalScrollIntoView);
  else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
});

const dictionary = [
  'apple\t/ˈæpəɫ/',
  'banana\t/bəˈnænə/',
  'family\t/ˈfæməɫi/, /ˈfæmɫi/',
].join('\n');

function vocabularyItem(overrides: Partial<TheoryVocabularyItem> = {}): TheoryVocabularyItem {
  return { id: 'word-1', emoji: '🍎', word: '', transcription: '', translation: '', ...overrides };
}

function contentWith(items: TheoryVocabularyItem[], translationLanguage?: 'ru' | 'uk' | 'cs'): TheoryContent {
  const block: TheoryVocabularyBlock = { id: 'vocabulary-1', type: 'vocabulary', title: 'New words', items, translationLanguage };
  return { eyebrow: '', title: 'Words', subtitle: '', blocks: [block] };
}

function theoryTask(content: TheoryContent): InteractiveTask {
  return { id: 'theory-1', lesson_id: 'lesson-1', mechanic_type: 'theory', order: 1, payload_json: content } as unknown as InteractiveTask;
}

function renderEditor(initialItems: TheoryVocabularyItem[], translationLanguage?: 'ru' | 'uk' | 'cs') {
  const onSave = vi.fn(async (_content: TheoryContent) => {});
  const onCreate = vi.fn(async (_content: TheoryContent) => {});
  const task = theoryTask(contentWith(initialItems, translationLanguage));
  const view = render(<TheoryLessonEditor lessonTitle="Words" task={task} onCreate={onCreate} onSave={onSave} lang="ru" />);
  return { ...view, onSave, task };
}

beforeEach(() => {
  vi.mocked(supabase.functions.invoke).mockClear();
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, text: async () => dictionary })));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('Vocabulary editor American IPA', () => {
  it('chooses and saves a complete emoji for only the selected vocabulary card', async () => {
    const { onSave } = renderEditor([vocabularyItem(), vocabularyItem({ id: 'word-2', emoji: '🌸' })]);
    const triggers = screen.getAllByRole('button', { name: 'Эмодзи' });
    fireEvent.click(triggers[1]);
    fireEvent.click(await screen.findByRole('button', { name: 'Космонавт' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Эмодзи' })).not.toBeInTheDocument());
    expect(triggers[0]).toHaveTextContent('🍎');
    expect(triggers[1]).toHaveTextContent('🧑🏽‍🚀');
    expect(triggers[1]).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Сохранить теорию' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    const saved = onSave.mock.calls[0][0];
    if (saved.blocks[0].type !== 'vocabulary') throw new Error('Expected a vocabulary block');
    expect(saved.blocks[0].items.map(item => item.emoji)).toEqual(['🍎', '🧑🏽‍🚀']);
  });

  it('closes the emoji catalog with Escape without changing the card', async () => {
    renderEditor([vocabularyItem()]);
    const trigger = screen.getByRole('button', { name: 'Эмодзи' });
    fireEvent.click(trigger);
    const picker = await screen.findByRole('dialog', { name: 'Эмодзи' });
    fireEvent.keyDown(picker, { key: 'Escape' });
    await waitFor(() => expect(picker).not.toBeInTheDocument());
    expect(trigger).toHaveTextContent('🍎');
    expect(trigger).toHaveFocus();
  });

  it('keeps a manual edit made while an explicit dictionary lookup is still pending', async () => {
    let finishFetch!: (response: { ok: boolean; status: number; text: () => Promise<string> }) => void;
    vi.stubGlobal('fetch', vi.fn(() => new Promise(resolve => { finishFetch = resolve; })));
    renderEditor([vocabularyItem({ word: 'banana' })]);

    fireEvent.click(screen.getByRole('button', { name: 'Автозаполнить IPA' }));
    const transcription = screen.getByPlaceholderText('Транскрипция: [ˈflaʊə]');
    fireEvent.change(transcription, { target: { value: '/typed-while-loading/' } });
    finishFetch({ ok: true, status: 200, text: async () => dictionary });

    await waitFor(() => expect(transcription).toHaveValue('/typed-while-loading/'));
  });

  it('fills multiple words case-insensitively, saves them, and restores them when reopened', async () => {
    const { onSave, unmount } = renderEditor([vocabularyItem()]);
    const wordInputs = screen.getAllByPlaceholderText('Слово: flower');

    fireEvent.change(wordInputs[0], { target: { value: 'APPLE' } });
    fireEvent.blur(wordInputs[0]);
    await waitFor(() => expect(screen.getAllByPlaceholderText('Транскрипция: [ˈflaʊə]')[0]).toHaveValue('/ˈæpəɫ/'));

    fireEvent.click(screen.getByRole('button', { name: 'Добавить слово' }));
    const addedWord = screen.getAllByPlaceholderText('Слово: flower')[1];
    fireEvent.change(addedWord, { target: { value: 'banana' } });
    fireEvent.blur(addedWord);
    await waitFor(() => expect(screen.getAllByPlaceholderText('Транскрипция: [ˈflaʊə]')[1]).toHaveValue('/bəˈnænə/'));

    fireEvent.click(screen.getByRole('button', { name: 'Сохранить теорию' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    const saved = onSave.mock.calls[0][0];
    expect(saved.blocks[0].type).toBe('vocabulary');
    if (saved.blocks[0].type !== 'vocabulary') throw new Error('Expected a vocabulary block');
    expect(saved.blocks[0].items.map(item => item.transcription)).toEqual(['/ˈæpəɫ/', '/bəˈnænə/']);

    unmount();
    render(<TheoryLessonEditor lessonTitle="Words" task={theoryTask(saved)} onCreate={vi.fn(async () => {})} onSave={vi.fn(async () => {})} lang="ru" />);
    await waitFor(() => expect(screen.getAllByPlaceholderText('Транскрипция: [ˈflaʊə]')[0]).toHaveValue('/ˈæpəɫ/'));
    expect(screen.getAllByPlaceholderText('Транскрипция: [ˈflaʊə]')[1]).toHaveValue('/bəˈnænə/');
  });

  it('offers multiple pronunciations and saves the selected variant', async () => {
    const { onSave } = renderEditor([vocabularyItem()]);
    const word = screen.getByPlaceholderText('Слово: flower');
    fireEvent.change(word, { target: { value: 'family' } });
    fireEvent.blur(word);

    const variants = await screen.findByRole('combobox', { name: 'Вариант произношения' });
    fireEvent.keyDown(variants, { key: 'ArrowDown' });
    const alternative = await screen.findByRole('option', { name: '/ˈfæmɫi/' });
    expect(screen.getAllByRole('option')).toHaveLength(2);
    fireEvent.keyDown(alternative, { key: 'Enter' });
    expect(screen.getByPlaceholderText('Транскрипция: [ˈflaʊə]')).toHaveValue('/ˈfæmɫi/');

    fireEvent.click(screen.getByRole('button', { name: 'Сохранить теорию' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    const saved = onSave.mock.calls[0][0];
    if (saved.blocks[0].type !== 'vocabulary') throw new Error('Expected a vocabulary block');
    expect(saved.blocks[0].items[0].transcription).toBe('/ˈfæmɫi/');
  });

  it('updates an automatically filled transcription when its word changes', async () => {
    renderEditor([vocabularyItem({ word: 'apple' })]);
    const word = screen.getByPlaceholderText('Слово: flower');
    const transcription = screen.getByPlaceholderText('Транскрипция: [ˈflaʊə]');
    fireEvent.blur(word);
    await waitFor(() => expect(transcription).toHaveValue('/ˈæpəɫ/'));

    fireEvent.change(word, { target: { value: 'banana' } });
    fireEvent.blur(word);
    await waitFor(() => expect(transcription).toHaveValue('/bəˈnænə/'));
  });

  it('does not replace a manual transcription when the English word changes', async () => {
    renderEditor([vocabularyItem({ word: 'apple', transcription: '/my-own-ipa/', transcriptionSource: 'manual' })]);
    const word = screen.getByPlaceholderText('Слово: flower');
    fireEvent.change(word, { target: { value: 'banana' } });
    fireEvent.blur(word);
    await waitFor(() => expect(screen.getByPlaceholderText('Транскрипция: [ˈflaʊə]')).toHaveValue('/my-own-ipa/'));
  });

  it('keeps unknown words editable and never invents a pronunciation', async () => {
    const { onSave } = renderEditor([vocabularyItem()]);
    const word = screen.getByPlaceholderText('Слово: flower');
    fireEvent.change(word, { target: { value: 'unlistedword' } });
    fireEvent.blur(word);

    expect(await screen.findByText('Слово не найдено в словаре. Транскрипцию можно ввести вручную.')).toBeVisible();
    const transcription = screen.getByPlaceholderText('Транскрипция: [ˈflaʊə]');
    expect(transcription).toBeEnabled();
    fireEvent.change(transcription, { target: { value: '/manual-entry/' } });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить теорию' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    const saved = onSave.mock.calls[0][0];
    if (saved.blocks[0].type !== 'vocabulary') throw new Error('Expected a vocabulary block');
    expect(saved.blocks[0].items[0].transcription).toBe('/manual-entry/');
    expect(saved.blocks[0].items[0].transcriptionSource).toBe('manual');
  });
});

describe('Vocabulary editor manual translations', () => {
  it('preserves a saved automatic translation when the word changes without requesting translations', async () => {
    renderEditor([vocabularyItem({ word: 'apple', translation: 'яблоко', translationSource: 'auto', translationLanguage: 'ru', translationWord: 'apple' })], 'ru');
    expect(screen.queryByText('Язык перевода')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Перевести автоматически' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText('Слово: flower'), { target: { value: 'banana' } });
    await new Promise(resolve => setTimeout(resolve, 600));
    expect(screen.getByPlaceholderText('Перевод: цветок')).toHaveValue('яблоко');
    expect(supabase.functions.invoke).not.toHaveBeenCalled();
  });

  it('saves manual translations and restores them when reopened', async () => {
    const { onSave, unmount } = renderEditor([vocabularyItem({ word: 'apple' })]);
    fireEvent.change(screen.getByPlaceholderText('Перевод: цветок'), { target: { value: 'ручной перевод' } });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить теорию' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    const saved = onSave.mock.calls[0][0];
    if (saved.blocks[0].type !== 'vocabulary') throw new Error('Expected vocabulary block');
    expect(saved.blocks[0].items[0]).toMatchObject({ translation: 'ручной перевод', translationSource: 'manual' });
    unmount();
    render(<TheoryLessonEditor lessonTitle="Words" task={theoryTask(saved)} onCreate={vi.fn(async () => {})} onSave={vi.fn(async () => {})} lang="ru" />);
    expect(screen.getByPlaceholderText('Перевод: цветок')).toHaveValue('ручной перевод');
    expect(supabase.functions.invoke).not.toHaveBeenCalled();
  });
});
