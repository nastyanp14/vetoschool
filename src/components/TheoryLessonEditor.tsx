import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, BookOpen, ChevronDown, Download, Headphones, Image, Languages, Lightbulb, List, ListOrdered, Loader2, MessageSquareQuote, Play, Plus, RefreshCw, Sparkles, Table2, Trash2, Type, Upload, Volume2, Wand2 } from 'lucide-react';
import type { InteractiveTask } from '../lib/workbooks';
import { uploadWorkbookAsset } from '../lib/workbooks';
import {
  createTheoryBlock, createTheoryTemplate, emptyTheoryContent, theoryId,
  TheoryAudioBlock, TheoryBlock, TheoryContent, TheoryExamplesBlock, TheoryGrammarBlock, TheoryImageBlock, TheoryRuleBlock, TheoryTemplate, TheoryTextBlock, TheoryVocabularyBlock,
} from '../lib/theory';
import { toast } from 'sonner';
import {
  deleteCardAudio, deleteLessonAudioBlock, signedLessonAudioUrl,
} from '../lib/cardAudio';
import type { Lang } from '../lib/i18n';
import { loadAmericanIpaDictionary, lookupAmericanPronunciations, normalizeIpaWord } from '../lib/ipaDictionary';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const WorkbookEmojiPicker = lazy(() => import('./WorkbookEmojiPicker'));

const inputClass = 'w-full rounded-2xl border border-pink-100 bg-white px-4 py-3 font-body text-sm font-bold text-purple-700 outline-none transition placeholder:text-purple-200 focus:border-purple-300 focus:ring-4 focus:ring-purple-100/60 dark:border-purple-700 dark:bg-[#241331] dark:text-purple-100';
const tinyButton = 'inline-flex h-9 w-9 shrink-0 self-center items-center justify-center rounded-full border border-purple-100 bg-white p-0 text-purple-400 transition hover:border-pink-200 hover:bg-pink-50 hover:text-pink-500 disabled:opacity-30 dark:border-purple-700 dark:bg-[#241331]';
const removeItemButton = 'wb-theory-remove-photo rounded-full border border-red-100 bg-white px-3 py-2 text-xs font-black text-red-400 hover:bg-red-50 dark:border-red-900 dark:bg-[#241331]';
const addItemButton = 'wb-theory-add-word inline-flex items-center gap-2 rounded-2xl bg-purple-100 px-4 py-2 text-sm font-black text-purple-700 hover:bg-purple-200 dark:bg-purple-900 dark:text-purple-100';
const imageUploadButton = 'wb-theory-primary inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border border-purple-100 bg-white px-3 py-2 text-xs font-black text-purple-500 transition hover:border-pink-200 hover:bg-pink-50 hover:text-pink-500 dark:border-purple-700 dark:bg-[#241331] dark:text-purple-200';

const theoryCopy = {
  ru: {
    moveUp: 'Выше',
    moveDown: 'Ниже',
    deleteBlock: 'Удалить блок',
    blockTitle: 'Заголовок блока',
    textStyle: 'Тип текста',
    paragraph: 'Обычный текст',
    numbered: 'Нумерованный список',
    bulleted: 'Список',
    ruleStyle: 'Важное правило',
    explanation: 'Напишите красивое объяснение…',
    listItems: 'Каждый пункт пишите с новой строки',
    uploadPronunciationError: 'Не удалось загрузить произношение',
    pronunciationAdded: 'Произношение добавлено',
    loading: 'Загрузка…',
    replacePronunciation: 'Заменить произношение',
    addPronunciation: 'Добавить произношение',
    audioPlayError: 'Не удалось воспроизвести аудио',
    audioDeleted: 'Аудио удалено',
    audioDeleteError: 'Не удалось удалить аудио',
    mp3Unavailable: 'MP3 недоступен для скачивания',
    play: 'Прослушать',
    downloadMp3: 'Скачать MP3',
    deleteAudio: 'Удалить аудио',
    saveLessonFirst: 'Сначала сохраните урок',
    vocabTitlePlaceholder: 'Название: Новые слова',
    emoji: 'Эмодзи',
    wordImage: 'Фото слова',
    addWordImage: 'Добавить фото',
    replaceWordImage: 'Заменить фото',
    wordImageReady: 'Фото прикреплено',
    removeWordImage: 'Убрать фото',
    wordPlaceholder: 'Слово: flower',
    translationPlaceholder: 'Перевод: цветок',
    transcriptionPlaceholder: 'Транскрипция: [ˈflaʊə]',
    autoTranscription: 'Автозаполнить IPA',
    pronunciationVariant: 'Вариант произношения',
    ipaNotFound: 'Слово не найдено в словаре. Транскрипцию можно ввести вручную.',
    ipaUnavailable: 'Локальный словарь недоступен. Транскрипцию можно ввести вручную.',
    deleteWord: 'Удалить слово',
    addWord: 'Добавить слово',
    tableTitle: 'Название таблицы',
    row: 'Строка',
    column: 'Колонка',
    removeRow: 'Убрать строку',
    imageUploadError: 'Не удалось загрузить изображение',
    imageUploaded: 'Изображение загружено',
    imageTitle: 'Заголовок изображения',
    imageSize: 'Размер изображения',
    small: 'Небольшое',
    medium: 'Среднее',
    imageCaption: 'Подпись под изображением',
    replaceImage: 'Заменить изображение',
    uploadImage: 'Загрузить изображение',
    audioUploadError: 'Не удалось загрузить аудио',
    audioUploaded: 'Аудиозапись загружена',
    audioTitle: 'Название: Послушай и повтори',
    audioInstruction: 'Короткая инструкция для ребёнка',
    replaceAudio: 'Заменить аудиозапись',
    uploadAudio: 'Загрузить аудио',
    audioAttached: 'Аудио прикреплено:',
    ruleTitle: 'Название правила',
    accent: 'Цвет акцента',
    pinkAccent: 'Розовый акцент',
    purpleAccent: 'Фиолетовый акцент',
    mintAccent: 'Мятный акцент',
    ruleBody: 'Объясните правило простыми словами…',
    formula: 'Формула: I + am + adjective',
    examplesTitle: 'Название блока: Примеры',
    exampleTranslation: 'У меня есть кот.',
    exampleNote: 'Необязательная подсказка к примеру',
    addExampleImage: 'Добавить картинку примера',
    replaceExampleImage: 'Заменить картинку примера',
    exampleImageReady: 'Картинка примера прикреплена',
    removeExampleImage: 'Убрать картинку',
    deleteExample: 'Удалить пример',
    addExample: 'Добавить пример',
    textLists: 'Текст и списки',
    vocabularyCards: 'Словарные карточки',
    grammarTable: 'Грамматическая таблица',
    image: 'Изображение',
    audio: 'Аудио',
    rule: 'Правило',
    examples: 'Примеры предложений',
    templateAdded: 'Шаблон добавлен. Теперь его можно изменить под свой урок',
    theorySaved: 'Теория сохранена',
    builderTitle: 'Конструктор теории',
    builderSubtitle: 'Соберите красивую страницу урока из содержательных блоков',
    saving: 'Сохраняю…',
    saveTheory: 'Сохранить теорию',
    eyebrowPlaceholder: 'Надпись над заголовком',
    lessonTitlePlaceholder: 'Красивый заголовок урока',
    subtitlePlaceholder: 'Короткое вступление к теме',
    sideCards: 'Правые карточки урока',
    planTitlePlaceholder: 'Заголовок: Что будем делать?',
    planStepsPlaceholder: 'Пункты карточки — каждый с новой строки',
    tipTitlePlaceholder: 'Заголовок: Совет',
    tipBodyPlaceholder: 'Текст совета для этого урока',
    templates: 'Готовые шаблоны',
    newWords: 'Новые слова',
    grammar: 'Грамматика',
    alphabet: 'Буквы и цифры',
    addFirstBlock: 'Добавьте первый блок теории',
    addFirstBlockHint: 'Начните с текста, новых слов или грамматической таблицы.',
  },
  en: {
    moveUp: 'Move up',
    moveDown: 'Move down',
    deleteBlock: 'Delete block',
    blockTitle: 'Block title',
    textStyle: 'Text style',
    paragraph: 'Paragraph',
    numbered: 'Numbered list',
    bulleted: 'Bulleted list',
    ruleStyle: 'Important rule',
    explanation: 'Write a clear explanation…',
    listItems: 'Put each item on a new line',
    uploadPronunciationError: 'Could not upload pronunciation',
    pronunciationAdded: 'Pronunciation added',
    loading: 'Loading…',
    replacePronunciation: 'Replace pronunciation',
    addPronunciation: 'Add pronunciation',
    audioPlayError: 'Could not play audio',
    audioDeleted: 'Audio deleted',
    audioDeleteError: 'Could not delete audio',
    mp3Unavailable: 'MP3 is not available for download',
    play: 'Listen',
    downloadMp3: 'Download MP3',
    deleteAudio: 'Delete audio',
    saveLessonFirst: 'Save the lesson first',
    vocabTitlePlaceholder: 'Title: New words',
    emoji: 'Emoji',
    wordImage: 'Word photo',
    addWordImage: 'Add photo',
    replaceWordImage: 'Replace photo',
    wordImageReady: 'Photo attached',
    removeWordImage: 'Remove photo',
    wordPlaceholder: 'Word: flower',
    translationPlaceholder: 'Translation: flower',
    transcriptionPlaceholder: 'Transcription: [ˈflaʊə]',
    autoTranscription: 'Fill IPA automatically',
    pronunciationVariant: 'Pronunciation variant',
    ipaNotFound: 'Word not found in the dictionary. You can enter the transcription manually.',
    ipaUnavailable: 'The local dictionary is unavailable. You can enter the transcription manually.',
    deleteWord: 'Delete word',
    addWord: 'Add word',
    tableTitle: 'Table title',
    row: 'Row',
    column: 'Column',
    removeRow: 'Remove row',
    imageUploadError: 'Could not upload image',
    imageUploaded: 'Image uploaded',
    imageTitle: 'Image title',
    imageSize: 'Image size',
    small: 'Small',
    medium: 'Medium',
    imageCaption: 'Image caption',
    replaceImage: 'Replace image',
    uploadImage: 'Upload image',
    audioUploadError: 'Could not upload audio',
    audioUploaded: 'Audio uploaded',
    audioTitle: 'Title: Listen and repeat',
    audioInstruction: 'Short instruction for the child',
    replaceAudio: 'Replace audio',
    uploadAudio: 'Upload audio',
    audioAttached: 'Audio attached:',
    ruleTitle: 'Rule title',
    accent: 'Accent color',
    pinkAccent: 'Pink accent',
    purpleAccent: 'Purple accent',
    mintAccent: 'Mint accent',
    ruleBody: 'Explain the rule in simple words…',
    formula: 'Formula: I + am + adjective',
    examplesTitle: 'Block title: Examples',
    exampleTranslation: 'I have a cat.',
    exampleNote: 'Optional hint for the example',
    addExampleImage: 'Add example image',
    replaceExampleImage: 'Replace example image',
    exampleImageReady: 'Example image attached',
    removeExampleImage: 'Remove image',
    deleteExample: 'Delete example',
    addExample: 'Add example',
    textLists: 'Text and lists',
    vocabularyCards: 'Vocabulary cards',
    grammarTable: 'Grammar table',
    image: 'Image',
    audio: 'Audio',
    rule: 'Rule',
    examples: 'Example sentences',
    templateAdded: 'Template added. You can now adapt it for your lesson',
    theorySaved: 'Theory saved',
    builderTitle: 'Theory builder',
    builderSubtitle: 'Build a beautiful lesson page from content blocks',
    saving: 'Saving…',
    saveTheory: 'Save theory',
    eyebrowPlaceholder: 'Eyebrow above the title',
    lessonTitlePlaceholder: 'Beautiful lesson title',
    subtitlePlaceholder: 'Short introduction to the topic',
    sideCards: 'Lesson side cards',
    planTitlePlaceholder: 'Title: What will we do?',
    planStepsPlaceholder: 'Card steps — one per line',
    tipTitlePlaceholder: 'Title: Tip',
    tipBodyPlaceholder: 'Tip text for this lesson',
    templates: 'Ready templates',
    newWords: 'New words',
    grammar: 'Grammar',
    alphabet: 'Letters and numbers',
    addFirstBlock: 'Add the first theory block',
    addFirstBlockHint: 'Start with text, new words, or a grammar table.',
  },
  ua: {
    moveUp: 'Вище',
    moveDown: 'Нижче',
    deleteBlock: 'Видалити блок',
    blockTitle: 'Заголовок блока',
    textStyle: 'Тип тексту',
    paragraph: 'Звичайний текст',
    numbered: 'Нумерований список',
    bulleted: 'Список',
    ruleStyle: 'Важливе правило',
    explanation: 'Напишіть гарне пояснення…',
    listItems: 'Кожен пункт пишіть з нового рядка',
    uploadPronunciationError: 'Не вдалося завантажити вимову',
    pronunciationAdded: 'Вимову додано',
    loading: 'Завантаження…',
    replacePronunciation: 'Замінити вимову',
    addPronunciation: 'Додати вимову',
    audioPlayError: 'Не вдалося відтворити аудіо',
    audioDeleted: 'Аудіо видалено',
    audioDeleteError: 'Не вдалося видалити аудіо',
    mp3Unavailable: 'MP3 недоступний для завантаження',
    play: 'Прослухати',
    downloadMp3: 'Завантажити MP3',
    deleteAudio: 'Видалити аудіо',
    saveLessonFirst: 'Спочатку збережіть урок',
    vocabTitlePlaceholder: 'Назва: Нові слова',
    emoji: 'Емодзі',
    wordImage: 'Фото слова',
    addWordImage: 'Додати фото',
    replaceWordImage: 'Замінити фото',
    wordImageReady: 'Фото прикріплено',
    removeWordImage: 'Прибрати фото',
    wordPlaceholder: 'Слово: flower',
    translationPlaceholder: 'Переклад: квітка',
    transcriptionPlaceholder: 'Транскрипція: [ˈflaʊə]',
    autoTranscription: 'Автозаповнити IPA',
    pronunciationVariant: 'Варіант вимови',
    ipaNotFound: 'Слова немає у словнику. Транскрипцію можна ввести вручну.',
    ipaUnavailable: 'Локальний словник недоступний. Транскрипцію можна ввести вручну.',
    deleteWord: 'Видалити слово',
    addWord: 'Додати слово',
    tableTitle: 'Назва таблиці',
    row: 'Рядок',
    column: 'Колонка',
    removeRow: 'Прибрати рядок',
    imageUploadError: 'Не вдалося завантажити зображення',
    imageUploaded: 'Зображення завантажено',
    imageTitle: 'Заголовок зображення',
    imageSize: 'Розмір зображення',
    small: 'Невелике',
    medium: 'Середнє',
    imageCaption: 'Підпис під зображенням',
    replaceImage: 'Замінити зображення',
    uploadImage: 'Завантажити зображення',
    audioUploadError: 'Не вдалося завантажити аудіо',
    audioUploaded: 'Аудіозапис завантажено',
    audioTitle: 'Назва: Послухай і повтори',
    audioInstruction: 'Коротка інструкція для дитини',
    replaceAudio: 'Замінити аудіозапис',
    uploadAudio: 'Завантажити аудіо',
    audioAttached: 'Аудіо прикріплено:',
    ruleTitle: 'Назва правила',
    accent: 'Колір акценту',
    pinkAccent: 'Рожевий акцент',
    purpleAccent: 'Фіолетовий акцент',
    mintAccent: 'Мʼятний акцент',
    ruleBody: 'Поясніть правило простими словами…',
    formula: 'Формула: I + am + adjective',
    examplesTitle: 'Назва блока: Приклади',
    exampleTranslation: 'У мене є кіт.',
    exampleNote: 'Необовʼязкова підказка до прикладу',
    addExampleImage: 'Додати картинку прикладу',
    replaceExampleImage: 'Замінити картинку прикладу',
    exampleImageReady: 'Картинку прикладу прикріплено',
    removeExampleImage: 'Прибрати картинку',
    deleteExample: 'Видалити приклад',
    addExample: 'Додати приклад',
    textLists: 'Текст і списки',
    vocabularyCards: 'Словникові картки',
    grammarTable: 'Граматична таблиця',
    image: 'Зображення',
    audio: 'Аудіо',
    rule: 'Правило',
    examples: 'Приклади речень',
    templateAdded: 'Шаблон додано. Тепер його можна змінити під свій урок',
    theorySaved: 'Теорію збережено',
    builderTitle: 'Конструктор теорії',
    builderSubtitle: 'Зберіть красиву сторінку уроку зі змістових блоків',
    saving: 'Зберігаю…',
    saveTheory: 'Зберегти теорію',
    eyebrowPlaceholder: 'Напис над заголовком',
    lessonTitlePlaceholder: 'Красивий заголовок уроку',
    subtitlePlaceholder: 'Короткий вступ до теми',
    sideCards: 'Праві картки уроку',
    planTitlePlaceholder: 'Заголовок: Що будемо робити?',
    planStepsPlaceholder: 'Пункти картки — кожен з нового рядка',
    tipTitlePlaceholder: 'Заголовок: Порада',
    tipBodyPlaceholder: 'Текст поради для цього уроку',
    templates: 'Готові шаблони',
    newWords: 'Нові слова',
    grammar: 'Граматика',
    alphabet: 'Літери й цифри',
    addFirstBlock: 'Додайте перший блок теорії',
    addFirstBlockHint: 'Почніть з тексту, нових слів або граматичної таблиці.',
  },
} as const;

const tc = (lang: Lang) => theoryCopy[lang] || theoryCopy.ru;

const blockMetaBase: Record<TheoryBlock['type'], { icon: typeof Type; color: string }> = {
  text: { icon: Type, color: 'text-purple-500 bg-purple-50' },
  vocabulary: { icon: Languages, color: 'text-pink-500 bg-pink-50' },
  grammar: { icon: Table2, color: 'text-sky-500 bg-sky-50' },
  image: { icon: Image, color: 'text-emerald-500 bg-emerald-50' },
  audio: { icon: Headphones, color: 'text-fuchsia-500 bg-fuchsia-50' },
  rule: { icon: Lightbulb, color: 'text-amber-500 bg-amber-50' },
  examples: { icon: MessageSquareQuote, color: 'text-violet-500 bg-violet-50' },
};

const blockLabel = (lang: Lang, type: TheoryBlock['type']) => {
  const copy = tc(lang);
  return {
    text: copy.textLists,
    vocabulary: copy.vocabularyCards,
    grammar: copy.grammarTable,
    image: copy.image,
    audio: copy.audio,
    rule: copy.rule,
    examples: copy.examples,
  }[type];
};

function BlockToolbar({ index, total, onMove, onDelete, lang }: { index: number; total: number; onMove: (to: number) => void; onDelete: () => void; lang: Lang }) {
  const copy = tc(lang);
  return (
    <div className="flex items-center gap-1">
      <button type="button" className={`${tinyButton} wb-block-move wb-block-move--up`} disabled={index === 0} onClick={() => onMove(index - 1)} title={copy.moveUp}><ArrowUp className="h-4 w-4" /></button>
      <button type="button" className={`${tinyButton} wb-block-move wb-block-move--down`} disabled={index === total - 1} onClick={() => onMove(index + 1)} title={copy.moveDown}><ArrowDown className="h-4 w-4" /></button>
      <button type="button" className={`${tinyButton} wb-theory-danger wb-theory-trash wb-trash`} onClick={onDelete} title={copy.deleteBlock}><Trash2 className="h-4 w-4" /></button>
    </div>
  );
}

function TextEditor({ block, onChange, lang }: { block: TheoryTextBlock; onChange: (b: TheoryTextBlock) => void; lang: Lang }) {
  const copy = tc(lang);
  const styles = [
    { value: 'paragraph', label: copy.paragraph, icon: Type },
    { value: 'numbered', label: copy.numbered, icon: ListOrdered },
    { value: 'bulleted', label: copy.bulleted, icon: List },
    { value: 'rule', label: copy.ruleStyle, icon: Lightbulb },
  ] as const;
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_260px]">
        <input className={inputClass} value={block.title} onChange={e => onChange({ ...block, title: e.target.value })} placeholder={copy.blockTitle} />
        <Select value={block.style} onValueChange={style => onChange({ ...block, style: style as TheoryTextBlock['style'] })}>
          <SelectTrigger className="wb-text-style-trigger h-auto rounded-full" aria-label={copy.textStyle}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="wb-studio wb-options wb-text-style-options" sideOffset={6} align="end">
            {styles.map(style => {
              const Icon = style.icon;
              return <SelectItem key={style.value} value={style.value}>
                <span className="wb-text-style-label"><Icon className="h-4 w-4" aria-hidden="true" />{style.label}</span>
              </SelectItem>;
            })}
          </SelectContent>
        </Select>
      </div>
      <textarea className={`${inputClass} min-h-32 resize-y leading-7`} value={block.body} onChange={e => onChange({ ...block, body: e.target.value })}
        placeholder={block.style === 'paragraph' || block.style === 'rule' ? copy.explanation : copy.listItems} />
    </div>
  );
}

function VocabularyEmojiField({ value, onChange, lang }: { value: string; onChange: (emoji: string) => void; lang: Lang }) {
  const [open, setOpen] = useState(false);
  const copy = tc(lang);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="wb-vocabulary-emoji" aria-label={copy.emoji}>
          <span className="wb-emoji-preview" aria-hidden="true">{value || '⭐'}</span>
          <ChevronDown className="h-3 w-3" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="wb-studio wb-vocabulary-emoji-popover" align="start" sideOffset={8} collisionPadding={12} aria-label={copy.emoji}>
        <Suspense fallback={<p className="wb-help" role="status">{copy.loading}</p>}>
          <WorkbookEmojiPicker lang={lang} onSelect={emoji => { onChange(emoji); setOpen(false); }} />
        </Suspense>
      </PopoverContent>
    </Popover>
  );
}

function VocabularyAudioUpload({ audio, onUploaded, lang }: { audio?: string; onUploaded: (path: string) => void; lang: Lang }) {
  const copy = tc(lang);
  const [uploading, setUploading] = useState(false);
  const upload = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    const path = await uploadWorkbookAsset(file);
    setUploading(false);
    if (!path) return toast.error(copy.uploadPronunciationError);
    onUploaded(path);
    toast.success(copy.pronunciationAdded);
  };

  return (
    <label className="wb-theory-primary inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border border-purple-100 bg-white px-3 py-2 text-xs font-black text-purple-500 transition hover:border-pink-200 hover:bg-pink-50 hover:text-pink-500 dark:border-purple-700 dark:bg-[#241331] dark:text-purple-200">
      {uploading ? <Sparkles className="h-4 w-4 animate-spin" /> : <Volume2 className="h-4 w-4" />}
      {uploading ? copy.loading : audio ? copy.replacePronunciation : copy.addPronunciation}
      <input type="file" accept="audio/*" className="hidden" onChange={e => upload(e.target.files?.[0])} />
    </label>
  );
}

function VocabularyImageUpload({ image, onUploaded, onRemoved, lang }: { image?: string; onUploaded: (path: string) => void; onRemoved: () => void; lang: Lang }) {
  const copy = tc(lang);
  const [uploading, setUploading] = useState(false);
  const upload = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    const path = await uploadWorkbookAsset(file);
    setUploading(false);
    if (!path) return toast.error(copy.imageUploadError);
    onUploaded(path);
    toast.success(copy.imageUploaded);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className={imageUploadButton}>
        {uploading ? <Sparkles className="h-4 w-4 animate-spin" /> : <Image className="h-4 w-4" />}
        {uploading ? copy.loading : image ? copy.replaceWordImage : copy.addWordImage}
        <input type="file" accept="image/*" className="hidden" onChange={e => upload(e.target.files?.[0])} />
      </label>
      {image && (
        <>
          <span className="inline-flex min-h-[34px] items-center rounded-full bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-500 dark:bg-emerald-500/10 dark:text-emerald-100">{copy.wordImageReady}</span>
          <button type="button" onClick={onRemoved} className="wb-theory-remove-photo rounded-full border border-red-100 bg-white px-3 py-2 text-xs font-black text-red-400 hover:bg-red-50 dark:border-red-900 dark:bg-[#241331]">
            {copy.removeWordImage}
          </button>
        </>
      )}
    </div>
  );
}

function AttachedAudioControls({ lessonId, cardId, text, audioUrl, onChanged, lang }: {
  lessonId?: string;
  cardId: string;
  text: string;
  audioUrl?: string;
  onChanged: (audioUrl?: string) => void;
  lang: Lang;
}) {
  const copy = tc(lang);
  const [busy, setBusy] = useState<'delete' | 'download' | null>(null);
  const [playUrl, setPlayUrl] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    if (!audioUrl) {
      setPlayUrl(null);
      return;
    }
    signedLessonAudioUrl(audioUrl).then(url => { if (alive) setPlayUrl(url); });
    return () => { alive = false; };
  }, [audioUrl]);

  const remove = async () => {
    if (!lessonId) return;
    setBusy('delete');
    try {
      await deleteCardAudio(cardId, lessonId);
      onChanged(undefined);
      toast.success(copy.audioDeleted);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : copy.audioDeleteError);
    } finally {
      setBusy(null);
    }
  };

  const download = async () => {
    if (!playUrl) return;
    setBusy('download');
    try {
      const response = await fetch(playUrl);
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = `${text.trim().replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-|-$/g, '') || 'vetoschool-card'}.mp3`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      toast.error(copy.mp3Unavailable);
    } finally {
      setBusy(null);
    }
  };

  if (!audioUrl) return null;

  const buttonClass = 'inline-flex items-center gap-1.5 rounded-full border border-purple-100 bg-white px-3 py-2 text-xs font-black text-purple-500 transition hover:border-pink-200 hover:bg-pink-50 hover:text-pink-500 disabled:cursor-not-allowed disabled:opacity-45 dark:border-purple-700 dark:bg-[#241331] dark:text-purple-200';
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-purple-100 bg-white/70 p-2 dark:border-purple-700 dark:bg-white/5">
      {audioUrl && <>
        <button type="button" onClick={() => playUrl ? new Audio(playUrl).play().catch(() => toast.error(copy.audioPlayError)) : toast.error(copy.loading)} disabled={busy !== null} className={`${buttonClass} wb-audio-action wb-audio-action--play`}><Play className="h-4 w-4" />{copy.play}</button>
        <button type="button" onClick={download} disabled={busy !== null || !playUrl} className={`${buttonClass} wb-audio-action wb-audio-action--download`}>{busy === 'download' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}{copy.downloadMp3}</button>
        <button type="button" onClick={remove} disabled={busy !== null} className={`${buttonClass} text-red-400 hover:border-red-200 hover:bg-red-50 hover:text-red-500 wb-trash wb-trash--audio`}>{busy === 'delete' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}{copy.deleteAudio}</button>
      </>}
      {!lessonId && <span className="text-xs font-bold text-amber-500">{copy.saveLessonFirst}</span>}
    </div>
  );
}

function VocabularyEditor({ block, onChange, lessonId, lang }: { block: TheoryVocabularyBlock; onChange: (b: TheoryVocabularyBlock) => void; lessonId?: string; lang: Lang }) {
  const copy = tc(lang);
  const latestBlock = useRef(block);
  latestBlock.current = block;
  const manualEditVersions = useRef<Record<string, number>>({});
  const [pronunciationChoices, setPronunciationChoices] = useState<Record<string, string[]>>({});
  const [lookupStates, setLookupStates] = useState<Record<string, 'loading' | 'not-found' | 'unavailable' | undefined>>({});
  const updateItem = (itemId: string, patch: Partial<TheoryVocabularyBlock['items'][number]>) => {
    const current = latestBlock.current;
    const next = { ...current, items: current.items.map(item => item.id === itemId ? { ...item, ...patch } : item) };
    latestBlock.current = next;
    onChange(next);
  };
  const lookupWord = async (itemId: string, word: string, force = false) => {
    const lookupWordKey = normalizeIpaWord(word);
    if (!lookupWordKey) return;
    const editVersionAtStart = manualEditVersions.current[itemId] || 0;
    setLookupStates(current => ({ ...current, [itemId]: 'loading' }));
    try {
      const pronunciations = await lookupAmericanPronunciations(lookupWordKey);
      const item = latestBlock.current.items.find(candidate => candidate.id === itemId);
      if (!item || normalizeIpaWord(item.word) !== lookupWordKey) return;
      setPronunciationChoices(current => ({ ...current, [itemId]: pronunciations }));

      if (pronunciations.length === 0) {
        setLookupStates(current => ({ ...current, [itemId]: 'not-found' }));
        if (item.transcriptionSource === 'auto') {
          updateItem(itemId, { transcription: '', transcriptionSource: 'auto', transcriptionWord: lookupWordKey });
        }
        return;
      }

      setLookupStates(current => ({ ...current, [itemId]: undefined }));
      if (force && (manualEditVersions.current[itemId] || 0) !== editVersionAtStart) return;
      const hasManualTranscription = item.transcriptionSource === 'manual'
        || (!item.transcriptionSource && Boolean(item.transcription.trim()));
      if (hasManualTranscription && !force) return;

      const selected = item.transcriptionSource === 'auto'
        && item.transcriptionWord === lookupWordKey
        && pronunciations.includes(item.transcription)
        ? item.transcription
        : pronunciations[0];
      updateItem(itemId, { transcription: selected, transcriptionSource: 'auto', transcriptionWord: lookupWordKey });
    } catch {
      const item = latestBlock.current.items.find(candidate => candidate.id === itemId);
      if (!item || normalizeIpaWord(item.word) !== lookupWordKey) return;
      setPronunciationChoices(current => ({ ...current, [itemId]: [] }));
      setLookupStates(current => ({ ...current, [itemId]: 'unavailable' }));
      if (item.transcriptionSource === 'auto' && item.transcriptionWord !== lookupWordKey) {
        updateItem(itemId, { transcription: '', transcriptionSource: 'auto', transcriptionWord: lookupWordKey });
      }
    }
  };
  return (
    <div className="space-y-3">
      <input className={inputClass} value={block.title} onChange={e => onChange({ ...block, title: e.target.value })} placeholder={copy.vocabTitlePlaceholder} />
      {block.items.map(item => (
        <div key={item.id} className="rounded-2xl border border-purple-100 bg-purple-50/35 p-3 dark:border-purple-700 dark:bg-white/5">
          <div className="grid gap-2 sm:grid-cols-[74px_1fr_1fr]">
            <VocabularyEmojiField value={item.emoji} onChange={emoji => updateItem(item.id, { emoji })} lang={lang} />
            <input className={inputClass} value={item.word} onFocus={() => { void loadAmericanIpaDictionary().catch(() => {}); }} onBlur={() => { void lookupWord(item.id, item.word); }} onChange={e => { updateItem(item.id, { word: e.target.value }); setPronunciationChoices(current => ({ ...current, [item.id]: [] })); setLookupStates(current => ({ ...current, [item.id]: undefined })); }} placeholder={copy.wordPlaceholder} />
            <input className={inputClass} value={item.translation} onChange={e => updateItem(item.id, { translation: e.target.value, translationSource: 'manual', translationWord: undefined, translationLanguage: undefined })} placeholder={copy.translationPlaceholder} />
            <div className="space-y-1.5 sm:col-start-2">
              <div className="flex gap-2">
                <input className={inputClass} value={item.transcription} onChange={e => { manualEditVersions.current[item.id] = (manualEditVersions.current[item.id] || 0) + 1; updateItem(item.id, { transcription: e.target.value, transcriptionSource: 'manual', transcriptionWord: normalizeIpaWord(item.word) }); setLookupStates(current => ({ ...current, [item.id]: undefined })); }} placeholder={copy.transcriptionPlaceholder} aria-label={copy.transcriptionPlaceholder} />
                <button type="button" className={`${tinyButton} wb-theory-refresh`} aria-label={copy.autoTranscription} title={copy.autoTranscription} disabled={!item.word.trim()} onClick={() => { void lookupWord(item.id, item.word, true); }}>
                  {lookupStates[item.id] === 'loading' ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                </button>
              </div>
              {(pronunciationChoices[item.id]?.length || 0) > 1 && <Select value={pronunciationChoices[item.id].includes(item.transcription) ? item.transcription : ''} onValueChange={transcription => updateItem(item.id, { transcription, transcriptionSource: 'auto', transcriptionWord: normalizeIpaWord(item.word) })}>
                <SelectTrigger className="wb-ipa-select-trigger" aria-label={copy.pronunciationVariant}>
                  <SelectValue placeholder={copy.pronunciationVariant} />
                </SelectTrigger>
                <SelectContent className="wb-studio wb-options wb-ipa-options" sideOffset={6} align="start">
                  <SelectGroup>
                    <SelectLabel className="wb-ipa-options-label">{copy.pronunciationVariant}</SelectLabel>
                    {pronunciationChoices[item.id].map((pronunciation, choiceIndex) => <SelectItem key={`${pronunciation}-${choiceIndex}`} value={pronunciation}>{pronunciation}</SelectItem>)}
                  </SelectGroup>
                </SelectContent>
              </Select>}
              {lookupStates[item.id] === 'not-found' && <p className="text-xs font-bold text-purple-400">{copy.ipaNotFound}</p>}
              {lookupStates[item.id] === 'unavailable' && <p className="text-xs font-bold text-amber-500">{copy.ipaUnavailable}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <VocabularyAudioUpload audio={item.audio} lang={lang} onUploaded={audio => updateItem(item.id, { audio })} />
              <button type="button" className={removeItemButton}
                onClick={() => onChange({ ...latestBlock.current, items: latestBlock.current.items.filter(candidate => candidate.id !== item.id) })}>{copy.deleteWord}</button>
            </div>
            <div className="sm:col-span-3">
              <VocabularyImageUpload image={item.image} lang={lang} onUploaded={image => updateItem(item.id, { image })} onRemoved={() => updateItem(item.id, { image: '' })} />
            </div>
            {item.audio_url && <div className="sm:col-span-3">
              <AttachedAudioControls lessonId={lessonId} cardId={item.id} text={item.word} audioUrl={item.audio_url} lang={lang} onChanged={audio_url => updateItem(item.id, { audio_url, audio_voice_id: undefined, audio_model_id: undefined })} />
            </div>}
          </div>
        </div>
      ))}
      <button type="button" onClick={() => onChange({ ...block, items: [...block.items, { id: theoryId(), emoji: '⭐', word: '', transcription: '', translation: '' }] })}
        className={addItemButton}><Plus className="h-4 w-4" />{copy.addWord}</button>
    </div>
  );
}

function ExampleImageUpload({ image, onUploaded, onRemoved, lang }: { image?: string; onUploaded: (path: string) => void; onRemoved: () => void; lang: Lang }) {
  const copy = tc(lang);
  const [uploading, setUploading] = useState(false);
  const upload = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    const path = await uploadWorkbookAsset(file);
    setUploading(false);
    if (!path) return toast.error(copy.imageUploadError);
    onUploaded(path);
    toast.success(copy.imageUploaded);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className={imageUploadButton}>
        {uploading ? <Sparkles className="h-4 w-4 animate-spin" /> : <Image className="h-4 w-4" />}
        {uploading ? copy.loading : image ? copy.replaceExampleImage : copy.addExampleImage}
        <input type="file" accept="image/*" className="hidden" onChange={e => upload(e.target.files?.[0])} />
      </label>
      {image && (
        <>
          <span className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-500 dark:bg-emerald-500/10 dark:text-emerald-100">{copy.exampleImageReady}</span>
          <button type="button" onClick={onRemoved} className="rounded-xl border border-red-100 bg-white px-3 py-2 text-xs font-black text-red-400 hover:bg-red-50 dark:border-red-900 dark:bg-[#241331]">
            {copy.removeExampleImage}
          </button>
        </>
      )}
    </div>
  );
}

function GrammarEditor({ block, onChange, lang }: { block: TheoryGrammarBlock; onChange: (b: TheoryGrammarBlock) => void; lang: Lang }) {
  const copy = tc(lang);
  const setColumn = (index: number, value: string) => onChange({ ...block, columns: block.columns.map((column, i) => i === index ? value : column) });
  const setCell = (rowIndex: number, cellIndex: number, value: string) => onChange({ ...block, rows: block.rows.map((row, r) => r === rowIndex ? row.map((cell, c) => c === cellIndex ? value : cell) : row) });
  return (
    <div className="space-y-3">
      <input className={inputClass} value={block.title} onChange={e => onChange({ ...block, title: e.target.value })} placeholder={copy.tableTitle} />
      <div className="overflow-x-auto rounded-2xl border border-purple-100 dark:border-purple-700">
        <table className="min-w-[620px] w-full border-collapse">
          <thead><tr className="bg-gradient-to-r from-pink-50 to-purple-50 dark:from-pink-950 dark:to-purple-950">
            {block.columns.map((column, index) => <th key={index} className="border-r border-purple-100 p-2 last:border-r-0 dark:border-purple-700"><input className={inputClass} value={column} onChange={e => setColumn(index, e.target.value)} /></th>)}
          </tr></thead>
          <tbody>{block.rows.map((row, rowIndex) => <tr key={rowIndex} className="bg-white dark:bg-[#241331]">
            {block.columns.map((_, cellIndex) => <td key={cellIndex} className="border-r border-t border-purple-100 p-2 last:border-r-0 dark:border-purple-700"><input className={inputClass} value={row[cellIndex] || ''} onChange={e => setCell(rowIndex, cellIndex, e.target.value)} /></td>)}
          </tr>)}</tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => onChange({ ...block, rows: [...block.rows, block.columns.map(() => '')] })} className={addItemButton}><Plus className="h-4 w-4" />{copy.row}</button>
        <button type="button" onClick={() => onChange({ ...block, columns: [...block.columns, copy.column], rows: block.rows.map(row => [...row, '']) })} className={addItemButton}><Plus className="h-4 w-4" />{copy.column}</button>
        {block.rows.length > 1 && <button type="button" onClick={() => onChange({ ...block, rows: block.rows.slice(0, -1) })} className={removeItemButton}>{copy.removeRow}</button>}
      </div>
    </div>
  );
}

function ImageEditor({ block, onChange, lang }: { block: TheoryImageBlock; onChange: (b: TheoryImageBlock) => void; lang: Lang }) {
  const copy = tc(lang);
  const [uploading, setUploading] = useState(false);
  const upload = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    const path = await uploadWorkbookAsset(file);
    setUploading(false);
    if (!path) return toast.error(copy.imageUploadError);
    onChange({ ...block, image: path });
    toast.success(copy.imageUploaded);
  };
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <input className={inputClass} value={block.title} onChange={e => onChange({ ...block, title: e.target.value })} placeholder={copy.imageTitle} />
        <Select value={block.size} onValueChange={size => onChange({ ...block, size: size as TheoryImageBlock['size'] })}>
          <SelectTrigger className="wb-image-size-trigger h-auto rounded-full" aria-label={copy.imageSize}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="wb-studio wb-options wb-image-size-options" sideOffset={6} align="end">
            {(['small', 'medium'] as const).map(size => (
              <SelectItem key={size} value={size}>
                <span className="wb-image-size-label">
                  <span className="wb-image-size-preview" data-size={size} aria-hidden="true"><Image /></span>
                  {copy[size]}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <input className={inputClass} value={block.caption} onChange={e => onChange({ ...block, caption: e.target.value })} placeholder={copy.imageCaption} />
      <label className="wb-media-upload flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-4 font-body text-sm font-black" data-uploading={uploading} aria-busy={uploading}>
        {uploading ? <Sparkles className="h-5 w-5 animate-spin" /> : <Upload className="wb-media-upload-icon h-5 w-5" aria-hidden="true" />}{uploading ? copy.loading : block.image ? copy.replaceImage : copy.uploadImage}
        <input type="file" accept="image/*" disabled={uploading} className="sr-only" onChange={e => upload(e.target.files?.[0])} />
      </label>
    </div>
  );
}

function AudioEditor({ block, onChange, lessonId, lang }: { block: TheoryAudioBlock; onChange: (b: TheoryAudioBlock) => void; lessonId?: string; lang: Lang }) {
  const copy = tc(lang);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState<'delete' | null>(null);
  const generatedAudioUrl = block.audio_url || (/^(https?:|data:|blob:)/.test(block.audio || '') ? '' : block.audio);
  const upload = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    const path = await uploadWorkbookAsset(file);
    setUploading(false);
    if (!path) return toast.error(copy.audioUploadError);
    onChange({ ...block, audio: path });
    toast.success(copy.audioUploaded);
  };
  const removeGenerated = async () => {
    if (!lessonId) return;
    setBusy('delete');
    try {
      await deleteLessonAudioBlock(lessonId, block.id);
      onChange({ ...block, audio: '', audio_url: undefined, audio_voice_id: undefined, audio_model_id: undefined });
      toast.success(copy.audioDeleted);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : copy.audioDeleteError);
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="grid gap-3">
      <input className={inputClass} value={block.title} onChange={e => onChange({ ...block, title: e.target.value })} placeholder={copy.audioTitle} />
      <textarea className={`${inputClass} min-h-24 resize-y`} value={block.description} onChange={e => onChange({ ...block, description: e.target.value })} placeholder={copy.audioInstruction} />
      <label className="wb-media-upload flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-4 font-body text-sm font-black" data-uploading={uploading} aria-busy={uploading}>
        {uploading ? <Sparkles className="h-5 w-5 animate-spin" /> : <Headphones className="wb-media-upload-icon h-5 w-5" aria-hidden="true" />}
        {uploading ? copy.loading : block.audio ? copy.replaceAudio : copy.uploadAudio}
        <input type="file" accept="audio/*" disabled={uploading} className="sr-only" onChange={e => upload(e.target.files?.[0])} />
      </label>
      {block.audio && <div className="truncate rounded-2xl bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-200">{copy.audioAttached} {block.audio}</div>}
      <div className="flex flex-wrap items-center gap-2">
        {generatedAudioUrl && (
          <button type="button" onClick={removeGenerated} disabled={!!busy} className="rounded-full border border-red-100 bg-white px-3 py-2 text-xs font-black text-red-400 hover:bg-red-50 disabled:opacity-60">
            {copy.deleteAudio}
          </button>
        )}
      </div>
    </div>
  );
}

function RuleEditor({ block, onChange, lang }: { block: TheoryRuleBlock; onChange: (b: TheoryRuleBlock) => void; lang: Lang }) {
  const copy = tc(lang);
  const accents = [
    { value: 'pink', label: copy.pinkAccent },
    { value: 'purple', label: copy.purpleAccent },
    { value: 'mint', label: copy.mintAccent },
  ] as const;
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_240px]">
        <input className={inputClass} value={block.title} onChange={e => onChange({ ...block, title: e.target.value })} placeholder={copy.ruleTitle} />
        <Select value={block.accent} onValueChange={accent => onChange({ ...block, accent: accent as TheoryRuleBlock['accent'] })}>
          <SelectTrigger className="wb-rule-accent-trigger h-auto rounded-full" aria-label={copy.accent}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="wb-studio wb-options wb-rule-accent-options" sideOffset={6} align="end">
            {accents.map(accent => (
              <SelectItem key={accent.value} value={accent.value}>
                <span className="wb-rule-accent-label">
                  <span className="wb-rule-accent-swatch" data-accent={accent.value} aria-hidden="true" />
                  {accent.label}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <textarea className={`${inputClass} min-h-28 resize-y leading-7`} value={block.body} onChange={e => onChange({ ...block, body: e.target.value })} placeholder={copy.ruleBody} />
      <input className={inputClass} value={block.formula} onChange={e => onChange({ ...block, formula: e.target.value })} placeholder={copy.formula} />
    </div>
  );
}

function ExamplesEditor({ block, onChange, lessonId, lang }: { block: TheoryExamplesBlock; onChange: (b: TheoryExamplesBlock) => void; lessonId?: string; lang: Lang }) {
  const copy = tc(lang);
  const updateItem = (index: number, patch: Partial<TheoryExamplesBlock['items'][number]>) =>
    onChange({ ...block, items: block.items.map((item, i) => i === index ? { ...item, ...patch } : item) });
  return (
    <div className="space-y-3">
      <input className={inputClass} value={block.title} onChange={e => onChange({ ...block, title: e.target.value })} placeholder={copy.examplesTitle} />
      {block.items.map((item, index) => (
        <div key={item.id} className="grid gap-2 rounded-2xl border border-purple-100 bg-purple-50/35 p-3 sm:grid-cols-2 dark:border-purple-700 dark:bg-white/5">
          <input className={inputClass} value={item.sentence} onChange={e => updateItem(index, { sentence: e.target.value })} placeholder="I have a cat." />
          <input className={inputClass} value={item.translation} onChange={e => updateItem(index, { translation: e.target.value })} placeholder={copy.exampleTranslation} />
          <input className={`${inputClass} sm:col-span-2`} value={item.note} onChange={e => updateItem(index, { note: e.target.value })} placeholder={copy.exampleNote} />
          <div className="sm:col-span-2">
            <ExampleImageUpload image={item.image} lang={lang} onUploaded={image => updateItem(index, { image })} onRemoved={() => updateItem(index, { image: '' })} />
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
            <VocabularyAudioUpload audio={item.audio} lang={lang} onUploaded={audio => updateItem(index, { audio })} />
            <button type="button" className={removeItemButton} onClick={() => onChange({ ...block, items: block.items.filter((_, i) => i !== index) })}>{copy.deleteExample}</button>
          </div>
          {item.audio_url && <div className="sm:col-span-2">
            <AttachedAudioControls lessonId={lessonId} cardId={item.id} text={item.sentence} audioUrl={item.audio_url} lang={lang} onChanged={audio_url => updateItem(index, { audio_url, audio_voice_id: undefined, audio_model_id: undefined })} />
          </div>}
        </div>
      ))}
      <button type="button" onClick={() => onChange({ ...block, items: [...block.items, { id: theoryId(), sentence: '', translation: '', note: '', image: '' }] })} className={addItemButton}><Plus className="h-4 w-4" />{copy.addExample}</button>
    </div>
  );
}

export default function TheoryLessonEditor({ lessonTitle, task, onCreate, onSave, lang = 'ru' }: {
  lessonTitle: string;
  task?: InteractiveTask;
  onCreate: (content: TheoryContent) => Promise<void>;
  onSave: (content: TheoryContent) => Promise<void>;
  lang?: Lang;
}) {
  const copy = tc(lang);
  const [content, setContent] = useState<TheoryContent>(() => ({ ...emptyTheoryContent(lessonTitle), ...(task?.payload_json || {}) }));
  const [saving, setSaving] = useState(false);
  useEffect(() => setContent({ ...emptyTheoryContent(lessonTitle), ...(task?.payload_json || {}) }), [task?.id, lessonTitle]);
  const setBlock = (index: number, block: TheoryBlock) => setContent(current => ({ ...current, blocks: current.blocks.map((item, i) => i === index ? block : item) }));
  const moveBlock = (from: number, to: number) => setContent(current => { const blocks = [...current.blocks]; const [item] = blocks.splice(from, 1); blocks.splice(to, 0, item); return { ...current, blocks }; });
  const makeBlock = (type: TheoryBlock['type']): TheoryBlock => {
    const block = createTheoryBlock(type);
    if (block.type === 'text') return { ...block, title: lang === 'en' ? 'New topic' : lang === 'ua' ? 'Нова тема' : 'Новая тема' };
    if (block.type === 'vocabulary') return { ...block, title: copy.newWords };
    if (block.type === 'grammar') {
      return {
        ...block,
        title: copy.grammarTable,
        columns: lang === 'en' ? ['Form', 'Example', 'Translation'] : lang === 'ua' ? ['Форма', 'Приклад', 'Переклад'] : block.columns,
      };
    }
    if (block.type === 'audio') return { ...block, title: lang === 'en' ? 'Listen and repeat' : lang === 'ua' ? 'Послухай і повтори' : block.title };
    if (block.type === 'rule') return { ...block, title: lang === 'en' ? 'Remember the rule' : lang === 'ua' ? 'Запамʼятай правило' : block.title };
    if (block.type === 'examples') return { ...block, title: copy.examples };
    return block;
  };
  const localizeTemplate = (template: TheoryContent): TheoryContent => {
    if (lang === 'ru') return template;
    const map: Record<string, string> = lang === 'en'
      ? {
          'Разберём правило спокойно и на понятных примерах.': 'Let’s explore the rule calmly with clear examples.',
          'Главное правило': 'Main rule',
          'Напишите здесь короткое и понятное объяснение правила.': 'Write a short, clear explanation of the rule here.',
          'Подлежащее + глагол + дополнение': 'Subject + verb + object',
          'Как строится предложение': 'How the sentence is built',
          'Форма': 'Form',
          'Пример': 'Example',
          'Перевод': 'Translation',
          'Я счастлив(а).': 'I am happy.',
          'Ты добрый/добрая.': 'You are kind.',
          'Примеры предложений': 'Example sentences',
          'am используется с I': 'am is used with I',
          'are используется с you': 'are is used with you',
          'Попробуй сам': 'Try it yourself',
          'Прочитай примеры вслух.\nПридумай своё предложение.': 'Read the examples aloud.\nMake your own sentence.',
          'Знакомимся с новыми буквами и цифрами.': 'Meet new letters and numbers.',
          'Сегодня изучаем': 'Today we learn',
          'Буквы и цифры': 'Letters and numbers',
          'буква A': 'letter A',
          'один': 'one',
          'Послушай произношение': 'Listen to the pronunciation',
          'Нажми Play, послушай и повтори несколько раз.': 'Press Play, listen, and repeat a few times.',
          'Смотри, слушай и запоминай новые слова.': 'Look, listen, and remember new words.',
          'Наша тема': 'Our topic',
          'Сегодня мы познакомимся с новыми английскими словами.': 'Today we will meet new English words.',
          'Новые слова': 'New words',
          'яблоко': 'apple',
          'цветок': 'flower',
          'солнце': 'sun',
          'Послушай и повтори': 'Listen and repeat',
          'Послушай запись и повтори каждое слово.': 'Listen to the recording and repeat each word.',
        }
      : {
          'Разберём правило спокойно и на понятных примерах.': 'Розберімо правило спокійно й на зрозумілих прикладах.',
          'Главное правило': 'Головне правило',
          'Напишите здесь короткое и понятное объяснение правила.': 'Напишіть тут коротке й зрозуміле пояснення правила.',
          'Подлежащее + глагол + дополнение': 'Підмет + дієслово + додаток',
          'Как строится предложение': 'Як будується речення',
          'Пример': 'Приклад',
          'Перевод': 'Переклад',
          'Я счастлив(а).': 'Я щасливий/щаслива.',
          'Ты добрый/добрая.': 'Ти добрий/добра.',
          'Примеры предложений': 'Приклади речень',
          'am используется с I': 'am використовується з I',
          'are используется с you': 'are використовується з you',
          'Попробуй сам': 'Спробуй сам',
          'Прочитай примеры вслух.\nПридумай своё предложение.': 'Прочитай приклади вголос.\nПридумай своє речення.',
          'Знакомимся с новыми буквами и цифрами.': 'Знайомимося з новими літерами й цифрами.',
          'Сегодня изучаем': 'Сьогодні вивчаємо',
          'Буквы и цифры': 'Літери й цифри',
          'буква A': 'літера A',
          'один': 'один',
          'Послушай произношение': 'Послухай вимову',
          'Нажми Play, послушай и повтори несколько раз.': 'Натисни Play, послухай і повтори кілька разів.',
          'Смотри, слушай и запоминай новые слова.': 'Дивись, слухай і запамʼятовуй нові слова.',
          'Наша тема': 'Наша тема',
          'Сегодня мы познакомимся с новыми английскими словами.': 'Сьогодні ми познайомимося з новими англійськими словами.',
          'Новые слова': 'Нові слова',
          'яблоко': 'яблуко',
          'цветок': 'квітка',
          'солнце': 'сонце',
          'Послушай и повтори': 'Послухай і повтори',
          'Послушай запись и повтори каждое слово.': 'Послухай запис і повтори кожне слово.',
        };
    const translate = (value: string) => map[value] || value;
    return {
      ...template,
      subtitle: translate(template.subtitle),
      blocks: template.blocks.map(block => {
        if (block.type === 'text') return { ...block, title: translate(block.title), body: translate(block.body) };
        if (block.type === 'vocabulary') return { ...block, title: translate(block.title), items: block.items.map(item => ({ ...item, translation: translate(item.translation) })) };
        if (block.type === 'grammar') return { ...block, title: translate(block.title), columns: block.columns.map(translate), rows: block.rows.map(row => row.map(translate)) };
        if (block.type === 'audio') return { ...block, title: translate(block.title), description: translate(block.description) };
        if (block.type === 'rule') return { ...block, title: translate(block.title), body: translate(block.body), formula: translate(block.formula) };
        if (block.type === 'examples') return { ...block, title: translate(block.title), items: block.items.map(item => ({ ...item, translation: translate(item.translation), note: translate(item.note) })) };
        return block;
      }),
    };
  };
  const applyTemplate = (template: TheoryTemplate) => {
    const prepared = localizeTemplate(createTheoryTemplate(template, content.title || lessonTitle));
    setContent(current => ({
      ...current,
      eyebrow: current.blocks.length === 0 ? prepared.eyebrow : current.eyebrow,
      title: current.title || prepared.title,
      subtitle: current.subtitle || prepared.subtitle,
      blocks: [...current.blocks, ...prepared.blocks],
    }));
    toast.success(copy.templateAdded);
  };
  const save = async () => {
    setSaving(true);
    try {
      if (task) await onSave(content);
      else await onCreate(content);
      toast.success(copy.theorySaved);
    } finally {
      setSaving(false);
    }
  };
  return (
    <section className="space-y-4 rounded-3xl border border-purple-100 bg-white p-4 shadow-sm dark:border-purple-700 dark:bg-[#1f122d]">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-100 to-purple-100 text-purple-600"><BookOpen className="h-5 w-5" /></span><div><div className="font-display text-lg font-black text-purple-800 dark:text-purple-100">{copy.builderTitle}</div><p className="text-xs font-bold text-purple-400">{copy.builderSubtitle}</p></div></div>
        <button type="button" onClick={save} disabled={saving} className="wb-theory-primary inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-pink-400 to-purple-500 px-4 py-2.5 text-sm font-black text-white shadow-lg transition disabled:opacity-50">{saving ? copy.saving : copy.saveTheory}</button>
      </header>
      <div className="grid gap-3 sm:grid-cols-3">
        <input className={inputClass} value={content.eyebrow} onChange={e => setContent({ ...content, eyebrow: e.target.value })} placeholder={copy.eyebrowPlaceholder} />
        <input className={`${inputClass} sm:col-span-2`} value={content.title} onChange={e => setContent({ ...content, title: e.target.value })} placeholder={copy.lessonTitlePlaceholder} />
        <input className={`${inputClass} sm:col-span-3`} value={content.subtitle} onChange={e => setContent({ ...content, subtitle: e.target.value })} placeholder={copy.subtitlePlaceholder} />
      </div>
      <div className="rounded-3xl border border-purple-100 bg-gradient-to-r from-purple-50/80 via-white to-pink-50/80 p-3 dark:border-purple-700 dark:from-purple-500/10 dark:via-white/5 dark:to-pink-500/10">
        <div className="mb-3 flex items-center gap-2 font-display text-sm font-black text-purple-700 dark:text-purple-100">
          <Lightbulb className="h-4 w-4 text-amber-400" />{copy.sideCards}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            className={inputClass}
            value={content.planTitle || ''}
            onChange={e => setContent({ ...content, planTitle: e.target.value })}
            placeholder={copy.planTitlePlaceholder}
          />
          <input
            className={inputClass}
            value={content.tipTitle || ''}
            onChange={e => setContent({ ...content, tipTitle: e.target.value })}
            placeholder={copy.tipTitlePlaceholder}
          />
          <textarea
            className={`${inputClass} min-h-28 resize-y leading-7`}
            value={(content.planSteps || []).join('\n')}
            onChange={e => setContent({ ...content, planSteps: e.target.value.split('\n') })}
            placeholder={copy.planStepsPlaceholder}
          />
          <textarea
            className={`${inputClass} min-h-28 resize-y leading-7`}
            value={content.tipBody || ''}
            onChange={e => setContent({ ...content, tipBody: e.target.value })}
            placeholder={copy.tipBodyPlaceholder}
          />
        </div>
      </div>
      <div className="wb-theory-templates rounded-3xl border border-pink-100 bg-gradient-to-r from-pink-50/80 via-white to-purple-50/80 p-3 dark:border-purple-700 dark:from-pink-500/10 dark:via-white/5 dark:to-purple-500/10">
        <div className="mb-2 flex items-center gap-2 font-display text-sm font-black text-purple-700 dark:text-purple-100"><Wand2 className="h-4 w-4 text-pink-400" />{copy.templates}</div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => applyTemplate('vocabulary')} className="inline-flex items-center gap-2 rounded-2xl border border-white bg-white px-3 py-2 text-xs font-black text-purple-700 shadow-sm transition dark:border-purple-700 dark:bg-[#2a183a] dark:text-purple-100"><Languages className="h-4 w-4 text-pink-400" />{copy.newWords}</button>
          <button type="button" onClick={() => applyTemplate('grammar')} className="inline-flex items-center gap-2 rounded-2xl border border-white bg-white px-3 py-2 text-xs font-black text-purple-700 shadow-sm transition dark:border-purple-700 dark:bg-[#2a183a] dark:text-purple-100"><BookOpen className="h-4 w-4 text-pink-400" />{copy.grammar}</button>
          <button type="button" onClick={() => applyTemplate('alphabet')} className="inline-flex items-center gap-2 rounded-2xl border border-white bg-white px-3 py-2 text-xs font-black text-purple-700 shadow-sm transition dark:border-purple-700 dark:bg-[#2a183a] dark:text-purple-100"><svg className="h-4 w-4 text-pink-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m2 18 4-12 4 12M3.5 14h5M15 9l3-3v12M15 18h6" /></svg>{copy.alphabet}</button>
          {(Object.keys(blockMetaBase) as TheoryBlock['type'][]).filter(type => type !== 'vocabulary').map(type => { const meta = blockMetaBase[type]; const Icon = meta.icon; return <button type="button" key={type} onClick={() => setContent(current => ({ ...current, blocks: [...current.blocks, makeBlock(type)] }))} className="inline-flex items-center gap-2 rounded-2xl border border-white bg-white px-3 py-2 text-xs font-black text-purple-700 shadow-sm transition dark:border-purple-700 dark:bg-[#2a183a] dark:text-purple-100"><Icon className="h-4 w-4 text-pink-400" />{blockLabel(lang, type)}</button>; })}
        </div>
      </div>
      {content.blocks.length === 0 && <div className="rounded-3xl border border-dashed border-purple-200 bg-purple-50/40 p-8 text-center"><p className="font-display font-black text-purple-700">{copy.addFirstBlock}</p><p className="mt-1 text-sm font-bold text-purple-400">{copy.addFirstBlockHint}</p></div>}
      <div className="space-y-3">{content.blocks.map((block, index) => { const meta = blockMetaBase[block.type]; const Icon = meta.icon; return <article key={block.id} className="rounded-3xl border border-purple-100 bg-gradient-to-br from-white to-purple-50/35 p-4 dark:border-purple-700 dark:from-[#241331] dark:to-[#1c1029]"><div className="mb-3 flex items-center justify-between gap-3"><div className="flex items-center gap-2 font-display text-sm font-black text-purple-700 dark:text-purple-100"><span className={`flex h-9 w-9 items-center justify-center rounded-2xl ${meta.color}`}><Icon className="h-4 w-4" /></span>{block.type === 'vocabulary' ? block.title || copy.newWords : blockLabel(lang, block.type)}</div><BlockToolbar index={index} total={content.blocks.length} lang={lang} onMove={to => moveBlock(index, to)} onDelete={() => setContent(current => ({ ...current, blocks: current.blocks.filter((_, i) => i !== index) }))} /></div>{block.type === 'text' && <TextEditor block={block} lang={lang} onChange={next => setBlock(index, next)} />}{block.type === 'vocabulary' && <VocabularyEditor block={block} lang={lang} onChange={next => setBlock(index, next)} lessonId={task?.lesson_id} />}{block.type === 'grammar' && <GrammarEditor block={block} lang={lang} onChange={next => setBlock(index, next)} />}{block.type === 'image' && <ImageEditor block={block} lang={lang} onChange={next => setBlock(index, next)} />}{block.type === 'audio' && <AudioEditor block={block} lang={lang} onChange={next => setBlock(index, next)} lessonId={task?.lesson_id} />}{block.type === 'rule' && <RuleEditor block={block} lang={lang} onChange={next => setBlock(index, next)} />}{block.type === 'examples' && <ExamplesEditor block={block} lang={lang} onChange={next => setBlock(index, next)} lessonId={task?.lesson_id} />}</article>; })}</div>
    </section>
  );
}
