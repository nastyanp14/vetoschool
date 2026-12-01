import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TheoryLessonEditor from './TheoryLessonEditor';
import { createTheoryBlock, emptyTheoryContent, type TheoryContent } from '../lib/theory';
import type { InteractiveTask } from '../lib/workbooks';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: vi.fn() } } }));

afterEach(cleanup);

const choices = [
  { name: 'Новые слова', type: 'vocabulary', expected: { items: [{ word: 'Apple' }, { word: 'Flower' }, { word: 'Sun' }] } },
  { name: 'Грамматика', type: 'grammar', expected: { rows: [['I am …', 'I am happy.', 'Я счастлив(а).'], ['You are …', 'You are kind.', 'Ты добрый/добрая.']] } },
  { name: 'Буквы и цифры', type: 'vocabulary', expected: { title: 'Буквы и цифры', items: [{ word: 'A' }, { word: 'One' }] } },
  { name: 'Текст и списки', type: 'text', expected: { style: 'paragraph' } },
  { name: 'Грамматическая таблица', type: 'grammar', expected: { rows: [['', '', '']] } },
  { name: 'Изображение', type: 'image', expected: { image: '' } },
  { name: 'Аудио', type: 'audio', expected: { audio: '' } },
  { name: 'Правило', type: 'rule', expected: { accent: 'pink' } },
  { name: 'Примеры предложений', type: 'examples', expected: { items: [{ sentence: '' }] } },
];

describe('All theory builder choices', () => {
  it.each(choices)('$name creates only its selected block in an empty lesson', async ({ name, type, expected }) => {
    const onCreate = vi.fn(async (_content: TheoryContent) => {});
    render(<TheoryLessonEditor lessonTitle="Words" onCreate={onCreate} onSave={vi.fn()} lang="ru" />);

    fireEvent.click(screen.getByRole('button', { name, exact: true }));
    expect(screen.getAllByRole('article')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить теорию' }));

    await waitFor(() => expect(onCreate).toHaveBeenCalledOnce());
    const saved = onCreate.mock.calls[0][0];
    expect(saved.blocks.map(block => block.type)).toEqual([type]);
    expect(saved.blocks[0]).toMatchObject(expected);
  });

  it.each(choices)('$name adds one independent block per click and preserves existing content', async ({ name, type }) => {
    const existing = [createTheoryBlock('text'), createTheoryBlock('audio')];
    const content = { ...emptyTheoryContent('Words'), eyebrow: 'Existing eyebrow', subtitle: 'Existing intro', planSteps: ['Existing step'], tipBody: 'Existing tip', blocks: existing };
    const task = { id: 'theory-1', lesson_id: 'lesson-1', payload_json: content } as unknown as InteractiveTask;
    const onSave = vi.fn(async (_content: TheoryContent) => {});
    render(<TheoryLessonEditor lessonTitle="Words" task={task} onCreate={vi.fn()} onSave={onSave} lang="ru" />);

    fireEvent.click(screen.getByRole('button', { name, exact: true }));
    expect(screen.getAllByRole('article')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name, exact: true }));
    expect(screen.getAllByRole('article')).toHaveLength(4);
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить теорию' }));

    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    const saved = onSave.mock.calls[0][0];
    expect(saved.blocks.map(block => block.type)).toEqual(['text', 'audio', type, type]);
    expect(saved).toEqual({ ...content, blocks: [...existing, ...saved.blocks.slice(2)] });
    expect(new Set(saved.blocks.map(block => block.id)).size).toBe(4);
  });
});
