import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WorkbookBuilder from './WorkbookBuilder';
import * as api from '@/lib/workbooks';
import type { User } from '@/lib/auth';

vi.mock('@/lib/workbooks', () => ({
  listWorkbooks: vi.fn(), listUnits: vi.fn(), listLessons: vi.fn(), listTasks: vi.fn(),
  listWorkbookAssignments: vi.fn(), setWorkbookStudentAssignments: vi.fn(),
  updateWorkbook: vi.fn(), updateUnit: vi.fn(), updateLesson: vi.fn(), updateTaskPayload: vi.fn(),
  createWorkbook: vi.fn(), createUnit: vi.fn(), createLesson: vi.fn(), createTask: vi.fn(),
  deleteWorkbook: vi.fn(), deleteUnit: vi.fn(), deleteLesson: vi.fn(), deleteTask: vi.fn(), uploadWorkbookAsset: vi.fn(),
}));
vi.mock('./WorkbookAssetImage', () => ({ WorkbookAssetImage: () => <span>Image preview</span> }));
vi.mock('./TheoryLessonEditor', () => ({ default: () => <div>Theory editor</div> }));
vi.mock('./WorkbookEmojiPicker', () => ({ default: ({ onSelect }: { onSelect: (emoji: string) => void }) => <button type="button" onClick={() => onSelect('🧑🏽‍🚀')}>Космонавт</button> }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const books = [
  { id: 'book1', title: 'English A', description: null, is_published: false },
  { id: 'book2', title: 'English B', description: null, is_published: true },
];
const unit = { id: 'unit1', workbook_id: 'book1', title: 'Animals', unit_number: 1 };
const lesson = { id: 'lesson1', unit_id: 'unit1', title: 'Animal words', lesson_number: 1, order: 1, type: 'practice' as const, stars_reward: 5 };
const students = [{ id: 'alice', name: 'Alice', email: 'alice@example.test' }, { id: 'bob', name: 'Bob', email: 'bob@example.test' }] as User[];

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.listWorkbooks).mockResolvedValue(books);
  vi.mocked(api.listUnits).mockImplementation(async id => id === 'book1' ? [unit] : []);
  vi.mocked(api.listLessons).mockResolvedValue([lesson]);
  vi.mocked(api.listTasks).mockResolvedValue([{ id: 'task1', lesson_id: lesson.id, mechanic_type: 'anagram_unscramble', order: 1, payload_json: { answer: 'CAT' } }]);
  vi.mocked(api.listWorkbookAssignments).mockResolvedValue([]);
});
afterEach(cleanup);
const openLesson = async () => { const button = await screen.findByRole('button', { name: /01 Animal words/ }); await act(async () => { fireEvent.click(button); }); };
const openTask = async () => fireEvent.click(await screen.findByRole('button', { name: /Задание 1 Собери анаграмму/ }));

describe('Workbook studio workflows', () => {
  describe('unit photos', () => {
    beforeEach(() => {
      const NativeURL = globalThis.URL;
      vi.stubGlobal('URL', class extends NativeURL {
        static createObjectURL = vi.fn(() => 'blob:unit-photo');
        static revokeObjectURL = vi.fn();
      });
    });
    afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
    const choosePhoto = async () => {
      render(<WorkbookBuilder lang="ru" />);
      fireEvent.click(await screen.findByRole('button', { name: 'Добавить юнит' }));
      const dialog = within(screen.getByRole('dialog'));
      fireEvent.change(dialog.getByRole('textbox', { name: 'Название юнита' }), { target: { value: 'Family' } });
      const file = new File(['photo'], 'family.jpg', { type: 'image/jpeg' });
      fireEvent.change(dialog.getByLabelText('Фото юнита'), { target: { files: [file] } });
      expect(await dialog.findByRole('img', { name: 'Фото юнита' })).toHaveAttribute('src', 'blob:unit-photo');
      return { dialog, file };
    };

    it('uploads the photo and creates the unit with its storage path', async () => {
      let finishUpload: (path: string) => void = () => {};
      vi.mocked(api.uploadWorkbookAsset).mockReturnValue(new Promise(resolve => { finishUpload = resolve; }));
      vi.mocked(api.createUnit).mockResolvedValue({ ...unit, id: 'photo-unit', title: 'Family', image_path: 'family.jpg' });
      const { dialog, file } = await choosePhoto();
      fireEvent.click(dialog.getByRole('button', { name: 'Создать' }));
      expect(api.uploadWorkbookAsset).toHaveBeenCalledWith(file);
      expect(dialog.getByRole('button', { name: 'Отмена' })).toBeDisabled();
      expect(api.createUnit).not.toHaveBeenCalled();
      await act(async () => finishUpload('family.jpg'));
      await waitFor(() => expect(api.createUnit).toHaveBeenCalledWith('book1', 'Family', '🏝️', 'family.jpg'));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:unit-photo');
    });

    it('keeps the selected photo after upload failure and allows retry', async () => {
      vi.mocked(api.uploadWorkbookAsset).mockResolvedValueOnce(null).mockResolvedValueOnce('family.jpg');
      vi.mocked(api.createUnit).mockResolvedValue({ ...unit, id: 'photo-unit', title: 'Family', image_path: 'family.jpg' });
      const { dialog } = await choosePhoto();
      fireEvent.click(dialog.getByRole('button', { name: 'Создать' }));
      await waitFor(() => expect(dialog.getByRole('button', { name: 'Создать' })).toBeEnabled());
      expect(api.createUnit).not.toHaveBeenCalled();
      expect(dialog.getByRole('img', { name: 'Фото юнита' })).toBeInTheDocument();
      fireEvent.click(dialog.getByRole('button', { name: 'Создать' }));
      await waitFor(() => expect(api.createUnit).toHaveBeenCalledWith('book1', 'Family', '🏝️', 'family.jpg'));
    });

    it('reuses the uploaded photo when retrying a failed unit save', async () => {
      vi.mocked(api.uploadWorkbookAsset).mockResolvedValue('family.jpg');
      vi.mocked(api.createUnit).mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce({ ...unit, id: 'photo-unit', image_path: 'family.jpg' });
      const { dialog } = await choosePhoto();
      fireEvent.click(dialog.getByRole('button', { name: 'Создать' }));
      await waitFor(() => expect(dialog.getByRole('button', { name: 'Создать' })).toBeEnabled());
      fireEvent.click(dialog.getByRole('button', { name: 'Создать' }));
      await waitFor(() => expect(api.createUnit).toHaveBeenCalledTimes(2));
      expect(api.uploadWorkbookAsset).toHaveBeenCalledTimes(1);
    });

    it('switches back from a photo to the selected emoji', async () => {
      vi.mocked(api.createUnit).mockResolvedValue({ ...unit, id: 'emoji-unit', emoji: '🧑🏽‍🚀' });
      const { dialog } = await choosePhoto();
      fireEvent.click(dialog.getByRole('button', { name: 'Выбрать эмодзи' }));
      fireEvent.click(await dialog.findByRole('button', { name: 'Космонавт' }));
      expect(dialog.queryByRole('img')).not.toBeInTheDocument();
      fireEvent.click(dialog.getByRole('button', { name: 'Создать' }));
      await waitFor(() => expect(api.createUnit).toHaveBeenCalledWith('book1', 'Family', '🧑🏽‍🚀'));
      expect(api.uploadWorkbookAsset).not.toHaveBeenCalled();
    });

    it('rejects non-image and oversized files while preserving the current photo', async () => {
      const { dialog } = await choosePhoto();
      for (const file of [new File(['text'], 'text.txt', { type: 'text/plain' }), new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'large.jpg', { type: 'image/jpeg' })]) {
        fireEvent.change(dialog.getByLabelText('Фото юнита'), { target: { files: [file] } });
        expect(dialog.getByRole('img', { name: 'Фото юнита' })).toHaveAttribute('src', 'blob:unit-photo');
      }
      expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
      expect(api.uploadWorkbookAsset).not.toHaveBeenCalled();
    });
  });

  it('saves the complete selected emoji sequence when creating a unit', async () => {
    vi.mocked(api.createUnit).mockResolvedValue({ ...unit, id: 'new-unit', title: 'Space', emoji: '🧑🏽‍🚀' });
    render(<WorkbookBuilder lang="ru" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Добавить юнит' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
    fireEvent.change(dialog.getByRole('textbox', { name: 'Название юнита' }), { target: { value: ' Space ' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Выбрать эмодзи' }));
    fireEvent.click(await dialog.findByRole('button', { name: 'Космонавт' }));
    expect(dialog.getByRole('button', { name: 'Выбрать эмодзи' })).toHaveTextContent('🧑🏽‍🚀');
    expect(dialog.getByRole('button', { name: 'Выбрать эмодзи' })).toHaveFocus();
    fireEvent.click(dialog.getByRole('button', { name: 'Создать' }));
    await waitFor(() => expect(api.createUnit).toHaveBeenCalledWith('book1', 'Space', '🧑🏽‍🚀'));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('keeps the chosen emoji and title after a failed unit creation and allows retry', async () => {
    vi.mocked(api.createUnit).mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce({ ...unit, id: 'new-unit', title: 'Space', emoji: '🧑🏽‍🚀' });
    render(<WorkbookBuilder lang="ru" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Добавить юнит' }));
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.change(dialog.getByRole('textbox', { name: 'Название юнита' }), { target: { value: 'Space' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Выбрать эмодзи' }));
    fireEvent.click(await dialog.findByRole('button', { name: 'Космонавт' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Создать' }));
    await waitFor(() => expect(dialog.getByRole('button', { name: 'Создать' })).toBeEnabled());
    expect(dialog.getByRole('textbox', { name: 'Название юнита' })).toHaveValue('Space');
    expect(dialog.getByRole('button', { name: 'Выбрать эмодзи' })).toHaveTextContent('🧑🏽‍🚀');
    fireEvent.click(dialog.getByRole('button', { name: 'Создать' }));
    await waitFor(() => expect(api.createUnit).toHaveBeenCalledTimes(2));
    expect(api.createUnit).toHaveBeenLastCalledWith('book1', 'Space', '🧑🏽‍🚀');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('preserves unsaved task content when switching workbook, lesson and content tabs', async () => {
    render(<WorkbookBuilder lang="ru" students={students} />);
    await openLesson(); await openTask();
    fireEvent.change(screen.getByPlaceholderText('ELEPHANT'), { target: { value: 'TIGER' } });
    fireEvent.click(screen.getByRole('button', { name: /01 Animal words/ }));
    await openLesson();
    fireEvent.click(screen.getByRole('button', { name: 'Доступ' }));
    fireEvent.click(screen.getByRole('button', { name: /English B Всем ученикам/ }));
    fireEvent.click(screen.getByRole('button', { name: /English A Выбранным ученикам/ }));
    fireEvent.click(screen.getByRole('button', { name: /Содержание 1/ }));
    expect(screen.getByPlaceholderText('ELEPHANT')).toHaveValue('TIGER');
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(api.updateTaskPayload).toHaveBeenCalledWith('task1', { answer: 'TIGER' }));
  });

  it('keeps student selections through search and only writes access after Save', async () => {
    render(<WorkbookBuilder lang="ru" students={students} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Доступ' }));
    const alice = await screen.findByRole('checkbox', { name: /Alice/ });
    await waitFor(() => expect(alice).toBeEnabled());
    fireEvent.click(alice);
    fireEvent.change(screen.getByRole('searchbox', { name: /Поиск по имени/ }), { target: { value: 'bob' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /Bob/ }));
    expect(api.setWorkbookStudentAssignments).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить доступ' }));
    await waitFor(() => expect(api.setWorkbookStudentAssignments).toHaveBeenCalledWith('book1', ['alice', 'bob']));
    expect(api.updateWorkbook).toHaveBeenCalledWith('book1', { is_published: false });
  });

  it('does not allow saving an empty assignment list while assignments are still loading', async () => {
    vi.mocked(api.listWorkbookAssignments).mockReturnValue(new Promise(() => {}));
    render(<WorkbookBuilder lang="ru" students={students} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Доступ' }));
    expect(screen.getByRole('button', { name: 'Сохранить доступ' })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: /Alice/ })).toBeDisabled();
  });

  it('retains a task draft and allows retry after a failed save', async () => {
    vi.mocked(api.updateTaskPayload).mockRejectedValueOnce(new Error('Offline'));
    render(<WorkbookBuilder />); await openLesson(); await openTask();
    fireEvent.change(screen.getByPlaceholderText('ELEPHANT'), { target: { value: 'DOG' } });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Сохранить' })).toBeEnabled());
    expect(screen.getByPlaceholderText('ELEPHANT')).toHaveValue('DOG');
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(api.updateTaskPayload).toHaveBeenCalledTimes(2));
  });

  it('filters the mechanic catalog and opens a newly created task for editing', async () => {
    vi.mocked(api.createTask).mockResolvedValue({ id: 'task2', lesson_id: lesson.id, mechanic_type: 'word_search', order: 2, payload_json: {} });
    render(<WorkbookBuilder />); await openLesson();
    fireEvent.click(await screen.findByRole('button', { name: 'Добавить задание' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByRole('searchbox'), { target: { value: 'Поиск слов' } });
    expect(within(dialog).queryByRole('button', { name: /Mini-shop/ })).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /Поиск слов Найдите слова/ }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.createTask).toHaveBeenCalledWith(lesson.id, 'word_search', {});
    expect(screen.getByRole('textbox', { name: 'Слово 1' })).toBeVisible();
  });

  it('edits existing search words, adds with Enter and the button, and removes words while preserving the task settings', async () => {
    vi.mocked(api.listTasks).mockResolvedValue([{ id: 'search', lesson_id: lesson.id, mechanic_type: 'word_search', order: 1, payload_json: { words: ['cat', 'sun'], size: 8, hint: 'Animals' } }]);
    render(<WorkbookBuilder />); await openLesson();
    fireEvent.click(await screen.findByRole('button', { name: /Задание 1 Поиск слов/ }));
    expect(screen.getByRole('textbox', { name: 'Слово 1' })).toHaveValue('cat');
    fireEvent.change(screen.getByRole('textbox', { name: 'Слово 2' }), { target: { value: ' dog ' } });
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Слово 2' }), { key: 'Enter' });
    expect(screen.getByRole('textbox', { name: 'Слово 3' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Добавить слово' }));
    expect(screen.queryByRole('textbox', { name: 'Слово 4' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Слово 3' }), { target: { value: 'bird' } });
    fireEvent.click(screen.getByRole('button', { name: 'Удалить слово 1' }));
    expect(screen.getByRole('textbox', { name: 'Слово 1' })).toHaveFocus();
    expect(screen.getByRole('textbox', { name: 'Слово 1' })).toHaveValue(' dog ');
    fireEvent.click(screen.getByRole('button', { name: 'Добавить слово' }));
    expect(screen.getByRole('textbox', { name: 'Слово 3' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(api.updateTaskPayload).toHaveBeenCalledWith('search', { words: ['dog', 'bird'], size: 8, hint: 'Animals' }));
  });

  it('keeps the delete dialog open on failure and never deletes on Cancel', async () => {
    vi.mocked(api.deleteWorkbook).mockRejectedValue(new Error('Offline'));
    render(<WorkbookBuilder />);
    fireEvent.click(await screen.findByRole('button', { name: 'Удалить: English A' }));
    fireEvent.click(screen.getByRole('button', { name: 'Отмена' }));
    expect(api.deleteWorkbook).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Удалить: English A' }));
    fireEvent.click(screen.getByRole('button', { name: 'Да, удалить' }));
    await waitFor(() => expect(api.deleteWorkbook).toHaveBeenCalledWith('book1'));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('saves visually created blanks in the existing student format and reopens them', async () => {
    vi.mocked(api.listTasks).mockResolvedValue([{ id: 'task1', lesson_id: lesson.id, mechanic_type: 'fill_letters', order: 1, payload_json: { text: 'I ___ a student.', answers: ['am'], hint: 'Verb to be' } }]);
    render(<WorkbookBuilder />); await openLesson();
    const taskButton = await screen.findByRole('button', { name: /Задание 1 Вставить буквы/ });
    fireEvent.click(taskButton);
    fireEvent.click(screen.getByRole('button', { name: 'Сделать пропуск: student' }));
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(api.updateTaskPayload).toHaveBeenCalledWith('task1', { text: 'I ___ a ___.', answers: ['am', 'student'], hint: 'Verb to be' }));
    fireEvent.click(taskButton); fireEvent.click(taskButton);
    expect(screen.getByRole('textbox', { name: 'Ответ 2' })).toHaveValue('student');
    expect(screen.getByRole('textbox', { name: 'Текст задания' })).toHaveValue('I am a student.');
  });

  it.each([
    ['fill_letters', 'Вставить буквы / слова', 'am'],
    ['cipher_decoder', 'Расшифровка', 'SUN'],
    ['speaking_practice', 'Голосовая практика', 'tiger'],
  ] as const)('saves content from the %s editor', async (mechanic, label, value) => {
    vi.mocked(api.listTasks).mockResolvedValue([{ id: 'task1', lesson_id: lesson.id, mechanic_type: mechanic, order: 1, payload_json: {} }]);
    render(<WorkbookBuilder />); await openLesson();
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(`Задание 1 ${label}`) }));
    const input = mechanic === 'fill_letters' ? screen.getByRole('textbox', { name: 'Текст задания' })
      : mechanic === 'cipher_decoder' ? screen.getByRole('textbox', { name: 'Правильный ответ' })
      : screen.getByRole('textbox', { name: 'Слово, которое ребёнок повторяет' });
    fireEvent.change(input, { target: { value } });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(api.updateTaskPayload).toHaveBeenCalledWith('task1', expect.objectContaining({ [mechanic === 'fill_letters' ? 'text' : mechanic === 'cipher_decoder' ? 'answer' : 'target']: value })));
  });

  it('edits a numeric reward with stepper buttons and only persists it on Save', async () => {
    render(<WorkbookBuilder />); await openLesson();
    const reward = screen.getByRole('spinbutton', { name: 'Награда' });
    expect(reward).toHaveValue(5);
    expect(screen.getByRole('button', { name: 'Увеличить награду' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Уменьшить награду' }));
    expect(reward).toHaveValue(4);
    fireEvent.click(screen.getByRole('button', { name: 'Увеличить награду' }));
    expect(reward).toHaveValue(5);
    fireEvent.change(reward, { target: { value: '100' } });
    expect(reward).toHaveValue(5);
    fireEvent.change(reward, { target: { value: '1' } });
    expect(screen.getByRole('button', { name: 'Уменьшить награду' })).toBeDisabled();
    fireEvent.change(reward, { target: { value: '3' } });
    expect(api.updateLesson).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Название' }), { target: { value: 'New lesson title' } });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить урок' }));
    await waitFor(() => expect(api.updateLesson).toHaveBeenCalledWith('lesson1', { title: 'New lesson title', type: 'practice', stars_reward: 3 }));
  });

  it('caps legacy rewards at five and keeps theory rewards disabled at zero', async () => {
    vi.mocked(api.listLessons).mockResolvedValue([{ ...lesson, stars_reward: 100 }, { ...lesson, id: 'theory', title: 'Theory', lesson_number: 2, type: 'theory', stars_reward: 0 }]);
    render(<WorkbookBuilder />); await openLesson();
    expect(screen.getByRole('spinbutton', { name: 'Награда' })).toHaveValue(5);
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить урок' }));
    await waitFor(() => expect(api.updateLesson).toHaveBeenCalledWith('lesson1', expect.objectContaining({ stars_reward: 5 })));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /02 Theory/ })); });
    const reward = screen.getAllByRole('spinbutton', { name: 'Награда' }).at(-1)!;
    expect(reward).toBeDisabled();
    expect(reward).toHaveValue(0);
  });

  it('uses the numeric reward picker when creating lessons', async () => {
    vi.mocked(api.createLesson).mockResolvedValue({ ...lesson, id: 'new-lesson' });
    render(<WorkbookBuilder />);
    fireEvent.click(await screen.findByRole('button', { name: 'Добавить урок' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
    fireEvent.click(dialog.getByRole('button', { name: 'Теория' }));
    expect(dialog.getByRole('spinbutton', { name: 'Награда' })).toBeDisabled();
    fireEvent.click(dialog.getByRole('button', { name: 'Домашка' }));
    expect(dialog.getByRole('spinbutton', { name: 'Награда' })).toBeEnabled();
    fireEvent.change(dialog.getByRole('spinbutton', { name: 'Награда' }), { target: { value: '2' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Создать' }));
    await waitFor(() => expect(api.updateLesson).toHaveBeenCalledWith('new-lesson', { stars_reward: 2 }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it.each([
    ['word_lego', 'Собери слово', 'добавить пару'],
    ['matching', 'Сопоставление', 'добавить пару'],
    ['odd_one_out', 'Лишний вариант', 'добавить вариант'],
    ['category_sorting', 'Сортировка по категориям', 'добавить категорию'],
    ['true_false', 'True / False', 'добавить утверждение'],
    ['mini_shop', 'Mini-shop', 'добавить товар'],
  ] as const)('adds editable rows in the %s editor', async (mechanic, label, action) => {
    vi.mocked(api.listTasks).mockResolvedValue([{ id: 'task1', lesson_id: lesson.id, mechanic_type: mechanic, order: 1, payload_json: {} }]);
    render(<WorkbookBuilder />); await openLesson();
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(`Задание 1 ${label}`) }));
    fireEvent.click(screen.getByRole('button', { name: action }));
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(api.updateTaskPayload).toHaveBeenCalledOnce());
    const payload = vi.mocked(api.updateTaskPayload).mock.calls[0][1];
    expect(Object.values(payload).some(value => Array.isArray(value) && value.length === 1)).toBe(true);
  });
});
