export type TheoryTextStyle = 'paragraph' | 'numbered' | 'bulleted' | 'rule';

export interface TheoryTextBlock {
  id: string;
  type: 'text';
  title: string;
  body: string;
  style: TheoryTextStyle;
}

export interface TheoryVocabularyItem {
  id: string;
  emoji: string;
  word: string;
  transcription: string;
  transcriptionSource?: 'auto' | 'manual';
  transcriptionWord?: string;
  translation: string;
  translationSource?: 'auto' | 'manual';
  translationWord?: string;
  translationLanguage?: 'ru' | 'uk' | 'cs';
  image?: string;
  audio?: string;
  audio_url?: string;
  audio_voice_id?: string;
  audio_model_id?: string;
}

export interface TheoryVocabularyBlock {
  id: string;
  type: 'vocabulary';
  title: string;
  translationLanguage?: 'ru' | 'uk' | 'cs';
  items: TheoryVocabularyItem[];
}

export interface TheoryGrammarBlock {
  id: string;
  type: 'grammar';
  title: string;
  columns: string[];
  rows: string[][];
}

export interface TheoryImageBlock {
  id: string;
  type: 'image';
  title: string;
  caption: string;
  image: string;
  size: 'small' | 'medium';
}

export interface TheoryAudioBlock {
  id: string;
  type: 'audio';
  title: string;
  description: string;
  audio: string;
  audio_url?: string;
  audio_voice_id?: string;
  audio_model_id?: string;
}

export interface TheoryRuleBlock {
  id: string;
  type: 'rule';
  title: string;
  body: string;
  formula: string;
  accent: 'pink' | 'purple' | 'mint';
}

export interface TheoryExampleItem {
  id: string;
  sentence: string;
  translation: string;
  note: string;
  image?: string;
  audio?: string;
  audio_url?: string;
  audio_voice_id?: string;
  audio_model_id?: string;
}

export interface TheoryExamplesBlock {
  id: string;
  type: 'examples';
  title: string;
  items: TheoryExampleItem[];
}

export type TheoryBlock = TheoryTextBlock | TheoryVocabularyBlock | TheoryGrammarBlock | TheoryImageBlock | TheoryAudioBlock | TheoryRuleBlock | TheoryExamplesBlock;

export interface TheoryContent {
  eyebrow: string;
  title: string;
  subtitle: string;
  planTitle?: string;
  planSteps?: string[];
  tipTitle?: string;
  tipBody?: string;
  blocks: TheoryBlock[];
}

export const emptyTheoryContent = (lessonTitle = ''): TheoryContent => ({
  eyebrow: 'VetoSchool Theory',
  title: lessonTitle,
  subtitle: '',
  planTitle: '',
  planSteps: [],
  tipTitle: '',
  tipBody: '',
  blocks: [],
});

export const theoryId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `theory-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export function createTheoryBlock(type: TheoryBlock['type']): TheoryBlock {
  if (type === 'vocabulary') {
    return {
      id: theoryId(), type, title: 'Новые слова',
      items: [{ id: theoryId(), emoji: '🌸', word: '', transcription: '', translation: '' }],
    };
  }
  if (type === 'grammar') {
    return {
      id: theoryId(), type, title: 'Грамматическое правило',
      columns: ['Форма', 'Пример', 'Перевод'],
      rows: [['', '', '']],
    };
  }
  if (type === 'image') {
    return { id: theoryId(), type, title: '', caption: '', image: '', size: 'medium' };
  }
  if (type === 'audio') {
    return { id: theoryId(), type, title: 'Послушай и повтори', description: '', audio: '' };
  }
  if (type === 'rule') {
    return { id: theoryId(), type, title: 'Запомни правило', body: '', formula: '', accent: 'pink' };
  }
  if (type === 'examples') {
    return {
      id: theoryId(), type, title: 'Примеры',
      items: [{ id: theoryId(), sentence: '', translation: '', note: '', image: '' }],
    };
  }
  return { id: theoryId(), type: 'text', title: 'Новая тема', body: '', style: 'paragraph' };
}

export type TheoryTemplate = 'vocabulary' | 'grammar' | 'alphabet';
export type TheoryTemplateContent = Omit<TheoryContent, 'blocks'> & { blocks: [TheoryBlock] };

export function createTheoryTemplate(template: TheoryTemplate, lessonTitle: string): TheoryTemplateContent {
  if (template === 'grammar') {
    return {
      eyebrow: 'VetoSchool Grammar',
      title: lessonTitle || 'Grammar Time',
      subtitle: 'Разберём правило спокойно и на понятных примерах.',
      blocks: [
        {
          id: theoryId(), type: 'grammar', title: 'Как строится предложение',
          columns: ['Форма', 'Пример', 'Перевод'],
          rows: [['I am …', 'I am happy.', 'Я счастлив(а).'], ['You are …', 'You are kind.', 'Ты добрый/добрая.']],
        },
      ],
    };
  }
  if (template === 'alphabet') {
    return {
      eyebrow: 'VetoSchool Basics',
      title: lessonTitle || 'Letters & Numbers',
      subtitle: 'Знакомимся с новыми буквами и цифрами.',
      blocks: [
        {
          id: theoryId(), type: 'vocabulary', title: 'Буквы и цифры',
          items: [
            { id: theoryId(), emoji: '🅰️', word: 'A', transcription: '[eɪ]', translation: 'буква A' },
            { id: theoryId(), emoji: '1️⃣', word: 'One', transcription: '[wʌn]', translation: 'один' },
          ],
        },
      ],
    };
  }
  return {
    eyebrow: 'VetoSchool Words',
    title: lessonTitle || 'New Words',
    subtitle: 'Смотри, слушай и запоминай новые слова.',
    blocks: [
      {
        id: theoryId(), type: 'vocabulary', title: 'Новые слова',
        items: [
          { id: theoryId(), emoji: '🍎', word: 'Apple', transcription: '[ˈæp.əl]', translation: 'яблоко' },
          { id: theoryId(), emoji: '🌸', word: 'Flower', transcription: '[ˈflaʊ.ər]', translation: 'цветок' },
          { id: theoryId(), emoji: '☀️', word: 'Sun', transcription: '[sʌn]', translation: 'солнце' },
        ],
      },
    ],
  };
}
