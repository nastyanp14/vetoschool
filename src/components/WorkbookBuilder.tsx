import { lazy, Suspense, useCallback, useEffect, useId, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen, ChevronDown, ChevronRight, Gamepad2,
  Layers3, Mic, Minus, Plus, Search, Star, Pencil, Check, Loader2, Trash2, Upload, Users, X,
} from 'lucide-react';
import {
  Workbook, Unit, Lesson, InteractiveTask,
  listWorkbooks, createWorkbook, updateWorkbook, deleteWorkbook,
  listUnits, createUnit, updateUnit, deleteUnit,
  listLessons, createLesson, updateLesson, deleteLesson,
  listTasks, createTask, updateTaskPayload, deleteTask,
  listWorkbookAssignments, setWorkbookStudentAssignments,
  uploadWorkbookAsset,
} from '../lib/workbooks';
import { MECHANICS, MechanicType, canReward, LessonKind } from '../lib/mechanics';
import { Lang, t } from '../lib/i18n';
import type { User } from '../lib/auth';
import { UserPortrait } from './UserPortrait';
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import TheoryLessonEditor from './TheoryLessonEditor';
import type { TheoryContent } from '../lib/theory';
import { WorkbookAssetImage } from './WorkbookAssetImage';
import { studioCopy } from './workbookStudioCopy';
import FillBlanksEditor from './FillBlanksEditor';
import './WorkbookBuilder.css';
import './ConfirmActionModal.css';

const WorkbookEmojiPicker = lazy(() => import('./WorkbookEmojiPicker'));

const LESSON_KINDS: LessonKind[] = ['theory','class_task','homework','practice','checkpoint'];
const HIDDEN_MECHANICS: MechanicType[] = ['digital_coloring'];
const DEFAULT_UNIT_EMOJI = '🏝️';

const workbookCopy = {
  ru: {
    uploadPhoto: 'Фото',
    cancel: 'Отмена',
    deleteYes: 'Да, удалить',
    pairEmpty: 'Пока пар нет — добавьте первую.',
    pairLeft: 'элемент 1',
    pairRight: 'элемент 2',
    pairFullImage: 'Большая картинка',
    pairFullHint: 'Картинка вместо текста в задании.',
    pairMiniImage: 'Мини-картинка',
    pairMiniHint: 'Мини-картинка будет крупным прозрачным стикером рядом со словом.',
    addPair: 'добавить пару',
    anagramHint: 'Правильное слово или короткая фраза (ученик увидит буквы в перемешанном порядке).',
    oddHint: 'Добавьте варианты и отметьте один лишний.',
    option: 'Вариант',
    addOption: 'добавить вариант',
    categoryDefault: 'Категория',
    categoryHint: 'Создайте категории и впишите элементы по одному в строке.',
    categoryName: 'Название категории',
    addCategory: 'добавить категорию',
    cipherHint: 'Слово будет зашифровано числами A1-Z26, ребёнок введёт ответ.',
    wordSearchHint: 'Слова для поиска',
    wordSearchEntryHint: 'По одному слову в каждом поле. Enter — следующее слово.',
    searchWord: 'Слово',
    addSearchWord: 'Добавить слово',
    removeSearchWord: 'Удалить слово',
    trueFalseHint: 'Добавьте утверждения и отметьте, какие из них верные.',
    statement: 'Утверждение',
    isTrue: 'Верно',
    addStatement: 'добавить утверждение',
    miniShopHint: 'Создайте витрину и задайте сумму, которую ребёнок должен набрать.',
    itemName: 'Товар',
    itemPrice: 'Цена',
    targetTotal: 'Цель',
    decreaseShopValue: 'Уменьшить',
    increaseShopValue: 'Увеличить',
    addItem: 'добавить товар',
    speakingHint: 'Создайте голосовое задание: повтор слова, чтение предложения, ответ на вопрос или свободное описание.',
    speakingMode: 'Тип голосового задания',
    speakingRepeatWord: 'Повторить слово',
    speakingReadSentence: 'Прочитать предложение',
    speakingNamePicture: 'Назвать картинку',
    speakingAnswerQuestion: 'Ответить на вопрос',
    speakingDescribeAnimal: 'Описать животное',
    speakingTwentySeconds: 'Говорить 20 секунд',
    speakingPrompt: 'Подсказка для ребёнка',
    speakingTarget: 'Ожидаемый ответ / фраза',
    speakingTargetHint: 'Можно оставить пустым для свободной речи. Для мягкой проверки лучше указать слово или фразу.',
    speakingSeconds: 'Время на ответ',
    secondsUnit: 'сек',
    decreaseSpeakingTime: 'Уменьшить время на ответ',
    increaseSpeakingTime: 'Увеличить время на ответ',
    speakingImage: 'Картинка',
    speakingAudio: 'Аудио-пример',
    uploadAudio: 'Загрузить аудио',
    replaceAudio: 'Заменить аудио',
    speakingWordField: 'Слово, которое ребёнок повторяет',
    speakingSentenceField: 'Предложение, которое ребёнок читает вслух',
    speakingQuestionField: 'Вопрос, на который ребёнок отвечает',
    speakingPictureHint: 'Подсказка до первой попытки',
    speakingCorrectWord: 'Правильный ответ на картинке',
    speakingAnimalPrompt: 'Что нужно описать',
    speakingKeywords: 'Ключевые слова для мягкой проверки',
    speakingTopic: 'Тема для рассказа',
    speakingHiddenHint: 'Ответ не будет показан сразу. Ребёнок может послушать пример и попробовать ещё раз.',
    removeAudio: 'Удалить аудио',
    fieldSize: 'Размер поля',
    decreaseFieldSize: 'Уменьшить размер поля',
    increaseFieldSize: 'Увеличить размер поля',
    dotsHint: 'Точки задаются в процентах: x слева направо, y сверху вниз.',
    addPoint: 'добавить точку',
    spotHint: 'Добавьте картинку и зоны, которые ребёнок должен найти.',
    deletePhoto: 'Удалить фото',
    addObject: 'добавить объект',
    palette: 'Палитра',
    colorCode: 'код, например 1',
    addColor: 'добавить цвет',
    regions: 'Области',
    regionHint: 'Загрузите раскраску и задайте области: название, цвет из палитры и позицию на картинке.',
    coloringImage: 'Картинка-раскраска',
    coloringRegionName: 'Название области',
    coloringRegionX: 'x',
    coloringRegionY: 'y',
    coloringRegionSize: 'размер',
    code: 'код',
    addRegion: 'добавить область',
    taskSaved: 'Задание сохранено',
    save: 'Сохранить',
    mechanicWip: 'Механика',
    wipSuffix: '— в разработке.',
    deleteTaskTitle: 'Удалить задание?',
    deleteTaskDescPrefix: 'Механика',
    deleteTaskDescSuffix: 'будет удалена без возможности восстановления.',
    addTaskTitle: 'Добавить задание',
    addTaskSubtitle: 'Выберите механику для нового задания:',
    newLesson: 'Новый урок',
    lessonTitle: 'Название',
    lessonTitlePlaceholder: 'Название урока',
    lessonType: 'Тип урока',
    reward: 'Награда',
    rewardUnavailable: 'За теорию звёзды не начисляются',
    create: 'Создать',
    lessonDefault: 'Урок',
    lessonSaved: 'Урок сохранён',
    taskAdded: 'Задание добавлено',
    rewardFor: '(для домашки, практики и контрольной)',
    saveLesson: 'Сохранить урок',
    theoryCreateError: 'Не удалось создать теоретическую страницу',
    tasks: 'Задания',
    deleteTaskToast: 'Задание удалено',
    deleteLesson: 'Удалить урок',
    deleteLessonTitle: 'Удалить урок?',
    deleteLessonDescPrefix: 'Урок',
    deleteLessonDescSuffix: 'и все его задания будут удалены безвозвратно.',
    lessonDeleted: 'Урок удалён',
    lessonCreated: 'Урок создан',
    addLesson: 'Добавить урок',
    noLessons: 'Уроков пока нет. Добавьте первый урок для этого юнита.',
    deleteUnitTitle: 'Удалить юнит?',
    deleteUnitDescPrefix: 'Юнит',
    deleteUnitDescSuffix: 'и все его уроки будут удалены безвозвратно.',
    unitDeleted: 'Юнит удалён',
  },
  en: {
    uploadPhoto: 'Photo',
    cancel: 'Cancel',
    deleteYes: 'Yes, delete',
    pairEmpty: 'No pairs yet — add the first one.',
    pairLeft: 'item 1',
    pairRight: 'item 2',
    pairFullImage: 'Large image',
    pairFullHint: 'An image in place of the task text.',
    pairMiniImage: 'Mini image',
    pairMiniHint: 'The mini image appears as a large transparent sticker next to the word.',
    addPair: 'add pair',
    anagramHint: 'Correct word or short phrase (the student will see shuffled letters).',
    oddHint: 'Add options and mark the odd one out.',
    option: 'Option',
    addOption: 'add option',
    categoryDefault: 'Category',
    categoryHint: 'Create categories and enter items one per line.',
    categoryName: 'Category name',
    addCategory: 'add category',
    cipherHint: 'The word will be encoded as A1-Z26 numbers; the child types the answer.',
    wordSearchHint: 'Words to find',
    wordSearchEntryHint: 'One word in each field. Press Enter for the next word.',
    searchWord: 'Word',
    addSearchWord: 'Add word',
    removeSearchWord: 'Remove word',
    trueFalseHint: 'Add statements and mark which ones are true.',
    statement: 'Statement',
    isTrue: 'True',
    addStatement: 'add statement',
    miniShopHint: 'Create a shop shelf and set the total the child should make.',
    itemName: 'Item',
    itemPrice: 'Price',
    targetTotal: 'Target',
    decreaseShopValue: 'Decrease',
    increaseShopValue: 'Increase',
    addItem: 'add item',
    speakingHint: 'Create a voice task: word repeat, sentence reading, question answer, or free description.',
    speakingMode: 'Voice task type',
    speakingRepeatWord: 'Repeat the word',
    speakingReadSentence: 'Read the sentence',
    speakingNamePicture: 'Name the picture',
    speakingAnswerQuestion: 'Answer the question',
    speakingDescribeAnimal: 'Describe the animal',
    speakingTwentySeconds: 'Speak for 20 seconds',
    speakingPrompt: 'Prompt for the child',
    speakingTarget: 'Expected answer / phrase',
    speakingTargetHint: 'Leave empty for free speaking. Add a word or phrase for softer pronunciation feedback.',
    speakingSeconds: 'Answer time',
    secondsUnit: 'sec',
    decreaseSpeakingTime: 'Decrease answer time',
    increaseSpeakingTime: 'Increase answer time',
    speakingImage: 'Picture',
    speakingAudio: 'Audio example',
    uploadAudio: 'Upload audio',
    replaceAudio: 'Replace audio',
    speakingWordField: 'Word the child repeats',
    speakingSentenceField: 'Sentence the child reads aloud',
    speakingQuestionField: 'Question the child answers',
    speakingPictureHint: 'Hint before the first try',
    speakingCorrectWord: 'Correct answer for the picture',
    speakingAnimalPrompt: 'What to describe',
    speakingKeywords: 'Keywords for soft checking',
    speakingTopic: 'Speaking topic',
    speakingHiddenHint: 'The answer stays hidden at first. The child can listen to the example and try again.',
    removeAudio: 'Remove audio',
    fieldSize: 'Grid size',
    decreaseFieldSize: 'Decrease grid size',
    increaseFieldSize: 'Increase grid size',
    dotsHint: 'Points use percentages: x from left to right, y from top to bottom.',
    addPoint: 'add point',
    spotHint: 'Add an image and zones the child should find.',
    deletePhoto: 'Delete photo',
    addObject: 'add object',
    palette: 'Palette',
    colorCode: 'code, e.g. 1',
    addColor: 'add color',
    regions: 'Regions',
    regionHint: 'Upload a coloring page and set regions: name, palette color, and position on the picture.',
    coloringImage: 'Coloring page',
    coloringRegionName: 'Region name',
    coloringRegionX: 'x',
    coloringRegionY: 'y',
    coloringRegionSize: 'size',
    code: 'code',
    addRegion: 'add region',
    taskSaved: 'Task saved',
    save: 'Save',
    mechanicWip: 'Mechanic',
    wipSuffix: 'is still in progress.',
    deleteTaskTitle: 'Delete task?',
    deleteTaskDescPrefix: 'The mechanic',
    deleteTaskDescSuffix: 'will be permanently deleted.',
    addTaskTitle: 'Add task',
    addTaskSubtitle: 'Choose a mechanic for the new task:',
    newLesson: 'New lesson',
    lessonTitle: 'Title',
    lessonTitlePlaceholder: 'Lesson title',
    lessonType: 'Lesson type',
    reward: 'Reward',
    rewardUnavailable: 'Theory lessons do not award stars',
    create: 'Create',
    lessonDefault: 'Lesson',
    lessonSaved: 'Lesson saved',
    taskAdded: 'Task added',
    rewardFor: '(for homework, practice, and checkpoints)',
    saveLesson: 'Save lesson',
    theoryCreateError: 'Could not create the theory page',
    tasks: 'Tasks',
    deleteTaskToast: 'Task deleted',
    deleteLesson: 'Delete lesson',
    deleteLessonTitle: 'Delete lesson?',
    deleteLessonDescPrefix: 'Lesson',
    deleteLessonDescSuffix: 'and all its tasks will be permanently deleted.',
    lessonDeleted: 'Lesson deleted',
    lessonCreated: 'Lesson created',
    addLesson: 'Add lesson',
    noLessons: 'No lessons yet. Add the first lesson for this unit.',
    deleteUnitTitle: 'Delete unit?',
    deleteUnitDescPrefix: 'Unit',
    deleteUnitDescSuffix: 'and all its lessons will be permanently deleted.',
    unitDeleted: 'Unit deleted',
  },
  ua: {
    uploadPhoto: 'Фото',
    cancel: 'Скасувати',
    deleteYes: 'Так, видалити',
    pairEmpty: 'Пар поки немає — додайте першу.',
    pairLeft: 'елемент 1',
    pairRight: 'елемент 2',
    pairFullImage: 'Велика картинка',
    pairFullHint: 'Старий формат: картинка нормального розміру замість тексту.',
    pairMiniImage: 'Міні-картинка',
    pairMiniHint: 'Міні-картинка буде великим прозорим стікером поруч зі словом.',
    addPair: 'додати пару',
    anagramHint: 'Правильне слово або коротка фраза (учень побачить перемішані літери).',
    oddHint: 'Додайте варіанти та позначте один зайвий.',
    option: 'Варіант',
    addOption: 'додати варіант',
    categoryDefault: 'Категорія',
    categoryHint: 'Створіть категорії та впишіть елементи по одному в рядку.',
    categoryName: 'Назва категорії',
    addCategory: 'додати категорію',
    cipherHint: 'Слово буде зашифровано числами A1-Z26, дитина введе відповідь.',
    wordSearchHint: 'Слова для пошуку',
    wordSearchEntryHint: 'По одному слову в кожному полі. Enter — наступне слово.',
    searchWord: 'Слово',
    addSearchWord: 'Додати слово',
    removeSearchWord: 'Видалити слово',
    trueFalseHint: 'Додайте твердження та позначте, які з них правильні.',
    statement: 'Твердження',
    isTrue: 'Правильно',
    addStatement: 'додати твердження',
    miniShopHint: 'Створіть вітрину та задайте суму, яку дитина має набрати.',
    itemName: 'Товар',
    itemPrice: 'Ціна',
    targetTotal: 'Ціль',
    decreaseShopValue: 'Зменшити',
    increaseShopValue: 'Збільшити',
    addItem: 'додати товар',
    speakingHint: 'Створіть голосове завдання: повтор слова, читання речення, відповідь на запитання або вільний опис.',
    speakingMode: 'Тип голосового завдання',
    speakingRepeatWord: 'Повторити слово',
    speakingReadSentence: 'Прочитати речення',
    speakingNamePicture: 'Назвати картинку',
    speakingAnswerQuestion: 'Відповісти на запитання',
    speakingDescribeAnimal: 'Описати тварину',
    speakingTwentySeconds: 'Говорити 20 секунд',
    speakingPrompt: 'Підказка для дитини',
    speakingTarget: 'Очікувана відповідь / фраза',
    speakingTargetHint: 'Можна залишити порожнім для вільного мовлення. Для мʼякої перевірки краще вказати слово або фразу.',
    speakingSeconds: 'Час на відповідь',
    secondsUnit: 'сек',
    decreaseSpeakingTime: 'Зменшити час на відповідь',
    increaseSpeakingTime: 'Збільшити час на відповідь',
    speakingImage: 'Картинка',
    speakingAudio: 'Аудіо-приклад',
    uploadAudio: 'Завантажити аудіо',
    replaceAudio: 'Замінити аудіо',
    speakingWordField: 'Слово, яке дитина повторює',
    speakingSentenceField: 'Речення, яке дитина читає вголос',
    speakingQuestionField: 'Запитання, на яке дитина відповідає',
    speakingPictureHint: 'Підказка до першої спроби',
    speakingCorrectWord: 'Правильна відповідь на картинці',
    speakingAnimalPrompt: 'Що потрібно описати',
    speakingKeywords: 'Ключові слова для мʼякої перевірки',
    speakingTopic: 'Тема для розповіді',
    speakingHiddenHint: 'Відповідь спочатку прихована. Дитина може послухати приклад і спробувати ще раз.',
    removeAudio: 'Видалити аудіо',
    fieldSize: 'Розмір поля',
    decreaseFieldSize: 'Зменшити розмір поля',
    increaseFieldSize: 'Збільшити розмір поля',
    dotsHint: 'Точки задаються у відсотках: x зліва направо, y згори вниз.',
    addPoint: 'додати точку',
    spotHint: 'Додайте картинку й зони, які дитина має знайти.',
    deletePhoto: 'Видалити фото',
    addObject: 'додати обʼєкт',
    palette: 'Палітра',
    colorCode: 'код, наприклад 1',
    addColor: 'додати колір',
    regions: 'Області',
    regionHint: 'Завантажте розмальовку й задайте області: назву, колір з палітри та позицію на картинці.',
    coloringImage: 'Картинка-розмальовка',
    coloringRegionName: 'Назва області',
    coloringRegionX: 'x',
    coloringRegionY: 'y',
    coloringRegionSize: 'розмір',
    code: 'код',
    addRegion: 'додати область',
    taskSaved: 'Завдання збережено',
    save: 'Зберегти',
    mechanicWip: 'Механіка',
    wipSuffix: 'ще в розробці.',
    deleteTaskTitle: 'Видалити завдання?',
    deleteTaskDescPrefix: 'Механіка',
    deleteTaskDescSuffix: 'буде видалена без можливості відновлення.',
    addTaskTitle: 'Додати завдання',
    addTaskSubtitle: 'Оберіть механіку для нового завдання:',
    newLesson: 'Новий урок',
    lessonTitle: 'Назва',
    lessonTitlePlaceholder: 'Назва уроку',
    lessonType: 'Тип уроку',
    reward: 'Нагорода',
    rewardUnavailable: 'За теорію зірки не нараховуються',
    create: 'Створити',
    lessonDefault: 'Урок',
    lessonSaved: 'Урок збережено',
    taskAdded: 'Завдання додано',
    rewardFor: '(для домашки, практики й контрольної)',
    saveLesson: 'Зберегти урок',
    theoryCreateError: 'Не вдалося створити теоретичну сторінку',
    tasks: 'Завдання',
    deleteTaskToast: 'Завдання видалено',
    deleteLesson: 'Видалити урок',
    deleteLessonTitle: 'Видалити урок?',
    deleteLessonDescPrefix: 'Урок',
    deleteLessonDescSuffix: 'і всі його завдання будуть видалені безповоротно.',
    lessonDeleted: 'Урок видалено',
    lessonCreated: 'Урок створено',
    addLesson: 'Додати урок',
    noLessons: 'Уроків поки немає. Додайте перший урок для цього юніта.',
    deleteUnitTitle: 'Видалити юніт?',
    deleteUnitDescPrefix: 'Юніт',
    deleteUnitDescSuffix: 'і всі його уроки будуть видалені безповоротно.',
    unitDeleted: 'Юніт видалено',
  },
} as const;

const lessonKindCopy: Record<Lang, Record<LessonKind, string>> = {
  ru: {
    theory: 'Теория',
    class_task: 'Задание на уроке',
    homework: 'Домашка',
    practice: 'Практика',
    grammar: 'Грамматика',
    listening: 'Аудирование',
    checkpoint: 'Контрольная',
  },
  en: {
    theory: 'Theory',
    class_task: 'Class task',
    homework: 'Homework',
    practice: 'Practice',
    grammar: 'Grammar',
    listening: 'Listening',
    checkpoint: 'Checkpoint',
  },
  ua: {
    theory: 'Теорія',
    class_task: 'Завдання на уроці',
    homework: 'Домашка',
    practice: 'Практика',
    grammar: 'Граматика',
    listening: 'Аудіювання',
    checkpoint: 'Контрольна',
  },
};

const mechanicCopy: Record<Lang, Record<MechanicType, { label: string; description: string }>> = {
  ru: {
    theory_content: { label: 'Теория', description: 'Страница теоретического урока.' },
    word_lego: { label: 'Собери слово', description: 'Соедините две половинки в слово или фразу.' },
    matching: { label: 'Сопоставление', description: 'Проведите линии между подходящими парами.' },
    odd_one_out: { label: 'Лишний вариант', description: 'Выберите элемент, который не подходит.' },
    fill_letters: { label: 'Вставить буквы / слова', description: 'Введите недостающие буквы или слова в пропуски.' },
    category_sorting: { label: 'Сортировка по категориям', description: 'Разложите элементы по правильным группам.' },
    word_search: { label: 'Поиск слов', description: 'Найдите слова, спрятанные в сетке букв.' },
    connect_dots: { label: 'Соедини точки', description: 'Соедините точки в правильном порядке.' },
    spot_and_count: { label: 'Найди и посчитай', description: 'Найдите объекты на картинке и посчитайте их.' },
    anagram_unscramble: { label: 'Собери анаграмму', description: 'Соберите слово из перемешанных букв.' },
    digital_coloring: { label: 'Раскраска по кодам', description: 'Раскрасьте области по цветовым кодам.' },
    cipher_decoder: { label: 'Расшифровка', description: 'Расшифруйте слово с помощью числового ключа.' },
    speaking_practice: { label: 'Голосовая практика', description: 'Ребёнок отвечает голосом, а система мягко подсвечивает сложную часть.' },
    true_false: { label: 'True / False', description: 'Ребёнок решает, верное утверждение или нет.' },
    mini_shop: { label: 'Mini-shop', description: 'Ребёнок выбирает товары и набирает нужную сумму.' },
  },
  en: {
    theory_content: { label: 'Theory', description: 'Theory lesson page.' },
    word_lego: { label: 'Word Lego', description: 'Combine two halves into a word or phrase.' },
    matching: { label: 'Matching', description: 'Draw lines between matching pairs.' },
    odd_one_out: { label: 'Odd One Out', description: 'Pick the element that does not fit.' },
    fill_letters: { label: 'Fill Letters / Words', description: 'Type the missing letters or words into the blanks.' },
    category_sorting: { label: 'Category Sorting', description: 'Drag items into the correct group.' },
    word_search: { label: 'Word Search', description: 'Find target words hidden in a letter grid.' },
    connect_dots: { label: 'Connect the Dots', description: 'Connect points in the correct order.' },
    spot_and_count: { label: 'Spot & Count', description: 'Find objects in the picture and count them.' },
    anagram_unscramble: { label: 'Anagram Unscramble', description: 'Rebuild a word from shuffled letters.' },
    digital_coloring: { label: 'Digital Coloring', description: 'Color regions using color codes.' },
    cipher_decoder: { label: 'Cipher Decoder', description: 'Decode a word using a numeric key.' },
    speaking_practice: { label: 'Speaking Practice', description: 'The child answers by voice and gets gentle pronunciation feedback.' },
    true_false: { label: 'True / False', description: 'The child decides whether each statement is true or false.' },
    mini_shop: { label: 'Mini-shop', description: 'The child chooses shop items to make the target total.' },
  },
  ua: {
    theory_content: { label: 'Теорія', description: 'Сторінка теоретичного уроку.' },
    word_lego: { label: 'Склади слово', description: 'Зʼєднайте дві половинки у слово або фразу.' },
    matching: { label: 'Відповідність', description: 'Проведіть лінії між відповідними парами.' },
    odd_one_out: { label: 'Зайвий варіант', description: 'Оберіть елемент, який не підходить.' },
    fill_letters: { label: 'Вставити літери / слова', description: 'Введіть пропущені літери або слова.' },
    category_sorting: { label: 'Сортування за категоріями', description: 'Розкладіть елементи за правильними групами.' },
    word_search: { label: 'Пошук слів', description: 'Знайдіть слова, сховані в сітці літер.' },
    connect_dots: { label: 'Зʼєднай точки', description: 'Зʼєднайте точки у правильному порядку.' },
    spot_and_count: { label: 'Знайди й порахуй', description: 'Знайдіть обʼєкти на картинці та порахуйте їх.' },
    anagram_unscramble: { label: 'Склади анаграму', description: 'Складіть слово з перемішаних літер.' },
    digital_coloring: { label: 'Розмальовка за кодами', description: 'Розфарбуйте області за кодами кольорів.' },
    cipher_decoder: { label: 'Розшифрування', description: 'Розшифруйте слово за числовим ключем.' },
    speaking_practice: { label: 'Голосова практика', description: 'Дитина відповідає голосом і отримує мʼяку підказку щодо вимови.' },
    true_false: { label: 'True / False', description: 'Дитина вирішує, чи правильне твердження.' },
    mini_shop: { label: 'Mini-shop', description: 'Дитина обирає товари й набирає потрібну суму.' },
  },
};

const c = (lang: Lang) => workbookCopy[lang] || workbookCopy.ru;
const lessonKindLabel = (lang: Lang, kind: LessonKind) => lessonKindCopy[lang]?.[kind] || lessonKindCopy.ru[kind];
const mechanicText = (lang: Lang, id: MechanicType) => mechanicCopy[lang]?.[id] || mechanicCopy.ru[id] || { label: id, description: '' };

const sortUnits = (items: Unit[]) =>
  [...items].sort((a, b) => (a.unit_number ?? a.order ?? 0) - (b.unit_number ?? b.order ?? 0));

const errorText = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const primaryBtn = 'wb-button wb-button--primary';
const ghostBtn = 'wb-button';

function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
}

function StudioSearch({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return <label className="wb-search"><Search size={17} aria-hidden="true" /><input type="search" aria-label={label} placeholder={label} value={value} onChange={e => onChange(e.target.value)} /></label>;
}

function EditableName({ value, onSave, label, lang }: { value: string; onSave: (value: string) => Promise<unknown>; label: string; lang: Lang }) {
  const ui = studioCopy(lang);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [busy, setBusy] = useState(false);
  useUnsavedWarning(editing && draft !== value);
  const save = async () => {
    if (!draft.trim() || busy) return;
    setBusy(true);
    try { await onSave(draft.trim()); setEditing(false); }
    catch (error) { toast.error(errorText(error, ui.error)); }
    finally { setBusy(false); }
  };
  return editing ? <form className="wb-name-edit" onSubmit={e => { e.preventDefault(); void save(); }}>
    <input autoFocus aria-label={label} value={draft} onChange={e => setDraft(e.target.value)} disabled={busy} />
    <button className="wb-icon" type="submit" aria-label={ui.saveName} disabled={busy || !draft.trim()}><Check size={17} /></button>
    <button className="wb-icon" type="button" aria-label={ui.cancel} disabled={busy} onClick={() => setEditing(false)}><X size={17} /></button>
  </form> : <div className="wb-name"><h3>{value}</h3><button className="wb-icon" aria-label={`${ui.rename}: ${value}`} onClick={() => { setDraft(value); setEditing(true); }}><Pencil size={15} /></button></div>;
}

// ---------- Asset preview ----------
function AssetImg({ path, className }: { path: string; className?: string }) {
  return <WorkbookAssetImage path={path} className={className} surface="WorkbookBuilder.AssetImg" />;
}

// ---------- File upload ----------
function UploadButton({ onUploaded, lang, label, className = '', accept = 'image/*' }: { onUploaded: (path: string) => void; lang: Lang; label?: string; className?: string; accept?: string }) {
  const [busy, setBusy] = useState(false);
  const copy = c(lang);
  return (
    <label className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs cursor-pointer transition ${busy ? 'bg-gray-200 text-gray-500' : 'bg-purple-100 text-purple-700 hover:bg-purple-200'} ${className}`} data-uploading={busy} aria-busy={busy}>
      <Upload className="w-3 h-3" />
      {busy ? '…' : (label || copy.uploadPhoto)}
      <input type="file" accept={accept} className="hidden" disabled={busy}
        onChange={async e => {
          const f = e.target.files?.[0]; if (!f) return;
          const input = e.currentTarget;
          setBusy(true);
          try { const path = await uploadWorkbookAsset(f); if (!path) throw new Error(studioCopy(lang).error); onUploaded(path); }
          catch (error) { toast.error(errorText(error, studioCopy(lang).error)); }
          finally { setBusy(false); input.value = ''; }
        }} />
    </label>
  );
}

// ---------- Pretty confirm dialog ----------
function ConfirmDelete({ open, onOpenChange, title, description, onConfirm, lang }: {
  open: boolean; onOpenChange: (v: boolean) => void; title: string; description: string; onConfirm: () => void | Promise<void>; lang: Lang;
}) {
  const copy = c(lang);
  const [busy, setBusy] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={value => { if (!busy) onOpenChange(value); }}>
      <AlertDialogContent className="wb-studio wb-dialog wb-confirm">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display text-2xl text-purple-800">{title}</AlertDialogTitle>
          <AlertDialogDescription className="font-body text-purple-500">{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel disabled={busy} className="app-confirm-button admin-delete-modal__cancel">{copy.cancel}</AlertDialogCancel>
          <AlertDialogAction disabled={busy} className="app-confirm-button app-delete-confirm" onClick={async event => {
            event.preventDefault(); setBusy(true);
            try { await onConfirm(); onOpenChange(false); }
            catch (error) { toast.error(errorText(error, studioCopy(lang).error)); }
            finally { setBusy(false); }
          }}>{busy ? studioCopy(lang).saving : copy.deleteYes}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// ---------- Pair editor ----------
type Side = { text?: string; image?: string; miniImage?: string };
type Pair = { left: Side; right: Side };
type EditorPayload = SpeakingPayload & {
  [key: string]: unknown;
  pairs?: Pair[];
  text?: string;
  answers?: string[];
  answer?: string;
  items?: Array<{ text?: string; image?: string; is_odd?: boolean; name?: string; price?: number }>;
  categories?: Array<{ name: string; image?: string; cardImage?: string; items: Side[] }>;
  words?: string[];
  size?: number;
  points?: Array<{ x: number; y: number; order: number }>;
  spots?: Array<{ x: number; y: number; r: number }>;
  background_url?: string;
  expected_count?: number;
  palette?: Array<{ code: string; color: string }>;
  regions?: Array<{ id: string; code: string; label?: string; x?: number; y?: number; size?: number }>;
  statements?: Array<{ text: string; is_true: boolean; image?: string }>;
  target_total?: number;
};

function PairEditor({ payload, onChange, lang }: { payload: EditorPayload; onChange: (p: EditorPayload) => void; lang: Lang }) {
  const copy = c(lang);
  const pairs: Pair[] = payload?.pairs || [];
  const update = (next: Pair[]) => onChange({ ...payload, pairs: next });
  const addPair = () => update([...pairs, { left: { text: '' }, right: { text: '' } }]);
  const removePair = (i: number) => update(pairs.filter((_, idx) => idx !== i));
  const setSide = (i: number, side: 'left'|'right', patch: Partial<Side>) => {
    update(pairs.map((p, idx) => idx === i ? { ...p, [side]: { ...p[side], ...patch } } : p));
  };
  return (
    <div className="space-y-2">
      <p className="wb-help">{mechanicText(lang, 'matching').description}</p>
      {pairs.length === 0 && <p className="text-xs text-purple-400 italic">{copy.pairEmpty}</p>}
      <AnimatePresence initial={false}>
        {pairs.map((p, i) => (
          <motion.div key={i} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -12 }}
            className="grid gap-3 rounded-2xl border border-purple-100 bg-white p-3 shadow-sm lg:grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_2rem] lg:items-center">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-pink-100 to-purple-100 text-xs font-bold text-purple-600">{i+1}</span>
            {(['left','right'] as const).map(side => (
              <div key={side} className="min-w-0 rounded-xl bg-purple-50/60 p-2">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="font-body text-[10px] font-900 uppercase tracking-wider text-purple-400">{side === 'left' ? copy.pairLeft : copy.pairRight}</span>
                </div>
                <input type="text" aria-label={`${side === 'left' ? copy.pairLeft : copy.pairRight} ${i + 1}`} placeholder={side==='left' ? copy.pairLeft : copy.pairRight} value={p[side].text || ''}
                  onChange={e => setSide(i, side, { text: e.target.value })}
                  className="input-magic !py-1.5 !text-sm" />
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {p[side].image
                  ? <div className="relative flex items-center gap-2 rounded-xl border border-purple-100 bg-white px-2 py-1.5 shadow-sm" title={copy.pairFullHint}><AssetImg path={p[side].image!} className="h-12 w-14 rounded-lg object-contain" />
                      <span className="font-body text-xs font-800 text-purple-500">{copy.pairFullImage}</span>
                      <button type="button" aria-label={`${copy.deletePhoto}: ${copy.pairFullImage}, ${side === 'left' ? copy.pairLeft : copy.pairRight} ${i + 1}`} onClick={() => setSide(i, side, { image: undefined })} className="wb-icon wb-pair-image-remove"><X size={14} aria-hidden="true" /></button>
                    </div>
                  : <UploadButton lang={lang} className="wb-pair-upload" label={copy.pairFullImage} onUploaded={path => setSide(i, side, { image: path })} />}
                  {p[side].miniImage
                  ? <div className="relative flex items-center gap-2 rounded-xl border border-purple-100 bg-white px-2 py-1.5 shadow-sm" title={copy.pairMiniHint}><AssetImg path={p[side].miniImage!} className="h-12 w-14 object-contain" />
                      <span className="font-body text-xs font-800 text-purple-500">{copy.pairMiniImage}</span>
                      <button type="button" aria-label={`${copy.deletePhoto}: ${copy.pairMiniImage}, ${side === 'left' ? copy.pairLeft : copy.pairRight} ${i + 1}`} onClick={() => setSide(i, side, { miniImage: undefined })} className="wb-icon wb-pair-image-remove"><X size={14} aria-hidden="true" /></button>
                    </div>
                  : <UploadButton lang={lang} className="wb-pair-upload" label={copy.pairMiniImage} onUploaded={path => setSide(i, side, { miniImage: path })} />}
                </div>
              </div>
            ))}
            <button onClick={() => removePair(i)} className="justify-self-end rounded-xl p-2 text-red-400 transition hover:bg-red-50 hover:text-red-600 wb-trash wb-task-trash"><Trash2 className="w-3.5 h-3.5" /></button>
          </motion.div>
        ))}
      </AnimatePresence>
      <button onClick={addPair} className="wb-theory-add-word inline-flex items-center gap-1 rounded-xl bg-purple-100 px-3 py-1.5 text-xs font-700 text-purple-700 transition hover:bg-purple-200"><Plus className="w-3 h-3" /> {copy.addPair}</button>
    </div>
  );
}

function AnagramEditor({ payload, onChange, lang }: { payload: EditorPayload; onChange: (p: EditorPayload) => void; lang: Lang }) {
  const copy = c(lang);
  return (
    <div>
      <p className="text-xs text-purple-500 mb-1">{copy.anagramHint}</p>
      <label className="wb-editor-label">{studioCopy(lang).answer}</label>
      <input aria-label={studioCopy(lang).answer} type="text" value={payload?.answer || ''} onChange={e => onChange({ ...payload, answer: e.target.value })}
        className="input-magic w-full" placeholder="ELEPHANT" />
    </div>
  );
}

function OddOneOutEditor({ payload, onChange, lang }: { payload: EditorPayload; onChange: (p: EditorPayload) => void; lang: Lang }) {
  const copy = c(lang);
  const items: Array<{ text?: string; image?: string; is_odd?: boolean }> = payload?.items || [];
  const update = (next: typeof items) => onChange({ ...payload, items: next });
  const addItem = () => update([...items, { text: '', is_odd: items.length === 0 }]);
  const setOdd = (i: number) => update(items.map((item, idx) => ({ ...item, is_odd: idx === i })));
  return (
    <div className="space-y-2">
      <p className="text-xs text-purple-500">{copy.oddHint}</p>
      {items.map((item, i) => (
        <div key={i} className="flex items-center gap-2 rounded-2xl border border-transparent bg-white p-2">
          <input type="radio" checked={!!item.is_odd} onChange={() => setOdd(i)} aria-label={`${copy.oddHint} ${i + 1}`} className="h-4 w-4 accent-pink-500" />
          <input
            type="text"
            value={item.text || ''}
            onChange={e => update(items.map((it, idx) => idx === i ? { ...it, text: e.target.value } : it))}
            className="input-magic flex-1 !py-1 !text-sm"
            placeholder={`${copy.option} ${i + 1}`}
          />
          {item.image ? (
            <div className="wb-odd-image-preview">
              <AssetImg path={item.image} className="h-12 w-14 object-contain" />
              <button
                type="button"
                aria-label={`${copy.deletePhoto}: ${copy.option} ${i + 1}`}
                title={copy.deletePhoto}
                onClick={() => update(items.map((it, idx) => idx === i ? { ...it, image: undefined } : it))}
                className="wb-icon wb-pair-image-remove"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <UploadButton lang={lang} className="wb-pair-upload" label={copy.speakingImage} onUploaded={path => update(items.map((it, idx) => idx === i ? { ...it, image: path } : it))} />
          )}
          <button type="button" aria-label={`${studioCopy(lang).delete}: ${copy.option} ${i + 1}`} onClick={() => update(items.filter((_, idx) => idx !== i))} className="wb-icon wb-icon--danger wb-trash wb-task-trash">
            <Trash2 size={16} />
          </button>
        </div>
      ))}
      <button onClick={addItem} className="wb-theory-add-word inline-flex items-center gap-1 rounded-xl bg-purple-100 px-3 py-1.5 text-xs font-700 text-purple-700 transition hover:bg-purple-200">
        <Plus className="h-3 w-3" /> {copy.addOption}
      </button>
    </div>
  );
}

function CategorySortingEditor({ payload, onChange, lang }: { payload: EditorPayload; onChange: (p: EditorPayload) => void; lang: Lang }) {
  const copy = c(lang);
  const categories: Array<{ name: string; image?: string; cardImage?: string; items: Array<{ text?: string; image?: string }> }> = payload?.categories || [];
  const update = (next: typeof categories) => onChange({ ...payload, categories: next });
  const addCategory = () => update([...categories, { name: `${copy.categoryDefault} ${categories.length + 1}`, items: [] }]);
  const updateCategory = (categoryIndex: number, next: typeof categories[number]) =>
    update(categories.map((cat, idx) => idx === categoryIndex ? next : cat));
  const updateItem = (categoryIndex: number, itemIndex: number, next: { text?: string; image?: string }) =>
    update(categories.map((cat, idx) => idx === categoryIndex ? {
      ...cat,
      items: (cat.items || []).map((item, itemIdx) => itemIdx === itemIndex ? next : item),
    } : cat));
  const addItem = (categoryIndex: number) =>
    update(categories.map((cat, idx) => idx === categoryIndex ? {
      ...cat,
      items: [...(cat.items || []), { text: '' }],
    } : cat));
  return (
    <div className="space-y-3">
      <p className="text-xs text-purple-500">{copy.categoryHint}</p>
      {categories.map((cat, i) => (
        <div key={i} className="rounded-2xl border border-purple-100 bg-purple-50/50 p-3">
          <div className="mb-2 flex items-center gap-2">
            <input
              type="text"
              value={cat.name}
              onChange={e => update(categories.map((c, idx) => idx === i ? { ...c, name: e.target.value } : c))}
              className="input-magic flex-1 !py-1 !text-sm"
              placeholder={copy.categoryName}
            />
            {cat.image ? (
              <div className="wb-odd-image-preview">
                <AssetImg path={cat.image} className="h-12 w-14 object-contain" />
                <button
                  type="button"
                  aria-label={`${copy.deletePhoto}: ${cat.name}`}
                  title={copy.deletePhoto}
                  onClick={() => updateCategory(i, { ...cat, image: undefined })}
                  className="wb-icon wb-pair-image-remove"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <UploadButton lang={lang} className="wb-pair-upload" label={copy.speakingImage} onUploaded={path => updateCategory(i, { ...cat, image: path })} />
            )}
            <button type="button" aria-label={`${studioCopy(lang).delete}: ${cat.name}`} onClick={() => update(categories.filter((_, idx) => idx !== i))} className="wb-icon wb-icon--danger wb-trash wb-task-trash">
              <Trash2 size={16} />
            </button>
          </div>
          <div className="mb-2 flex flex-wrap items-center gap-2 rounded-2xl bg-white/60 p-2 text-xs font-body font-700 text-purple-500">
            <span>{studioCopy(lang).categoryCard}</span>
            {cat.cardImage ? (
              <div className="wb-odd-image-preview">
                <AssetImg path={cat.cardImage} className="h-16 w-28 object-contain" />
                <button
                  type="button"
                  aria-label={`${copy.deletePhoto}: ${studioCopy(lang).categoryCard}, ${cat.name}`}
                  title={copy.deletePhoto}
                  onClick={() => updateCategory(i, { ...cat, cardImage: undefined })}
                  className="wb-icon wb-pair-image-remove"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <UploadButton lang={lang} className="wb-pair-upload" label={copy.speakingImage} onUploaded={path => updateCategory(i, { ...cat, cardImage: path })} />
            )}
          </div>
          <div className="space-y-2">
            {(cat.items || []).map((item, itemIndex) => (
              <div key={itemIndex} className="flex items-center gap-2 rounded-2xl border border-white bg-white/70 p-2">
                <input
                  type="text"
                  value={item.text || ''}
                  onChange={e => updateItem(i, itemIndex, { ...item, text: e.target.value })}
                  className="input-magic flex-1 !py-1 !text-sm"
                  placeholder={copy.option}
                />
                {item.image ? (
                  <div className="wb-odd-image-preview">
                    <AssetImg path={item.image} className="h-12 w-14 object-contain" />
                    <button
                      type="button"
                      aria-label={`${copy.deletePhoto}: ${cat.name}, ${copy.option} ${itemIndex + 1}`}
                      title={copy.deletePhoto}
                      onClick={() => updateItem(i, itemIndex, { ...item, image: undefined })}
                      className="wb-icon wb-pair-image-remove"
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <UploadButton lang={lang} className="wb-pair-upload" label={copy.speakingImage} onUploaded={path => updateItem(i, itemIndex, { ...item, image: path })} />
                )}
                <button
                  type="button"
                  aria-label={`${studioCopy(lang).delete}: ${cat.name}, ${copy.option} ${itemIndex + 1}`}
                  onClick={() => updateCategory(i, { ...cat, items: (cat.items || []).filter((_, idx) => idx !== itemIndex) })}
                  className="wb-icon wb-icon--danger wb-trash wb-task-trash"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => addItem(i)}
              className="wb-theory-add-word inline-flex items-center gap-1 rounded-xl bg-purple-100 px-3 py-1.5 text-xs font-700 text-purple-700 transition hover:bg-purple-200"
            >
              <Plus className="h-3 w-3" /> {copy.addOption}
            </button>
          </div>
        </div>
      ))}
      <button type="button" onClick={addCategory} className="wb-theory-add-word inline-flex items-center gap-1 rounded-xl bg-purple-100 px-3 py-1.5 text-xs font-700 text-purple-700 transition hover:bg-purple-200">
        <Plus className="h-3 w-3" /> {copy.addCategory}
      </button>
    </div>
  );
}

function CipherEditor({ payload, onChange, lang }: { payload: EditorPayload; onChange: (p: EditorPayload) => void; lang: Lang }) {
  const copy = c(lang);
  return (
    <div>
      <p className="mb-1 text-xs text-purple-500">{copy.cipherHint}</p>
      <label className="wb-editor-label">{studioCopy(lang).answer}</label>
      <input
        aria-label={studioCopy(lang).answer}
        type="text"
        value={payload?.answer || ''}
        onChange={e => onChange({ ...payload, answer: e.target.value })}
        className="input-magic w-full"
        placeholder="RAINBOW"
      />
    </div>
  );
}

function WordSearchEditor({ payload, onChange, lang }: { payload: EditorPayload; onChange: (p: EditorPayload) => void; lang: Lang }) {
  const copy = c(lang);
  const sizeId = useId();
  const [wordRows, setWordRows] = useState<{ id: number; value: string }[]>(() =>
    payload?.words?.length ? payload.words.map((value: string, id: number) => ({ id, value })) : [{ id: 0, value: '' }]);
  const nextWordId = useRef(wordRows.length);
  const wordInputs = useRef(new Map<number, HTMLInputElement>());
  const focusWordId = useRef<number | null>(null);
  useEffect(() => {
    if (focusWordId.current !== null) {
      wordInputs.current.get(focusWordId.current)?.focus();
      focusWordId.current = null;
    }
  }, [wordRows]);
  const updateWords = (rows: typeof wordRows) => {
    setWordRows(rows);
    onChange({ ...payload, words: rows.map(row => row.value.trim()).filter(Boolean) });
  };
  const addWord = () => {
    const emptyRow = wordRows.find(row => !row.value.trim());
    if (emptyRow) { wordInputs.current.get(emptyRow.id)?.focus(); return; }
    const id = nextWordId.current++;
    focusWordId.current = id;
    setWordRows([...wordRows, { id, value: '' }]);
  };
  const removeWord = (index: number) => {
    const rows = wordRows.filter((_, i) => i !== index);
    if (!rows.length) rows.push({ id: nextWordId.current++, value: '' });
    focusWordId.current = rows[Math.min(index, rows.length - 1)].id;
    updateWords(rows);
  };
  const size = payload?.size || 10;
  const changeSize = (value: number) => onChange({ ...payload, size: Math.max(6, Math.min(14, value || 10)) });
  return (
    <div className="wb-word-search-editor">
      <div className="wb-search-words" role="group" aria-labelledby={`${sizeId}-words`} aria-describedby={`${sizeId}-hint`}>
        <div className="wb-search-words-heading">
          <h4 id={`${sizeId}-words`}>{copy.wordSearchHint}</h4>
          <span className="wb-count">{wordRows.filter(row => row.value.trim()).length}</span>
        </div>
        <p id={`${sizeId}-hint`} className="wb-help">{copy.wordSearchEntryHint}</p>
        <div className="wb-search-word-grid">
          {wordRows.map((row, index) => <div className="wb-search-word" key={row.id}>
            <span className="wb-search-word-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <input ref={element => { if (element) wordInputs.current.set(row.id, element); else wordInputs.current.delete(row.id); }}
              aria-label={`${copy.searchWord} ${index + 1}`} value={row.value} placeholder="cat" autoComplete="off"
              onChange={e => updateWords(wordRows.map(item => item.id === row.id ? { ...item, value: e.target.value } : item))}
              onKeyDown={e => {
                if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                e.preventDefault();
                if (index < wordRows.length - 1) wordInputs.current.get(wordRows[index + 1].id)?.focus();
                else addWord();
              }} />
            <button type="button" className="wb-pair-image-remove" aria-label={`${copy.removeSearchWord} ${index + 1}`}
              disabled={wordRows.length === 1 && !row.value} onClick={() => removeWord(index)}><X size={15} aria-hidden="true" /></button>
          </div>)}
        </div>
        <button type="button" className="wb-button wb-search-word-add" onClick={addWord}><Plus size={16} aria-hidden="true" />{copy.addSearchWord}</button>
      </div>
      <div className="wb-field">
        <label htmlFor={sizeId}>{copy.fieldSize}</label>
        <div className="wb-grid-size">
          <button type="button" aria-label={copy.decreaseFieldSize} disabled={size <= 6} onClick={() => changeSize(size - 1)}><Minus size={16} aria-hidden="true" /></button>
          <div className="wb-grid-size-value">
            <input id={sizeId} type="number" min={6} max={14} step={1} value={size} aria-valuetext={`${size} × ${size}`}
              onChange={e => changeSize(parseInt(e.target.value))} />
            <span aria-hidden="true"><span>×</span> {size}</span>
          </div>
          <button type="button" aria-label={copy.increaseFieldSize} disabled={size >= 14} onClick={() => changeSize(size + 1)}><Plus size={16} aria-hidden="true" /></button>
        </div>
      </div>
    </div>
  );
}

const speakingModes = [
  'repeat_word',
  'read_sentence',
  'name_picture',
  'answer_question',
  'describe_animal',
  'speak_20_seconds',
] as const;
type SpeakingMode = typeof speakingModes[number];
type SpeakingPayload = Partial<{ mode: SpeakingMode; prompt: string; target: string; image: string; audio: string; seconds: number }>;

const speakingModeLabel = (lang: Lang, mode: SpeakingMode) => {
  const copy = c(lang);
  return {
    repeat_word: copy.speakingRepeatWord,
    read_sentence: copy.speakingReadSentence,
    name_picture: copy.speakingNamePicture,
    answer_question: copy.speakingAnswerQuestion,
    describe_animal: copy.speakingDescribeAnimal,
    speak_20_seconds: copy.speakingTwentySeconds,
  }[mode];
};

function SpeakingEditor({ payload, onChange, lang }: { payload: SpeakingPayload; onChange: (p: SpeakingPayload) => void; lang: Lang }) {
  const copy = c(lang);
  const secondsId = useId();
  const mode = payload?.mode || 'repeat_word';
  const seconds = payload?.seconds || (mode === 'speak_20_seconds' ? 20 : 12);
  const update = (patch: SpeakingPayload) => onChange({ ...payload, ...patch });
  const fieldConfig: Record<SpeakingMode, {
    promptLabel: string;
    targetLabel: string;
    promptPlaceholder: string;
    targetPlaceholder: string;
    targetHint: string;
    showPrompt: boolean;
    showImage: boolean;
  }> = {
    repeat_word: {
      promptLabel: copy.speakingPrompt,
      targetLabel: copy.speakingWordField,
      promptPlaceholder: 'Listen and repeat',
      targetPlaceholder: 'elephant',
      targetHint: copy.speakingTargetHint,
      showPrompt: false,
      showImage: true,
    },
    read_sentence: {
      promptLabel: copy.speakingPrompt,
      targetLabel: copy.speakingSentenceField,
      promptPlaceholder: 'Read the sentence',
      targetPlaceholder: 'The elephant is big.',
      targetHint: copy.speakingTargetHint,
      showPrompt: false,
      showImage: false,
    },
    name_picture: {
      promptLabel: copy.speakingPictureHint,
      targetLabel: copy.speakingCorrectWord,
      promptPlaceholder: 'Look at the picture. What is it?',
      targetPlaceholder: 'elephant',
      targetHint: copy.speakingHiddenHint,
      showPrompt: false,
      showImage: true,
    },
    answer_question: {
      promptLabel: copy.speakingQuestionField,
      targetLabel: copy.speakingTarget,
      promptPlaceholder: 'What animal is very big?',
      targetPlaceholder: 'elephant',
      targetHint: copy.speakingHiddenHint,
      showPrompt: true,
      showImage: false,
    },
    describe_animal: {
      promptLabel: copy.speakingAnimalPrompt,
      targetLabel: copy.speakingKeywords,
      promptPlaceholder: 'Describe the animal in the picture',
      targetPlaceholder: 'big, gray, long nose',
      targetHint: copy.speakingHiddenHint,
      showPrompt: true,
      showImage: true,
    },
    speak_20_seconds: {
      promptLabel: copy.speakingTopic,
      targetLabel: copy.speakingKeywords,
      promptPlaceholder: 'Tell me about your favorite animal',
      targetPlaceholder: 'animal, color, can',
      targetHint: copy.speakingTargetHint,
      showPrompt: true,
      showImage: false,
    },
  };
  const config = fieldConfig[mode];

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-pink-100 bg-gradient-to-r from-pink-50 via-white to-purple-50 p-3">
        <div className="mb-2 flex items-center gap-2 font-body text-xs font-800 uppercase tracking-wider text-pink-500">
          <Mic className="h-4 w-4" /> {copy.speakingHint}
        </div>
        <label className="mb-1 block text-xs font-body font-700 text-purple-500">{copy.speakingMode}</label>
        <Select value={mode} onValueChange={value => {
          const nextMode = value as SpeakingMode;
          update({
            mode: nextMode,
            prompt: '',
            target: '',
            image: ['repeat_word', 'name_picture', 'describe_animal'].includes(nextMode) ? payload?.image : undefined,
            seconds: nextMode === 'speak_20_seconds' ? 20 : 12,
          });
        }}>
          <SelectTrigger className="h-11 rounded-2xl border border-pink-100 bg-white/95 px-3 font-body text-sm font-extrabold text-purple-700 shadow-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="wb-studio wb-options">
            {speakingModes.map(value => (
              <SelectItem key={value} value={value} className="rounded-xl py-2 font-body text-sm font-bold text-purple-700 focus:bg-pink-50 focus:text-purple-800">
                {speakingModeLabel(lang, value)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {config.showPrompt && (
        <div>
          <label className="mb-1 block text-xs font-body font-700 text-purple-500">{config.promptLabel}</label>
          <textarea
            value={payload?.prompt || ''}
            onChange={e => update({ prompt: e.target.value })}
            rows={2}
            className="input-magic w-full !text-sm"
            aria-label={config.promptLabel}
            placeholder={config.promptPlaceholder}
          />
        </div>
      )}

      <div>
        <label className="mb-1 block text-xs font-body font-700 text-purple-500">{config.targetLabel}</label>
        <input
          type="text"
          value={payload?.target || ''}
          onChange={e => update({ target: e.target.value })}
          aria-label={config.targetLabel}
          className="input-magic w-full !text-sm"
          placeholder={config.targetPlaceholder}
        />
        <p className="mt-1 text-xs text-purple-400">{config.targetHint}</p>
      </div>

      <div className="wb-speaking-controls">
        {config.showImage && (
          <div className="wb-field">
            <span>{copy.speakingImage}</span>
            {payload?.image ? (
              <div className="wb-odd-image-preview">
                <AssetImg path={payload.image} className="h-12 w-14 object-contain" />
                <button type="button" aria-label={copy.deletePhoto} title={copy.deletePhoto} onClick={() => update({ image: undefined })} className="wb-icon wb-pair-image-remove">
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <UploadButton lang={lang} className="wb-pair-upload" label={copy.speakingImage} onUploaded={path => update({ image: path })} />
            )}
          </div>
        )}
        <div className="wb-field">
          <span>{copy.speakingAudio}</span>
          <div className="flex flex-wrap items-center gap-2">
            <UploadButton lang={lang} accept="audio/*" className="wb-pair-upload" label={payload?.audio ? copy.replaceAudio : copy.uploadAudio} onUploaded={path => update({ audio: path })} />
            {payload?.audio && (
              <button type="button" aria-label={copy.removeAudio} title={copy.removeAudio} onClick={() => update({ audio: undefined })} className="wb-icon wb-pair-image-remove">
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
        <div className="wb-field wb-response-time">
          <label htmlFor={secondsId}>{copy.speakingSeconds}</label>
          <div className="wb-response-stepper">
            <button type="button" aria-label={copy.decreaseSpeakingTime} disabled={seconds <= 5} onClick={() => update({ seconds: Math.max(5, seconds - 1) })}>
              <Minus size={16} aria-hidden="true" />
            </button>
            <div className="wb-response-value">
              <input id={secondsId} type="number" min={5} max={60} step={1} inputMode="numeric" value={seconds}
                aria-describedby={`${secondsId}-range`}
                onChange={e => update({ seconds: Math.max(5, Math.min(60, parseInt(e.target.value) || 12)) })} />
              <span aria-hidden="true">{copy.secondsUnit}</span>
            </div>
            <button type="button" aria-label={copy.increaseSpeakingTime} disabled={seconds >= 60} onClick={() => update({ seconds: Math.min(60, seconds + 1) })}>
              <Plus size={16} aria-hidden="true" />
            </button>
          </div>
          <small id={`${secondsId}-range`}>5–60 {copy.secondsUnit}</small>
        </div>
      </div>
    </div>
  );
}

function ConnectDotsEditor({ payload, onChange, lang }: { payload: EditorPayload; onChange: (p: EditorPayload) => void; lang: Lang }) {
  const copy = c(lang);
  const points: Array<{ x: number; y: number; order: number }> = payload?.points || [];
  const update = (next: typeof points) => onChange({ ...payload, points: [...next].sort((a, b) => a.order - b.order) });
  const addPoint = () => {
    const order = points.length + 1;
    update([...points, {
      order,
      x: Math.min(88, 15 + ((order - 1) * 16) % 70),
      y: 25 + ((order - 1) % 3) * 20,
    }]);
  };
  return (
    <div className="space-y-3">
      <p className="text-xs text-purple-500">{copy.dotsHint}</p>
      {points.map((point, i) => (
        <div key={`${point.order}-${i}`} className="grid grid-cols-[2rem_1fr_1fr_2rem] items-center gap-2 rounded-2xl border border-purple-100 bg-white p-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-100 text-xs font-900 text-purple-700">#{point.order}</span>
          <input
            type="number"
            min={0}
            max={100}
            value={point.x}
            onChange={e => update(points.map((p, idx) => idx === i ? { ...p, x: Math.max(0, Math.min(100, parseInt(e.target.value) || 0)) } : p))}
            className="input-magic !py-1 !text-sm"
            placeholder="x"
          />
          <input
            type="number"
            min={0}
            max={100}
            value={point.y}
            onChange={e => update(points.map((p, idx) => idx === i ? { ...p, y: Math.max(0, Math.min(100, parseInt(e.target.value) || 0)) } : p))}
            className="input-magic !py-1 !text-sm"
            placeholder="y"
          />
          <button onClick={() => update(points.filter((_, idx) => idx !== i).map((p, idx) => ({ ...p, order: idx + 1 })))} className="rounded-xl p-2 text-red-400 transition hover:bg-red-50 wb-trash">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      <button onClick={addPoint} className="inline-flex items-center gap-1 rounded-xl bg-purple-100 px-3 py-1.5 text-xs font-700 text-purple-700 transition hover:bg-purple-200">
        <Plus className="h-3 w-3" /> {copy.addPoint}
      </button>
    </div>
  );
}

function SpotCountEditor({ payload, onChange, lang }: { payload: EditorPayload; onChange: (p: EditorPayload) => void; lang: Lang }) {
  const copy = c(lang);
  const spots: Array<{ x: number; y: number; r: number }> = payload?.spots || [];
  const update = (next: typeof spots) => onChange({ ...payload, spots: next, expected_count: next.length });
  const addSpot = () => {
    const index = spots.length;
    update([...spots, {
      x: Math.min(88, 18 + (index * 17) % 70),
      y: 25 + (index % 3) * 22,
      r: 8,
    }]);
  };
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-purple-100 bg-white p-3">
        <p className="mb-2 text-xs text-purple-500">{copy.spotHint}</p>
        {payload?.background_url ? (
          <div className="flex items-center gap-3">
            <AssetImg path={payload.background_url} className="h-16 w-24 rounded-xl object-cover" />
            <button onClick={() => onChange({ ...payload, background_url: undefined })} className="rounded-xl bg-red-50 px-3 py-1.5 text-xs font-800 text-red-500">{copy.deletePhoto}</button>
          </div>
        ) : (
          <UploadButton lang={lang} onUploaded={path => onChange({ ...payload, background_url: path })} />
        )}
      </div>
      {spots.map((spot, i) => (
        <div key={i} className="grid grid-cols-[2rem_1fr_1fr_1fr_2rem] items-center gap-2 rounded-2xl border border-purple-100 bg-white p-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-pink-100 text-xs font-900 text-pink-600">#{i + 1}</span>
          {(['x', 'y', 'r'] as const).map(key => (
            <input
              key={key}
              type="number"
              min={key === 'r' ? 2 : 0}
              max={key === 'r' ? 30 : 100}
              value={spot[key]}
              onChange={e => update(spots.map((s, idx) => idx === i ? {
                ...s,
                [key]: Math.max(key === 'r' ? 2 : 0, Math.min(key === 'r' ? 30 : 100, parseInt(e.target.value) || 0)),
              } : s))}
              className="input-magic !py-1 !text-sm"
              placeholder={key}
            />
          ))}
          <button onClick={() => update(spots.filter((_, idx) => idx !== i))} className="rounded-xl p-2 text-red-400 transition hover:bg-red-50 wb-trash">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      <button onClick={addSpot} className="inline-flex items-center gap-1 rounded-xl bg-purple-100 px-3 py-1.5 text-xs font-700 text-purple-700 transition hover:bg-purple-200">
        <Plus className="h-3 w-3" /> {copy.addObject}
      </button>
    </div>
  );
}

function DigitalColoringEditor({ payload, onChange, lang }: { payload: EditorPayload; onChange: (p: EditorPayload) => void; lang: Lang }) {
  const copy = c(lang);
  const palette: Array<{ code: string; color: string }> = payload?.palette || [];
  const regions: Array<{ id: string; code: string; label?: string; x?: number; y?: number; size?: number }> = payload?.regions || [];
  const updatePalette = (next: typeof palette) => onChange({ ...payload, palette: next });
  const updateRegions = (next: typeof regions) => onChange({ ...payload, regions: next });
  const clampPercent = (value: number, fallback: number) => Math.max(0, Math.min(100, Number.isFinite(value) ? value : fallback));
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-purple-100 bg-white p-3">
        <div className="mb-2 text-xs font-800 uppercase tracking-wider text-purple-500">{copy.coloringImage}</div>
        {payload?.image ? (
          <div className="flex flex-wrap items-center gap-3">
            <AssetImg path={payload.image} className="h-24 w-36 rounded-2xl object-cover" />
            <button type="button" onClick={() => onChange({ ...payload, image: undefined })} className="rounded-xl bg-red-50 px-3 py-1.5 text-xs font-800 text-red-500">{copy.deletePhoto}</button>
          </div>
        ) : (
          <UploadButton lang={lang} onUploaded={path => onChange({ ...payload, image: path })} />
        )}
      </div>
      <div className="rounded-2xl border border-purple-100 bg-white p-3">
        <div className="mb-2 text-xs font-800 uppercase tracking-wider text-purple-500">{copy.palette}</div>
        <div className="space-y-2">
          {palette.map((item, i) => (
            <div key={i} className="grid grid-cols-[3rem_1fr_2rem] items-center gap-2">
              <input
                type="color"
                value={item.color || '#f472b6'}
                onChange={e => updatePalette(palette.map((p, idx) => idx === i ? { ...p, color: e.target.value } : p))}
                className="h-10 w-12 cursor-pointer rounded-xl border border-purple-100 bg-white p-1"
              />
              <input
                value={item.code || ''}
                onChange={e => updatePalette(palette.map((p, idx) => idx === i ? { ...p, code: e.target.value } : p))}
                className="input-magic !py-1 !text-sm"
                placeholder={copy.colorCode}
              />
              <button onClick={() => updatePalette(palette.filter((_, idx) => idx !== i))} className="rounded-xl p-2 text-red-400 transition hover:bg-red-50 wb-trash">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
        <button onClick={() => updatePalette([...palette, { code: String(palette.length + 1), color: ['#f472b6', '#a78bfa', '#60a5fa', '#34d399'][palette.length % 4] }])}
          className="mt-2 inline-flex items-center gap-1 rounded-xl bg-purple-100 px-3 py-1.5 text-xs font-700 text-purple-700 transition hover:bg-purple-200">
          <Plus className="h-3 w-3" /> {copy.addColor}
        </button>
      </div>
      <div className="rounded-2xl border border-purple-100 bg-white p-3">
        <div className="mb-2 text-xs font-800 uppercase tracking-wider text-purple-500">{copy.regions}</div>
        <p className="mb-2 text-xs text-purple-400">{copy.regionHint}</p>
        <div className="space-y-2">
          {regions.map((region, i) => (
            <div key={region.id || i} className="grid gap-2 rounded-2xl border border-purple-50 bg-purple-50/50 p-2 sm:grid-cols-[2.25rem_1.4fr_0.8fr_0.7fr_0.7fr_0.7fr_2rem] sm:items-center">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-pink-100 text-xs font-900 text-pink-600">#{i + 1}</span>
              <input
                value={region.label || ''}
                onChange={e => updateRegions(regions.map((r, idx) => idx === i ? { ...r, label: e.target.value } : r))}
                className="input-magic !py-1 !text-sm"
                placeholder={copy.coloringRegionName}
              />
              <input
                value={region.code || ''}
                onChange={e => updateRegions(regions.map((r, idx) => idx === i ? { ...r, code: e.target.value } : r))}
                className="input-magic !py-1 !text-sm"
                placeholder={copy.code}
              />
              <input
                type="number"
                min={0}
                max={100}
                value={region.x ?? 50}
                onChange={e => updateRegions(regions.map((r, idx) => idx === i ? { ...r, x: clampPercent(parseInt(e.target.value), 50) } : r))}
                className="input-magic !py-1 !text-sm"
                placeholder={copy.coloringRegionX}
              />
              <input
                type="number"
                min={0}
                max={100}
                value={region.y ?? 50}
                onChange={e => updateRegions(regions.map((r, idx) => idx === i ? { ...r, y: clampPercent(parseInt(e.target.value), 50) } : r))}
                className="input-magic !py-1 !text-sm"
                placeholder={copy.coloringRegionY}
              />
              <input
                type="number"
                min={8}
                max={34}
                value={region.size ?? 16}
                onChange={e => updateRegions(regions.map((r, idx) => idx === i ? { ...r, size: Math.max(8, Math.min(34, parseInt(e.target.value) || 16)) } : r))}
                className="input-magic !py-1 !text-sm"
                placeholder={copy.coloringRegionSize}
              />
              <button onClick={() => updateRegions(regions.filter((_, idx) => idx !== i))} className="rounded-xl p-2 text-red-400 transition hover:bg-red-50 wb-trash">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
        <button onClick={() => updateRegions([...regions, {
          id: `region-${regions.length + 1}`,
          label: '',
          code: palette[regions.length % Math.max(1, palette.length)]?.code || '1',
          x: 30 + (regions.length % 3) * 20,
          y: 35 + (regions.length % 2) * 22,
          size: 16,
        }])}
          className="mt-2 inline-flex items-center gap-1 rounded-xl bg-purple-100 px-3 py-1.5 text-xs font-700 text-purple-700 transition hover:bg-purple-200">
          <Plus className="h-3 w-3" /> {copy.addRegion}
        </button>
      </div>
    </div>
  );
}

function TrueFalseEditor({ payload, onChange, lang }: { payload: EditorPayload; onChange: (p: EditorPayload) => void; lang: Lang }) {
  const copy = c(lang);
  const statements: Array<{ text: string; is_true: boolean; image?: string }> = payload?.statements || [];
  const update = (next: typeof statements) => onChange({ ...payload, statements: next });
  return (
    <div className="space-y-3">
      <p className="text-xs text-purple-500">{copy.trueFalseHint}</p>
      {statements.map((statement, i) => (
        <div key={i} className="grid gap-2 rounded-2xl border border-purple-100 bg-white p-2 sm:grid-cols-[2rem_auto_1fr_auto_2rem] sm:items-center">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-xs font-900 text-emerald-700">#{i + 1}</span>
          <div className="flex items-center gap-2">
            {statement.image ? (
              <>
                <AssetImg path={statement.image} className="h-12 w-16 rounded-xl object-cover shadow-sm" />
                <button
                  type="button"
                  onClick={() => update(statements.map((item, idx) => idx === i ? { ...item, image: undefined } : item))}
                  className="wb-text-danger wb-trash wb-task-trash"
                >
                  <Trash2 size={14} />
                  {copy.deletePhoto}
                </button>
              </>
            ) : (
              <UploadButton lang={lang} className="wb-pair-upload" onUploaded={path => update(statements.map((item, idx) => idx === i ? { ...item, image: path } : item))} />
            )}
          </div>
          <input
            value={statement.text || ''}
            onChange={e => update(statements.map((item, idx) => idx === i ? { ...item, text: e.target.value } : item))}
            className="input-magic !py-1 !text-sm"
            placeholder={copy.statement}
          />
          <div className="wb-answer-options">
            {[true, false].map(value => <label key={String(value)}>
              <input type="radio" aria-label={`${copy.statement} ${i + 1}: ${value ? copy.isTrue : studioCopy(lang).falseAnswer}`} checked={!!statement.is_true === value}
                onChange={() => update(statements.map((item, idx) => idx === i ? { ...item, is_true: value } : item))} />
              {value ? copy.isTrue : studioCopy(lang).falseAnswer}
            </label>)}
          </div>
          <button onClick={() => update(statements.filter((_, idx) => idx !== i))} className="rounded-xl p-2 text-red-400 transition hover:bg-red-50 wb-trash wb-task-trash">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      <button onClick={() => update([...statements, { text: '', is_true: true }])} className="wb-theory-add-word inline-flex items-center gap-1 rounded-xl bg-purple-100 px-3 py-1.5 text-xs font-700 text-purple-700 transition hover:bg-purple-200">
        <Plus className="h-3 w-3" /> {copy.addStatement}
      </button>
    </div>
  );
}

function ShopNumberInput({ value, onChange, label, lang, id }: {
  value: number; onChange: (value: number) => void; label: string; lang: Lang; id?: string;
}) {
  const copy = c(lang);
  return (
    <div className="wb-shop-stepper">
      <button type="button" aria-label={`${copy.decreaseShopValue}: ${label}`} disabled={value <= 0} onClick={() => onChange(Math.max(0, value - 1))}>
        <Minus size={15} aria-hidden="true" />
      </button>
      <input id={id} type="number" min={0} aria-label={label} value={value} inputMode="decimal"
        onChange={e => onChange(Math.max(0, Number(e.target.value) || 0))} />
      <button type="button" aria-label={`${copy.increaseShopValue}: ${label}`} onClick={() => onChange(value + 1)}>
        <Plus size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

function MiniShopEditor({ payload, onChange, lang }: { payload: EditorPayload; onChange: (p: EditorPayload) => void; lang: Lang }) {
  const copy = c(lang);
  const targetId = useId();
  const items: Array<{ name?: string; price?: number; image?: string }> = payload?.items || [];
  const updateItems = (next: typeof items) => onChange({ ...payload, items: next });
  return (
    <div className="space-y-3">
      <p className="text-xs text-purple-500">{copy.miniShopHint}</p>
      <div className="wb-field wb-shop-target">
        <label htmlFor={targetId}>{copy.targetTotal}</label>
        <ShopNumberInput id={targetId} lang={lang} label={copy.targetTotal} value={payload?.target_total ?? 0}
          onChange={target_total => onChange({ ...payload, target_total })} />
      </div>
      {items.map((item, i) => (
        <div key={i} className="wb-shop-item">
          <span className="wb-shop-item-number">#{i + 1}</span>
          <input
            value={item.name || ''}
            onChange={e => updateItems(items.map((it, idx) => idx === i ? { ...it, name: e.target.value } : it))}
            className="input-magic wb-shop-name !py-1 !text-sm"
            aria-label={`${copy.itemName} ${i + 1}`}
            placeholder={copy.itemName}
          />
          <ShopNumberInput lang={lang} label={`${copy.itemPrice}: ${copy.itemName} ${i + 1}`} value={item.price ?? 0}
            onChange={price => updateItems(items.map((it, idx) => idx === i ? { ...it, price } : it))} />
          <div className="wb-shop-photo">
            {item.image ? (
              <div className="wb-odd-image-preview">
                <AssetImg path={item.image} className="h-12 w-14 object-contain" />
                <button type="button" aria-label={`${copy.deletePhoto}: ${copy.itemName} ${i + 1}`} title={copy.deletePhoto}
                  onClick={() => updateItems(items.map((it, idx) => idx === i ? { ...it, image: undefined } : it))}
                  className="wb-icon wb-pair-image-remove wb-trash wb-task-trash">
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <UploadButton lang={lang} className="wb-pair-upload" onUploaded={path => updateItems(items.map((it, idx) => idx === i ? { ...it, image: path } : it))} />
            )}
          </div>
          <button type="button" aria-label={`${studioCopy(lang).delete}: ${copy.itemName} ${i + 1}`}
            onClick={() => updateItems(items.filter((_, idx) => idx !== i))} className="wb-icon wb-trash wb-task-trash wb-shop-remove">
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>
      ))}
      <button type="button" onClick={() => updateItems([...items, { name: '', price: 1 }])} className="wb-theory-add-word inline-flex items-center gap-1 rounded-xl bg-purple-100 px-3 py-1.5 text-xs font-700 text-purple-700 transition hover:bg-purple-200">
        <Plus className="h-3 w-3" /> {copy.addItem}
      </button>
    </div>
  );
}

// ---------- Task card ----------
function withoutTaskHints(payload: EditorPayload): EditorPayload {
  const cleanPayload = { ...(payload || {}) };
  delete cleanPayload.hint;
  if (Array.isArray(cleanPayload.statements)) {
    cleanPayload.statements = cleanPayload.statements.map((statement: any) => {
      const cleanStatement = { ...(statement || {}) };
      delete cleanStatement.hint;
      return cleanStatement;
    });
  }
  return cleanPayload;
}

function TaskCard({ task, index, initiallyExpanded, onDelete, onChange, lang }: { task: InteractiveTask; index: number; initiallyExpanded?: boolean; onDelete: () => Promise<void>; onChange: (p: EditorPayload) => Promise<void>; lang: Lang }) {
  const def = MECHANICS.find(m => m.id === task.mechanic_type);
  const copy = c(lang);
  const ui = studioCopy(lang);
  const mCopy = mechanicText(lang, task.mechanic_type);
  const [payload, setPayload] = useState<EditorPayload>(task.payload_json || {});
  const [dirty, setDirty] = useState(false);
  const [expanded, setExpanded] = useState(initiallyExpanded || false);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  useUnsavedWarning(dirty);
  const update = (p: EditorPayload) => { setPayload(p); setDirty(true); };
  const save = async () => {
    if (saving) return;
    setSaving(true);
    try { const cleanPayload = withoutTaskHints(payload); await onChange(cleanPayload); setPayload(cleanPayload); setDirty(false); toast.success(copy.taskSaved); }
    catch (error) { toast.error(errorText(error, ui.error)); }
    finally { setSaving(false); }
  };
  return <section className="wb-task">
    <div className="wb-task-heading">
      <button className="wb-task-toggle" aria-expanded={expanded} aria-controls={`task-${task.id}`} onClick={() => setExpanded(!expanded)}>
        <span className="wb-icon-tile" aria-hidden="true">{taskCatalogStickers[task.mechanic_type]
          ? <img className="wb-catalog-sticker" src={`/dashboard/workbook-task-stickers/${taskCatalogStickers[task.mechanic_type]}`} alt="" width={34} height={34} />
          : def?.emoji}</span>
        <span><small>{ui.task} {index + 1}</small><strong>{mCopy.label}</strong></span>
        <span className={`wb-status ${dirty ? 'wb-status--dirty' : ''}`}>{dirty ? ui.unsaved : ui.saved}</span>
        <ChevronDown size={17} className={expanded ? 'wb-chevron-open' : ''} />
      </button>
      <button aria-label={`${ui.delete}: ${mCopy.label}`} onClick={() => setConfirmOpen(true)} className="wb-icon wb-icon--danger wb-trash wb-task-trash"><Trash2 size={16} /></button>
    </div>
    <div id={`task-${task.id}`} hidden={!expanded} className="wb-task-body">
      <p className="wb-help">{mCopy.description}</p>
      <fieldset disabled={saving} className="wb-mechanic-fields">
      {task.mechanic_type === 'matching' || task.mechanic_type === 'word_lego'
        ? <PairEditor payload={payload} onChange={update} lang={lang} />
        : task.mechanic_type === 'fill_letters'
          ? <FillBlanksEditor payload={payload} onChange={update} lang={lang} />
        : task.mechanic_type === 'anagram_unscramble'
          ? <AnagramEditor payload={payload} onChange={update} lang={lang} />
        : task.mechanic_type === 'odd_one_out'
          ? <OddOneOutEditor payload={payload} onChange={update} lang={lang} />
        : task.mechanic_type === 'category_sorting'
          ? <CategorySortingEditor payload={payload} onChange={update} lang={lang} />
        : task.mechanic_type === 'cipher_decoder'
          ? <CipherEditor payload={payload} onChange={update} lang={lang} />
        : task.mechanic_type === 'word_search'
          ? <WordSearchEditor payload={payload} onChange={update} lang={lang} />
        : task.mechanic_type === 'speaking_practice'
          ? <SpeakingEditor payload={payload} onChange={update} lang={lang} />
        : task.mechanic_type === 'connect_dots'
          ? <ConnectDotsEditor payload={payload} onChange={update} lang={lang} />
        : task.mechanic_type === 'spot_and_count'
          ? <SpotCountEditor payload={payload} onChange={update} lang={lang} />
        : task.mechanic_type === 'digital_coloring'
          ? <DigitalColoringEditor payload={payload} onChange={update} lang={lang} />
        : task.mechanic_type === 'true_false'
          ? <TrueFalseEditor payload={payload} onChange={update} lang={lang} />
        : task.mechanic_type === 'mini_shop'
          ? <MiniShopEditor payload={payload} onChange={update} lang={lang} />
        : <div className="text-xs text-purple-400 italic bg-purple-50 rounded-xl p-3 text-center">🚧 {copy.mechanicWip} «{mCopy.label}» {copy.wipSuffix}</div>}
      </fieldset>
      <div className="wb-savebar"><span role="status">{dirty ? ui.unsaved : ui.saved}</span>
        <button onClick={save} disabled={!dirty || saving} className={primaryBtn}>{saving ? ui.saving : copy.save}</button>
      </div>
    </div>
    <ConfirmDelete open={confirmOpen} onOpenChange={setConfirmOpen} title={copy.deleteTaskTitle}
      description={`${copy.deleteTaskDescPrefix} «${mCopy.label}» ${copy.deleteTaskDescSuffix}`} lang={lang} onConfirm={onDelete} />
  </section>;
}

// ---------- Add-task dialog ----------
const taskCatalogStickers: Partial<Record<MechanicType, string>> = {
  word_lego: 'puzzle-piece.png',
  matching: 'puzzle-pair.png',
  odd_one_out: 'odd-one-out.png',
  fill_letters: 'letter-blocks.png',
  category_sorting: 'folder.png',
  word_search: 'magnifier.png',
  anagram_unscramble: 'abc-block.png',
  speaking_practice: 'microphone.png',
  cipher_decoder: 'key.png',
  true_false: 'check.png',
  mini_shop: 'shopping-bag.png',
};
const mechanicGroups = {
  words: ['word_lego', 'fill_letters', 'word_search', 'anagram_unscramble', 'cipher_decoder'],
  logic: ['matching', 'odd_one_out', 'category_sorting', 'true_false', 'mini_shop'],
  speech: ['speaking_practice'],
};
function AddTaskDialog({ open, onOpenChange, onPick, lang }: { open: boolean; onOpenChange: (v: boolean) => void; onPick: (m: MechanicType) => Promise<void>; lang: Lang }) {
  const copy = c(lang);
  const ui = studioCopy(lang);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<'allTasks' | keyof typeof mechanicGroups>('allTasks');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setQuery(''); setGroup('allTasks'); } }, [open]);
  const mechanics = MECHANICS.filter(m => !HIDDEN_MECHANICS.includes(m.id)
    && (group === 'allTasks' || mechanicGroups[group].includes(m.id))
    && `${mechanicText(lang, m.id).label} ${mechanicText(lang, m.id).description}`.toLocaleLowerCase().includes(query.toLocaleLowerCase().trim()));
  return <Dialog open={open} onOpenChange={value => { if (!busy) onOpenChange(value); }}>
    <DialogContent className="wb-studio wb-dialog wb-catalog" showCloseButton={false}>
      <DialogClose className="wb-catalog-close" disabled={busy} aria-label={lang === 'ru' ? 'Закрыть' : lang === 'ua' ? 'Закрити' : 'Close'}>
        <X size={20} aria-hidden="true" />
      </DialogClose>
      <DialogHeader><DialogTitle>{copy.addTaskTitle}</DialogTitle><DialogDescription>{ui.taskCatalogHint}</DialogDescription></DialogHeader>
      <StudioSearch value={query} onChange={setQuery} label={ui.searchTasks} />
      <div className="wb-segments" aria-label={copy.addTaskTitle}>
        {(['allTasks', 'words', 'logic', 'speech'] as const).map(key => <button key={key} aria-pressed={group === key} onClick={() => setGroup(key)}>{ui[key]}</button>)}
      </div>
      <div className="wb-catalog-grid">
        {mechanics.map(m => <button className="wb-mechanic-option" key={m.id} disabled={busy} onClick={async () => {
          setBusy(true);
          try { await onPick(m.id); onOpenChange(false); }
          catch (error) { toast.error(errorText(error, ui.error)); }
          finally { setBusy(false); }
        }}><span className="wb-icon-tile" aria-hidden="true">{taskCatalogStickers[m.id]
          ? <img className="wb-catalog-sticker" src={`/dashboard/workbook-task-stickers/${taskCatalogStickers[m.id]}`} alt="" width={34} height={34} />
          : m.emoji}</span><strong>{mechanicText(lang, m.id).label}</strong><span>{mechanicText(lang, m.id).description}</span><Plus size={16} /></button>)}
        {!mechanics.length && <p className="wb-empty">{ui.noResults}</p>}
      </div>
      {busy && <p role="status" className="wb-help">{ui.saving}</p>}
    </DialogContent>
  </Dialog>;
}

function LessonRewardPicker({ value, onChange, disabled, busy = false, lang }: {
  value: number; onChange: (value: number) => void; disabled: boolean; busy?: boolean; lang: Lang;
}) {
  const inputId = useId();
  const selected = disabled ? 0 : Math.max(1, Math.min(5, Math.round(value) || 5));
  const ui = studioCopy(lang);
  return <fieldset className="wb-reward-field" disabled={disabled || busy}>
    <label htmlFor={inputId}><Star size={14} className="wb-rating-star" aria-hidden="true" /> {c(lang).reward}</label>
    <div className="wb-reward-stepper" data-disabled={disabled} title={disabled ? c(lang).rewardUnavailable : undefined}>
      <button type="button" aria-label={ui.decreaseReward} disabled={selected <= 1} onClick={() => onChange(selected - 1)}><Minus size={14} aria-hidden="true" /></button>
      <input id={inputId} type="number" min={disabled ? 0 : 1} max={5} step={1} value={selected}
        onChange={event => onChange(Math.max(1, Math.min(5, Math.round(event.target.valueAsNumber) || 1)))} />
      <button type="button" aria-label={ui.increaseReward} disabled={selected >= 5} onClick={() => onChange(selected + 1)}><Plus size={14} aria-hidden="true" /></button>
    </div>
  </fieldset>;
}

// ---------- Add-lesson dialog ----------
function AddLessonDialog({ open, onOpenChange, onCreate, defaultNumber, lang }: {
  open: boolean; onOpenChange: (v: boolean) => void; defaultNumber: number; lang: Lang;
  onCreate: (data: { title: string; type: LessonKind; stars: number }) => Promise<void>;
}) {
  const copy = c(lang);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<LessonKind>('practice');
  const [stars, setStars] = useState(5);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setTitle(`${copy.lessonDefault} ${defaultNumber}`); setType('practice'); setStars(5); } }, [open, defaultNumber, copy.lessonDefault]);
  const rewardable = canReward(type);
  const submit = async () => {
    if (!title.trim() || busy) return;
    setBusy(true);
    try { await onCreate({ title: title.trim(), type, stars: rewardable ? stars : 0 }); onOpenChange(false); }
    catch (error) { toast.error(errorText(error, studioCopy(lang).error)); }
    finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={value => { if (!busy) onOpenChange(value); }}>
      <DialogContent className="wb-studio wb-dialog wb-lesson-dialog" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{copy.newLesson}</DialogTitle><DialogDescription>{studioCopy(lang).nameHint}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="text-xs font-body font-600 text-purple-600 mb-1 block">{copy.lessonTitle}</label>
            <input aria-label={copy.lessonTitle} disabled={busy} autoFocus value={title} onChange={e => setTitle(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && title.trim()) submit(); }}
              className="input-magic wb-lesson-title w-full" placeholder={copy.lessonTitlePlaceholder} />
          </div>
          <div>
            <label className="text-xs font-body font-600 text-purple-600 mb-1 block">{copy.lessonType}</label>
            <div className="grid grid-cols-2 gap-2">
              {LESSON_KINDS.map(k => (
                <button disabled={busy} key={k} aria-pressed={type === k} onClick={() => setType(k)}
                  className="wb-lesson-kind">
                  {lessonKindLabel(lang, k)}
                </button>
              ))}
            </div>
          </div>
          <div>
            <LessonRewardPicker value={stars} onChange={setStars} disabled={!rewardable} busy={busy} lang={lang} />
            <p className="wb-help mt-2">{rewardable ? studioCopy(lang).rewardHint : copy.rewardUnavailable}</p>
          </div>
        </div>
        <DialogFooter className="gap-2">
          <button disabled={busy} onClick={() => onOpenChange(false)} className={ghostBtn}>{copy.cancel}</button>
          <button onClick={submit} disabled={!title.trim() || busy} className={primaryBtn}>{busy ? '…' : copy.create}</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Add-unit dialog ----------
function AddUnitDialog({ open, onOpenChange, onCreate, lang }: {
  open: boolean; onOpenChange: (v: boolean) => void; onCreate: (title: string, emoji: string, imagePath?: string) => Promise<void>; lang: Lang;
}) {
  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState('🏝️');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [uploadedPhoto, setUploadedPhoto] = useState<string | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const text = (ru: string, ua: string, en: string) => lang === 'ru' ? ru : lang === 'ua' ? ua : en;
  const emojiTrigger = useRef<HTMLButtonElement>(null);
  const emojiPickerId = useId();
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setTitle(''); setEmoji('🏝️'); setEmojiOpen(false); setPhoto(null); setUploadedPhoto(null); } }, [open]);
  useEffect(() => {
    if (!photo || !open) { setPhotoPreview(''); return; }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo, open]);
  const submit = async () => {
    if (!title.trim() || busy) return;
    setBusy(true);
    try {
      let path = uploadedPhoto;
      if (photo && !path) {
        try {
          path = await uploadWorkbookAsset(photo);
          if (!path) throw new Error(text('Не удалось загрузить фото. Попробуйте ещё раз.', 'Не вдалося завантажити фото. Спробуйте ще раз.', 'Could not upload the photo. Please try again.'));
          setUploadedPhoto(path);
        } catch (error) { toast.error(errorText(error, studioCopy(lang).error)); return; }
      }
      await onCreate(title.trim(), emoji, path || undefined);
      onOpenChange(false);
    } catch {
      // The parent handler owns the user-facing error toast.
    }
    finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={value => { if (!busy) onOpenChange(value); }}>
      <DialogContent className="wb-studio wb-dialog wb-unit-dialog" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{t(lang, 'wb_new_unit')}</DialogTitle><DialogDescription>{studioCopy(lang).emptyUnitsHint}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <span className="wb-unit-field-label">{t(lang, 'wb_unit_icon')}</span>
            <button ref={emojiTrigger} type="button" disabled={busy} className="wb-button wb-emoji-trigger" aria-expanded={emojiOpen} aria-controls={emojiPickerId} onClick={() => setEmojiOpen(value => !value)}>
              <span className="wb-emoji-preview" aria-hidden="true">{emoji}</span>
              <span>{lang === 'ru' ? 'Выбрать эмодзи' : lang === 'ua' ? 'Вибрати емодзі' : 'Choose emoji'}</span>
              <ChevronDown size={16} className={emojiOpen ? 'wb-chevron-open' : ''} />
            </button>
            {emojiOpen && <fieldset id={emojiPickerId} className="wb-emoji-catalog" disabled={busy}>
              <Suspense fallback={<p className="wb-help" role="status">{studioCopy(lang).loading}</p>}>
                <WorkbookEmojiPicker lang={lang} onSelect={selected => { setEmoji(selected); setPhoto(null); setUploadedPhoto(null); setEmojiOpen(false); emojiTrigger.current?.focus(); }} />
              </Suspense>
            </fieldset>}
            <div className="wb-unit-photo">
              {photoPreview && <img src={photoPreview} className="wb-unit-photo-preview" alt={text('Фото юнита', 'Фото юніта', 'Unit photo')} />}
              <button type="button" className={ghostBtn} disabled={busy} onClick={() => photoInput.current?.click()}>
                <Upload size={16} />{photo ? text('Заменить фото', 'Замінити фото', 'Replace photo') : text('Загрузить фото', 'Завантажити фото', 'Upload photo')}
              </button>
              {photo && <button type="button" className="wb-icon wb-icon--danger" disabled={busy} aria-label={text('Убрать фото', 'Прибрати фото', 'Remove photo')} onClick={() => { setPhoto(null); setUploadedPhoto(null); }}><X size={16} /></button>}
              <input ref={photoInput} type="file" className="hidden" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={busy}
                aria-label={text('Фото юнита', 'Фото юніта', 'Unit photo')} onChange={event => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (!file) return;
                  if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(file.type) || file.size > 5 * 1024 * 1024) {
                    toast.error(text('Выберите JPG, PNG, WebP, GIF или AVIF до 5 МБ.', 'Виберіть JPG, PNG, WebP, GIF або AVIF до 5 МБ.', 'Choose a JPG, PNG, WebP, GIF or AVIF up to 5 MB.'));
                    return;
                  }
                  setPhoto(file); setUploadedPhoto(null); setEmojiOpen(false);
                }} />
            </div>
            {photo && <p className="wb-help">{text('Фото будет иконкой юнита. Чтобы вернуть эмодзи, выберите его выше.', 'Фото буде іконкою юніта. Щоб повернути емодзі, виберіть його вище.', 'The photo will be the unit icon. Choose an emoji above to use it instead.')}</p>}
          </div>
          <div>
            <label className="wb-unit-field-label" htmlFor={`${emojiPickerId}-name`}>{t(lang, 'wb_unit_name')}</label>
            <input aria-label={studioCopy(lang).unitName} disabled={busy} autoFocus value={title} onChange={e => setTitle(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && title.trim()) submit(); }}
              id={`${emojiPickerId}-name`} className="wb-create-name w-full" placeholder={t(lang, 'wb_unit_placeholder')} />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <button disabled={busy} onClick={() => onOpenChange(false)} className={ghostBtn}>{t(lang, 'wb_cancel')}</button>
          <button onClick={submit} disabled={!title.trim() || busy} className={primaryBtn}>{busy ? '…' : t(lang, 'wb_create_action')}</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Lesson editor ----------
function LessonEditor({ lesson, onSaved, onDelete, lang }: { lesson: Lesson; onSaved: () => void; onDelete: () => void; lang: Lang }) {
  const copy = c(lang);
  const ui = studioCopy(lang);
  const [local, setLocal] = useState<Lesson>({ ...lesson, stars_reward: canReward(lesson.type) ? Math.max(1, Math.min(5, Math.round(lesson.stars_reward) || 5)) : 0 });
  const [tasks, setTasks] = useState<InteractiveTask[]>([]);
  const [taskDialog, setTaskDialog] = useState(false);
  const [newTaskId, setNewTaskId] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [savedMeta, setSavedMeta] = useState(lesson);
  const dirty = local.title !== savedMeta.title || local.type !== savedMeta.type || local.stars_reward !== savedMeta.stars_reward;
  useUnsavedWarning(dirty);
  const refresh = useCallback(async () => {
    setLoading(true); setError(false);
    try { setTasks(await listTasks(lesson.id)); }
    catch { setError(true); }
    finally { setLoading(false); }
  }, [lesson.id]);
  useEffect(() => { void refresh(); }, [refresh]);
  const rewardable = canReward(local.type);
  const theoryTask = tasks.find(task => task.mechanic_type === 'theory_content');
  const gameTasks = tasks.filter(task => task.mechanic_type !== 'theory_content');
  const saveMeta = async () => {
    if (!local.title.trim() || saving) return;
    setSaving(true);
    const next = { ...local, title: local.title.trim(), stars_reward: rewardable ? Math.max(1, Math.min(5, Math.round(local.stars_reward) || 5)) : 0 };
    try {
      await updateLesson(lesson.id, { title: next.title, type: next.type, stars_reward: next.stars_reward });
      setLocal(next); setSavedMeta(next); toast.success(copy.lessonSaved); onSaved();
    } catch (error) { toast.error(errorText(error, ui.error)); }
    finally { setSaving(false); }
  };
  const pickMechanic = async (m: MechanicType) => {
    const defaultPayload = m === 'speaking_practice' ? { mode: 'repeat_word', prompt: '', target: '', seconds: 12 }
      : m === 'true_false' ? { statements: [{ text: '', is_true: true }] }
      : m === 'mini_shop' ? { target_total: 5, items: [{ name: '', price: 2 }, { name: '', price: 3 }] } : {};
    const created = await createTask(lesson.id, m, defaultPayload);
    if (!created) throw new Error(ui.error);
    setNewTaskId(created.id); setTasks(prev => [...prev, created]);
    toast.success(copy.taskAdded);
  };
  return <div className="wb-lesson-editor">
    <section className="wb-lesson-settings">
      <h4>{ui.settings}</h4>
      <fieldset disabled={saving} className="wb-meta-grid">
        <label className="wb-field"><span>{copy.lessonTitle}</span><input value={local.title} onChange={e => setLocal({ ...local, title: e.target.value })} placeholder={copy.lessonTitlePlaceholder} /></label>
        <div className="wb-field"><label htmlFor={`lesson-kind-${lesson.id}`}>{copy.lessonType}</label>
          <Select value={local.type} onValueChange={value => setLocal({ ...local, type: value as LessonKind, stars_reward: canReward(value as LessonKind) ? local.stars_reward || 5 : 0 })}>
            <SelectTrigger id={`lesson-kind-${lesson.id}`}><SelectValue /></SelectTrigger>
            <SelectContent className="wb-studio wb-options">{LESSON_KINDS.map(k => <SelectItem key={k} value={k}>{lessonKindLabel(lang, k)}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <LessonRewardPicker value={local.stars_reward} onChange={stars_reward => setLocal({ ...local, stars_reward })} disabled={!rewardable} lang={lang} />
      </fieldset>
      <div className="wb-savebar"><span>{rewardable ? ui.rewardHint : copy.rewardUnavailable}</span><button disabled={!dirty || saving || !local.title.trim()} onClick={saveMeta} className={primaryBtn}>{saving ? ui.saving : copy.saveLesson}</button></div>
    </section>
    {loading && <p className="wb-help" role="status">{ui.loading}</p>}
    {error && <div className="wb-empty">{ui.error}<button className={ghostBtn} onClick={refresh}>{ui.retry}</button></div>}
    {!loading && !error && <>
      <div hidden={local.type !== 'theory'}>
        {local.type === 'theory' && <TheoryLessonEditor lessonTitle={local.title} lang={lang} task={theoryTask}
          onCreate={async (content: TheoryContent) => { const created = await createTask(lesson.id, 'theory_content', content); if (!created) throw new Error(copy.theoryCreateError); await refresh(); }}
          onSave={async (content: TheoryContent) => { if (theoryTask) { await updateTaskPayload(theoryTask.id, content); await refresh(); } }} />}
      </div>
      <section hidden={local.type === 'theory'} className="wb-task-list">
        <div className="wb-section-heading"><h4><Gamepad2 size={18} />{copy.tasks}<span className="wb-count">{gameTasks.length}</span></h4><button onClick={() => setTaskDialog(true)} className={primaryBtn}><Plus size={16} />{copy.addTaskTitle}</button></div>
        {gameTasks.length === 0 && <div className="wb-empty"><Gamepad2 size={30} /><strong>{ui.emptyTasks}</strong><p>{ui.emptyTasksHint}</p></div>}
        {gameTasks.map((tk, index) => <TaskCard key={tk.id} task={tk} index={index} initiallyExpanded={tk.id === newTaskId} lang={lang}
          onDelete={async () => { await deleteTask(tk.id); setTasks(prev => prev.filter(task => task.id !== tk.id)); toast.success(copy.deleteTaskToast); }}
          onChange={async payload => { await updateTaskPayload(tk.id, payload); setTasks(prev => prev.map(task => task.id === tk.id ? { ...task, payload_json: payload } : task)); }} />)}
      </section>
    </>}
    <div className="wb-lesson-footer"><button onClick={() => setDeleteOpen(true)} className="wb-text-danger wb-trash"><Trash2 size={14} />{copy.deleteLesson}</button></div>
    <AddTaskDialog open={taskDialog} onOpenChange={setTaskDialog} onPick={pickMechanic} lang={lang} />
    <ConfirmDelete open={deleteOpen} onOpenChange={setDeleteOpen} title={copy.deleteLessonTitle} description={`${copy.deleteLessonDescPrefix} «${local.title}» ${copy.deleteLessonDescSuffix}`} lang={lang}
      onConfirm={async () => { await deleteLesson(lesson.id); toast.success(copy.lessonDeleted); onDelete(); }} />
  </div>;
}

function UnitNode({ unit, onChanged, lang }: { unit: Unit; onChanged: () => void; lang: Lang }) {
  const copy = c(lang);
  const ui = studioCopy(lang);
  const [open, setOpen] = useState(true);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [openLesson, setOpenLesson] = useState<string | null>(null);
  const [visited, setVisited] = useState<string[]>([]);
  const [addLessonOpen, setAddLessonOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const refresh = useCallback(async () => {
    setError(false);
    try { setLessons(await listLessons(unit.id)); }
    catch { setError(true); }
    finally { setLoading(false); }
  }, [unit.id]);
  useEffect(() => { void refresh(); }, [refresh]);
  const submitLesson = async ({ title, type, stars }: { title: string; type: LessonKind; stars: number }) => {
    const lesson = await createLesson(unit.id, title, type);
    if (!lesson) throw new Error(ui.error);
    setLessons(prev => [...prev, lesson]);
    if (stars !== lesson.stars_reward) await updateLesson(lesson.id, { stars_reward: stars });
    await refresh(); setOpen(true); setOpenLesson(lesson.id); setVisited(prev => [...prev, lesson.id]);
    toast.success(copy.lessonCreated);
  };
  return <section className="wb-unit">
    <div className="wb-unit-heading">
      <button className="wb-icon" aria-label={`${open ? ui.collapse : ui.expand}: ${unit.title}`} aria-expanded={open} aria-controls={`unit-${unit.id}`} onClick={() => setOpen(!open)}><ChevronDown size={18} className={open ? 'wb-chevron-open' : ''} /></button>
      <span className="wb-icon-tile" aria-hidden="true">{unit.image_path ? <WorkbookAssetImage path={unit.image_path} className="wb-unit-icon-photo" fallback={unit.emoji || DEFAULT_UNIT_EMOJI} surface="WorkbookBuilder.UnitIcon" /> : unit.emoji || DEFAULT_UNIT_EMOJI}</span>
      <div className="wb-unit-name"><small>{ui.units} · {unit.unit_number}</small><EditableName value={unit.title} label={ui.unitName} lang={lang} onSave={async title => { await updateUnit(unit.id, { title }); onChanged(); }} /></div>
      <span className="wb-count">{lessons.length}</span>
      <button className={ghostBtn} onClick={() => setAddLessonOpen(true)}><Plus size={15} />{copy.addLesson}</button>
      <button className="wb-icon wb-icon--danger wb-trash" aria-label={`${ui.delete}: ${unit.title}`} onClick={() => setDeleteOpen(true)}><Trash2 size={16} /></button>
    </div>
    <div hidden={!open} id={`unit-${unit.id}`} className="wb-unit-body">
      {loading ? <p className="wb-help">{ui.loading}</p> : error ? <div className="wb-empty">{ui.error}<button className={ghostBtn} onClick={refresh}>{ui.retry}</button></div> : <>
        {lessons.map(lesson => <section key={lesson.id} className={`wb-lesson ${openLesson === lesson.id ? 'wb-lesson--open' : ''}`}>
          <button className="wb-lesson-toggle" aria-expanded={openLesson === lesson.id} aria-controls={`lesson-${lesson.id}`} onClick={() => { setOpenLesson(openLesson === lesson.id ? null : lesson.id); setVisited(prev => prev.includes(lesson.id) ? prev : [...prev, lesson.id]); }}>
            <span className="wb-lesson-number">{String(lesson.lesson_number).padStart(2, '0')}</span><strong>{lesson.title}</strong><span className="wb-kind">{lessonKindLabel(lang, lesson.type)}</span>
            {canReward(lesson.type) && <span className="wb-reward"><Star size={14} className="wb-rating-star" aria-hidden="true" /> {lesson.stars_reward}</span>}<ChevronDown size={16} className={openLesson === lesson.id ? 'wb-chevron-open' : ''} />
          </button>
          <div hidden={openLesson !== lesson.id} id={`lesson-${lesson.id}`}>
            {visited.includes(lesson.id) && <LessonEditor lesson={lesson} lang={lang} onSaved={refresh} onDelete={() => { setOpenLesson(null); void refresh(); }} />}
          </div>
        </section>)}
        {!lessons.length && <div className="wb-empty wb-empty--compact"><p>{copy.noLessons}</p><button className={ghostBtn} onClick={() => setAddLessonOpen(true)}><Plus size={15} />{copy.addLesson}</button></div>}
      </>}
    </div>
    <AddLessonDialog open={addLessonOpen} onOpenChange={setAddLessonOpen} defaultNumber={lessons.length + 1} onCreate={submitLesson} lang={lang} />
    <ConfirmDelete open={deleteOpen} onOpenChange={setDeleteOpen} title={copy.deleteUnitTitle} description={`${copy.deleteUnitDescPrefix} «${unit.title}» ${copy.deleteUnitDescSuffix}`} lang={lang}
      onConfirm={async () => { await deleteUnit(unit.id); toast.success(copy.unitDeleted); onChanged(); }} />
  </section>;
}

function WorkbookAccessPanel({ wb, students, onChanged, lang }: { wb: Workbook; students: User[]; onChanged: () => void; lang: Lang }) {
  const ui = studioCopy(lang);
  const [ids, setIds] = useState<string[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [all, setAll] = useState(wb.is_published);
  const [savedAll, setSavedAll] = useState(wb.is_published);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const studentsDirty = [...ids].sort().join() !== [...savedIds].sort().join();
  const dirty = all !== savedAll || studentsDirty;
  useUnsavedWarning(dirty);
  const refresh = useCallback(async () => {
    setLoading(true); setError(false);
    try { const rows = await listWorkbookAssignments(wb.id); const selected = rows.filter(row => row.assignee_type === 'student' && row.user_id).map(row => row.user_id!); setIds(selected); setSavedIds(selected); }
    catch { setError(true); }
    finally { setLoading(false); }
  }, [wb.id]);
  useEffect(() => { void refresh(); }, [refresh]);
  const save = async () => {
    if (loading || saving || error) return;
    setSaving(true);
    try {
      // Write individual assignments before switching the workbook's audience.
      if (studentsDirty) await setWorkbookStudentAssignments(wb.id, ids);
      await updateWorkbook(wb.id, { is_published: all });
      setSavedIds([...ids]); setSavedAll(all); onChanged(); toast.success(ui.saved);
    } catch (error) { toast.error(errorText(error, ui.error)); }
    finally { setSaving(false); }
  };
  const filtered = students.filter(student => `${student.name} ${student.email}`.toLocaleLowerCase().includes(query.toLocaleLowerCase().trim()));
  return <section className="wb-access">
    <div className="wb-section-heading"><div><h3>{ui.accessTitle}</h3><p>{ui.accessHint}</p></div><Users size={24} /></div>
    <fieldset disabled={loading || saving || error}>
      <div className="wb-segments wb-access-modes"><button aria-pressed={all} onClick={() => setAll(true)}>{ui.all}</button><button aria-pressed={!all} onClick={() => setAll(false)}>{ui.chosen}</button></div>
      {all ? <div className="wb-access-note"><Users size={21} /><p>{ui.everyoneHint}</p></div> : <>
        <div className="wb-access-toolbar"><StudioSearch value={query} onChange={setQuery} label={ui.searchStudents} /><span className="wb-count">{ui.selected}: {ids.length}</span></div>
        {!ids.length && <p className="wb-help">{ui.nobodyHint}</p>}
        <div className="wb-students">
          {filtered.map(student => {
            return <label key={student.id} className="wb-student" data-checked={ids.includes(student.id)}>
            <input type="checkbox" checked={ids.includes(student.id)} onChange={() => setIds(prev => prev.includes(student.id) ? prev.filter(id => id !== student.id) : [...prev, student.id])} />
            <UserPortrait className="wb-student-avatar" name={student.name || student.email} avatarId={student.avatarId} size={32} />
            <span className="wb-student-copy"><strong>{student.name}</strong><small>{student.email}</small></span>
          </label>;
          })}
          {!filtered.length && !loading && <p className="wb-empty">{ui.noResults}</p>}
        </div>
      </>}
    </fieldset>
    {loading && <p role="status" className="wb-help">{ui.loading}</p>}
    {error && <div className="wb-empty">{ui.error}<button className={ghostBtn} onClick={refresh}>{ui.retry}</button></div>}
    <div className="wb-savebar"><span role="status">{dirty ? ui.unsaved : ui.saved}</span><button className={primaryBtn} onClick={save} disabled={loading || saving || error || !dirty}>{saving ? ui.saving : ui.saveAccess}</button></div>
  </section>;
}

function WorkbookNode({ wb, onChanged, lang, students }: { wb: Workbook; onChanged: () => void; lang: Lang; students: User[] }) {
  const ui = studioCopy(lang);
  const [tab, setTab] = useState<'content' | 'access'>('content');
  const [units, setUnits] = useState<Unit[]>([]);
  const [addUnitOpen, setAddUnitOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [accessVisited, setAccessVisited] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const refresh = useCallback(async () => {
    setError(false);
    try { setUnits(sortUnits(await listUnits(wb.id))); }
    catch { setError(true); }
    finally { setLoading(false); }
  }, [wb.id]);
  useEffect(() => { void refresh(); }, [refresh]);
  const submitUnit = async (title: string, emoji: string, imagePath?: string) => {
    try {
      const created = imagePath ? await createUnit(wb.id, title, emoji, imagePath) : await createUnit(wb.id, title, emoji);
      if (!created) throw new Error(ui.error);
      setUnits(prev => sortUnits([...prev, created])); toast.success(t(lang, 'wb_unit_created'));
    } catch (error) { toast.error(errorText(error, ui.error)); throw error; }
  };
  return <article className="wb-workspace">
    <header className="wb-workspace-heading">
      <span className="wb-workbook-art" aria-hidden="true"><img src="/dashboard/admin-nav/workbooks-sticker.png" alt="" /></span>
      <div className="wb-workspace-name">
        <small>{ui.library}</small>
        <div className="wb-workspace-title-row">
          <EditableName value={wb.title} label={ui.workbookName} lang={lang} onSave={async title => { await updateWorkbook(wb.id, { title }); onChanged(); }} />
          <button className="wb-icon wb-icon--danger wb-trash" aria-label={`${ui.delete}: ${wb.title}`} onClick={() => setDeleteOpen(true)}><Trash2 size={17} /></button>
        </div>
      </div>
    </header>
    <div className="wb-workspace-tabs"><div className="wb-segments">
      <button aria-pressed={tab === 'content'} onClick={() => setTab('content')}>{ui.content}<span>{units.length}</span></button>
      <button aria-pressed={tab === 'access'} onClick={() => { setTab('access'); setAccessVisited(true); }}>{ui.access}</button>
    </div></div>
    <div hidden={tab !== 'content'} className="wb-content">
      <div className="wb-section-heading"><div><h3>{ui.structure}</h3><p>{ui.structureHint}</p></div><button onClick={() => setAddUnitOpen(true)} className={primaryBtn}><Plus size={16} />{t(lang, 'wb_add_unit')}</button></div>
      {loading ? <p className="wb-help">{ui.loading}</p> : error ? <div className="wb-empty">{ui.error}<button className={ghostBtn} onClick={refresh}>{ui.retry}</button></div> : <>
        {!units.length && <div className="wb-empty"><Layers3 size={32} /><strong>{ui.emptyUnits}</strong><p>{ui.emptyUnitsHint}</p><button className={ghostBtn} onClick={() => setAddUnitOpen(true)}><Plus size={16} />{t(lang, 'wb_add_unit')}</button></div>}
        {units.map(unit => <UnitNode key={unit.id} unit={unit} onChanged={refresh} lang={lang} />)}
      </>}
    </div>
    <div hidden={tab !== 'access'}>{accessVisited && <WorkbookAccessPanel wb={wb} students={students} onChanged={onChanged} lang={lang} />}</div>
    <AddUnitDialog open={addUnitOpen} onOpenChange={setAddUnitOpen} onCreate={submitUnit} lang={lang} />
    <ConfirmDelete open={deleteOpen} onOpenChange={setDeleteOpen} title={t(lang, 'wb_delete_workbook_title')} description={`${t(lang, 'wb_delete_workbook_desc_prefix')} «${wb.title}» ${t(lang, 'wb_delete_workbook_desc_suffix')}`} lang={lang}
      onConfirm={async () => { await deleteWorkbook(wb.id); toast.success(t(lang, 'wb_workbook_deleted')); onChanged(); }} />
  </article>;
}

export default function WorkbookBuilder({ lang = 'ru', students = [] }: { lang?: Lang; students?: User[] }) {
  const ui = studioCopy(lang);
  const [workbooks, setWorkbooks] = useState<Workbook[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [visited, setVisited] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const refresh = async () => {
    setError(false);
    try {
      const rows = await listWorkbooks(); setWorkbooks(rows);
      setActiveId(prev => rows.some(w => w.id === prev) ? prev : rows[0]?.id || null);
    } catch { setError(true); }
    finally { setLoading(false); }
  };
  useEffect(() => { void refresh(); }, []);
  useEffect(() => { if (activeId) setVisited(prev => prev.includes(activeId) ? prev : [...prev, activeId]); }, [activeId]);
  const openCreate = () => { setNewTitle(''); setShowCreate(true); };
  const submitCreate = async () => {
    if (!newTitle.trim() || creating) return;
    setCreating(true);
    try {
      const created = await createWorkbook(newTitle.trim());
      if (!created) throw new Error(ui.error);
      setWorkbooks(prev => [...prev, created]); setActiveId(created.id); setShowCreate(false); toast.success(t(lang, 'wb_workbook_created'));
    } catch (error) { toast.error(errorText(error, ui.error)); }
    finally { setCreating(false); }
  };
  const filtered = workbooks.filter(w => w.title.toLocaleLowerCase().includes(query.toLocaleLowerCase().trim()));
  return <div className="wb-studio">
    {loading ? <div className="wb-empty" role="status"><Loader2 className="animate-spin" size={24} />{ui.loading}</div> : <div className="wb-layout">
      <aside className="wb-library"><div className="wb-section-heading"><h3>{ui.library}</h3><span className="wb-count">{workbooks.length}</span></div><StudioSearch value={query} onChange={setQuery} label={ui.search} />
        <nav aria-label={ui.library}>{filtered.map(w => <button key={w.id} className="wb-library-item" aria-current={activeId === w.id ? 'page' : undefined} onClick={() => setActiveId(w.id)}><span className="wb-workbook-art wb-workbook-art--small"><img src="/dashboard/admin-nav/workbooks-sticker.png" alt="" aria-hidden="true" /></span><span><strong>{w.title}</strong><small>{w.is_published ? ui.all : ui.chosen}</small></span><ChevronRight size={16} /></button>)}</nav>
        {!filtered.length && <p className="wb-help">{query ? ui.noResults : t(lang, 'wb_empty')}</p>}
        <button onClick={openCreate} className={`${primaryBtn} wb-library-add`}><Plus size={16} />{t(lang, 'wb_create')}</button>
        <div className="wb-guide">{[ui.units, ui.lessons, ui.tasks].map((label, i) => <span key={label}><b>{i + 1}</b>{label}{i < 2 && <ChevronRight size={13} />}</span>)}</div>
      </aside>
      <div className="wb-workspaces">
        {error && <div className="wb-empty">{ui.error}<button className={ghostBtn} onClick={refresh}>{ui.retry}</button></div>}
        {!activeId && !error && <div className="wb-empty wb-workspace"><BookOpen size={36} /><p>{ui.choose}</p><button className={primaryBtn} onClick={openCreate}><Plus size={16} />{t(lang, 'wb_create')}</button></div>}
        {workbooks.filter(w => visited.includes(w.id) || w.id === activeId).map(w => <div key={w.id} hidden={activeId !== w.id}><WorkbookNode wb={w} onChanged={refresh} lang={lang} students={students} /></div>)}
      </div>
    </div>}
    <Dialog open={showCreate} onOpenChange={value => { if (!creating) setShowCreate(value); }}><DialogContent className="wb-studio wb-dialog wb-create-dialog" showCloseButton={false}>
      <DialogHeader><DialogTitle>{t(lang, 'wb_create_title')}</DialogTitle><DialogDescription>{ui.nameHint}</DialogDescription></DialogHeader>
      <form onSubmit={e => { e.preventDefault(); void submitCreate(); }}><label className="wb-field"><span>{ui.workbookName}</span><input className="wb-create-name" autoFocus disabled={creating} value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder={t(lang, 'wb_name_placeholder')} /></label>
        <DialogFooter><button type="button" disabled={creating} onClick={() => setShowCreate(false)} className={ghostBtn}>{ui.cancel}</button><button type="submit" disabled={!newTitle.trim() || creating} className={primaryBtn}>{creating ? ui.saving : t(lang, 'wb_save')}</button></DialogFooter>
      </form>
    </DialogContent></Dialog>
  </div>;
}
