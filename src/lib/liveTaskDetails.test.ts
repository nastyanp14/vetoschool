import { describe, expect, it } from 'vitest';
import { liveEventDetails, snapshotLiveTaskEvent } from './liveTaskDetails';
import type { LiveEvent } from './live';
import type { InteractiveTask } from './workbooks';

const task = (mechanic: InteractiveTask['mechanic_type'], payload_json: unknown): InteractiveTask => ({ id: 'task', lesson_id: 'lesson', order: 0, mechanic_type: mechanic, payload_json });
const event = (event_type: string, payload_json: unknown): LiveEvent => ({ id: 'event', session_id: 'session', lesson_id: 'lesson', student_id: 'student', actor_user_id: 'student', actor_role: 'student', task_id: 'task', created_at: '2026-11-12T21:00:00Z', event_type, payload_json });
const details = (t: InteractiveTask, type: string, payload: Record<string, unknown>) => liveEventDetails(event(type, snapshotLiveTaskEvent(t, type, payload, 0)), 'ru');
const pairs = [{ left: { text: 'rain' }, right: { text: 'bow' } }, { left: { text: 'sun' }, right: { text: 'shine' } }];

describe('live task content snapshots', () => {
  it.each(['matching', 'word_lego'] as const)('shows the exact wrong and expected %s pair using source IDs, regardless of shuffled display order', mechanic => {
    const result = details(task(mechanic, { pairs }), 'answer_wrong', { left: 0, right: 1, expected: 0 });
    expect(result.title).toContain('Задание 1');
    expect(result.rows.map(row => [row.label, row.value])).toEqual([['Соединил', 'rain → shine'], ['Правильно', 'rain → bow']]);
  });

  it('keeps successful connections and selected card text after task content changes', () => {
    const t = task('word_lego', { pairs: structuredClone(pairs) });
    const saved = snapshotLiveTaskEvent(t, 'answer_correct', { left: 1, right: 1 }, 2);
    t.payload_json.pairs[1].right.text = 'changed later';
    expect(liveEventDetails(event('answer_correct', saved), 'ru').rows[0].value).toBe('sun → shine');
    expect(details(t, 'choice_selected', { side: 'left', index: 0 }).rows[0].value).toBe('rain');
  });

  it('keeps image-only cards visible without exposing storage filenames as their names', () => {
    const result = details(task('matching', { pairs: [{ left: { image: 'lesson/cat.png' }, right: { text: 'cat' } }] }), 'answer_correct', { left: 0, right: 0 });
    expect(result.rows[0]).toMatchObject({ value: '#1 → cat', images: ['lesson/cat.png'] });
  });

  it('shows every blank, including empty answers, with individual mistake locations', () => {
    const result = details(task('fill_letters', { text: 'I ___ a ___.' }), 'answer_wrong', { values: ['have', '', 'DOG'], answers: ['have', 'big', 'dog'] });
    expect(result.rows).toMatchObject([
      { label: 'Задание', value: 'I ___ a ___.' },
      { label: 'Пропуск 1', value: 'have', correct: true, expected: '' },
      { label: 'Пропуск 2', value: '(пусто)', correct: false, expected: 'Правильно: big' },
      { label: 'Пропуск 3', value: 'DOG', correct: true, expected: '' },
    ]);
  });

  it('identifies the selected odd-one-out option and the correct option', () => {
    const result = details(task('odd_one_out', { items: [{ text: 'cat' }, { text: 'apple', is_odd: true }] }), 'answer_wrong', { index: 0 });
    expect(result.rows.map(row => row.value)).toEqual(['cat', 'apple']);
  });

  it('shows a dragged card and both category destinations, including image-only items', () => {
    const result = details(task('category_sorting', { categories: [{ name: 'Animals', items: [{ image: 'cat.png', text: 'cat' }] }, { name: 'Food', items: [] }] }), 'answer_wrong', { itemId: '0-0', category: 'Food', expected: 'Animals' });
    expect(result.rows.map(row => row.value)).toEqual(['cat → Food', 'cat → Animals']);
    expect(result.rows[0].images).toEqual(['cat.png']);
  });

  it('uses the same filtered statement indices as the child task and localises false answers', () => {
    const t = task('true_false', { statements: [{ text: '' }, { text: 'Cats can fly.', is_true: false }] });
    const saved = snapshotLiveTaskEvent(t, 'answer_wrong', { index: 0, answer: true, expected: false }, 0);
    for (const [lang, answer, expected] of [['ru', 'Правда', 'Неправда'], ['en', 'True', 'False'], ['ua', 'Правда', 'Неправда']] as const) {
      const result = liveEventDetails(event('answer_wrong', saved), lang);
      expect(result.rows.map(row => row.value)).toEqual(['Cats can fly.', answer, expected]);
    }
  });

  it('shows the item removed from a basket and its updated contents and total', () => {
    const result = details(task('mini_shop', { items: [{ name: '' }, { name: 'Apple', price: 3 }, { name: 'Milk', price: 5 }] }), 'choice_selected', { index: 0, action: 'removed', items: [1], total: 5, target: 8 });
    expect(result.rows.map(row => [row.label, row.value])).toEqual([['Убрал', 'Apple (3)'], ['В корзине', 'Milk'], ['Сумма', '5'], ['Нужно набрать', '8']]);
  });

  it.each([
    ['anagram_unscramble', { answer: 'cat' }, { letter: 'c', built: 'c' }, 'choice_selected', ['c', 'c']],
    ['anagram_unscramble', { answer: 'cat' }, { answer: 'cta', expected: 'cat' }, 'answer_wrong', ['cta', 'cat']],
    ['cipher_decoder', {}, { answer: 'SUN', expected: 'SON' }, 'answer_wrong', ['SUN', 'SON']],
    ['word_search', {}, { answer: 'CTA', expected: ['CAT', 'DOG'] }, 'answer_wrong', ['CTA', 'CAT, DOG']],
    ['word_search', {}, { word: 'CAT' }, 'answer_correct', ['CAT']],
    ['speaking_practice', { prompt: 'Say hello' }, { transcript: 'yellow', expected: 'hello', score: 60 }, 'answer_wrong', ['Say hello', 'yellow', 'hello', '60%']],
    ['digital_coloring', { regions: [{ id: 'r1', label: 'Roof' }], palette: [{ code: 0, color: 'red' }] }, { region: 'r1', selectedCode: 0, expected: 2 }, 'answer_wrong', ['Roof', '0 (red)', '2']],
    ['connect_dots', {}, { fromOrder: 2, order: 5, expected: 3 }, 'answer_wrong', ['5', '2 → 5', '3']],
    ['spot_and_count', {}, { index: 0, count: 1, x: 20, y: 30 }, 'choice_selected', ['#1', '20%, 30%', '1']],
  ] as const)('displays %s contents', (mechanic, source, payload, type, expected) => {
    expect(details(task(mechanic, source), type, payload).rows.map(row => row.value)).toEqual(expected);
  });

  it('retains readable legacy text events, hints and zero values', () => {
    expect(liveEventDetails(event('answer_wrong', { mechanic: 'category_sorting', item: 'cat', category: 'Food', expected: 'Animals' }), 'ru').rows.map(row => row.value)).toEqual(['cat → Food', 'cat → Animals']);
    expect(liveEventDetails(event('teacher_hint', { message: 'Try the blue card' }), 'en').rows[0].value).toBe('Try the blue card');
    expect(liveEventDetails(event('answer_wrong', { mechanic: 'cipher_decoder', answer: '', expected: 0 }), 'ru').rows.map(row => row.value)).toEqual(['(пусто)', '0']);
  });

  it('preserves the actual letter direction and cell path when a word is found backwards', () => {
    const result = details(task('word_search', {}), 'answer_correct', { answer: 'TAC', word: 'CAT', cells: [{ row: 2, col: 2 }, { row: 2, col: 1 }, { row: 2, col: 0 }] });
    expect(result.rows.map(row => row.value)).toEqual(['TAC', 'CAT', '3, 3 → 3, 2 → 3, 1']);
  });
});
