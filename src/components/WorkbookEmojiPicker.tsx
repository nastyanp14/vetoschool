import EmojiPicker, { type PickerLabels } from 'emoji-picker-react';
import type { Lang } from '@/lib/i18n';

const datasets = {
  en: () => import('emoji-picker-react/data/emojis-en'),
  ru: () => import('emoji-picker-react/data/emojis-ru'),
  ua: () => import('emoji-picker-react/data/emojis-uk'),
};

const labels: Record<Lang, Partial<PickerLabels>> = {
  en: {},
  ru: {
    searchPlaceholder: 'Найти эмодзи', searchLabel: 'Поиск эмодзи', searchClear: 'Очистить поиск',
    searchResultsNone: 'Эмодзи не найдены', searchResultsOne: 'Найден 1 эмодзи', searchResultsMany: 'Найдено эмодзи: %n',
    categoryNavigation: 'Категории эмодзи', loading: 'Загрузка эмодзи…', loadingError: 'Не удалось загрузить эмодзи', retryLoading: 'Повторить',
    skinToneNeutral: 'Без оттенка кожи', skinToneLight: 'Светлый оттенок кожи', skinToneMediumLight: 'Умеренно светлый оттенок кожи',
    skinToneMedium: 'Средний оттенок кожи', skinToneMediumDark: 'Умеренно тёмный оттенок кожи', skinToneDark: 'Тёмный оттенок кожи',
  },
  ua: {
    searchPlaceholder: 'Знайти емодзі', searchLabel: 'Пошук емодзі', searchClear: 'Очистити пошук',
    searchResultsNone: 'Емодзі не знайдено', searchResultsOne: 'Знайдено 1 емодзі', searchResultsMany: 'Знайдено емодзі: %n',
    categoryNavigation: 'Категорії емодзі', loading: 'Завантаження емодзі…', loadingError: 'Не вдалося завантажити емодзі', retryLoading: 'Повторити',
    skinToneNeutral: 'Без відтінку шкіри', skinToneLight: 'Світлий відтінок шкіри', skinToneMediumLight: 'Помірно світлий відтінок шкіри',
    skinToneMedium: 'Середній відтінок шкіри', skinToneMediumDark: 'Помірно темний відтінок шкіри', skinToneDark: 'Темний відтінок шкіри',
  },
};

export default function WorkbookEmojiPicker({ lang, onSelect }: { lang: Lang; onSelect: (emoji: string) => void }) {
  return <EmojiPicker
    className="wb-emoji-picker"
    emojiData={datasets[lang]}
    labels={labels[lang]}
    emojiStyle="native"
    colorScheme="light"
    width="100%"
    height={320}
    autoFocusSearch
    previewConfig={{ showPreview: false }}
    onEmojiClick={selection => onSelect(selection.emoji)}
  />;
}
