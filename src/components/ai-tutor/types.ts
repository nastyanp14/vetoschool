import type { Lang } from '@/lib/i18n';

export type ExerciseKind = 'multiple_choice' | 'fill_blanks' | 'true_false' | 'matching' | 'anagram' | 'word_order' | 'translation' | 'flashcards' | 'picture_quiz' | 'listening' | 'speaking' | 'vocabulary_review';
export type Exercise = {
  id: string; kind: ExerciseKind; prompt: string; options?: string[]; answer: string; explanation: string;
  verificationToken?: string; sentence?: string; hint?: string; attempts: number; completed: boolean; correct?: boolean;
};
export type TutorBlock =
  | { type: 'text' | 'explanation' | 'feedback' | 'hint' | 'vocabulary' | 'suggestion' | 'lesson_summary'; text: string; title?: string }
  | { type: 'exercise'; exercise: Exercise }
  | { type: 'audio'; src: string; label: string }
  | { type: 'image'; src: string; alt: string };
export type TutorMessage = { id: string; role: 'student' | 'tutor'; createdAt: string; blocks: TutorBlock[] };
export type Conversation = { id: string; title: string; createdAt: string; updatedAt: string; messages: TutorMessage[] };
export type StudentContext = { ageGroup?: '5-7' | '8-10' | '11-12'; level?: string; interfaceLanguage: Lang; currentTopic?: string; completedTopics: string[]; vocabulary: string[]; commonMistakes: string[] };

export const exerciseRegistry: Record<ExerciseKind, { label: string; supported: boolean }> = {
  multiple_choice: { label: 'Multiple choice', supported: true }, fill_blanks: { label: 'Fill in the blanks', supported: true }, true_false: { label: 'True or false', supported: true },
  matching: { label: 'Matching', supported: false }, anagram: { label: 'Anagram', supported: false }, word_order: { label: 'Word order', supported: false }, translation: { label: 'Translation', supported: false }, flashcards: { label: 'Flashcards', supported: false }, picture_quiz: { label: 'Picture quiz', supported: false }, listening: { label: 'Listening', supported: false }, speaking: { label: 'Speaking', supported: false }, vocabulary_review: { label: 'Vocabulary review', supported: false },
};

const allowedBlocks = new Set(['text', 'explanation', 'exercise', 'feedback', 'hint', 'vocabulary', 'audio', 'image', 'suggestion', 'lesson_summary']);
function isLocalAssetPath(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.split('/').includes('..');
}
function isSupportedExercise(value: unknown): value is Exercise {
  if (!value || typeof value !== 'object') return false;
  const exercise = value as Partial<Exercise>;
  return typeof exercise.id === 'string' && exercise.id.length <= 80
    && typeof exercise.kind === 'string' && exercise.kind in exerciseRegistry && exerciseRegistry[exercise.kind as ExerciseKind].supported
    && typeof exercise.prompt === 'string' && exercise.prompt.length > 0 && exercise.prompt.length <= 300
    && typeof exercise.answer === 'string' && exercise.answer.length <= 200 && (exercise.answer.length > 0 || typeof exercise.verificationToken === 'string' && exercise.verificationToken.length >= 40 && exercise.verificationToken.length <= 6000)
    && typeof exercise.explanation === 'string' && exercise.explanation.length <= 2000
    && (exercise.options === undefined || (Array.isArray(exercise.options) && exercise.options.length <= 8 && exercise.options.every(option => typeof option === 'string' && option.length <= 120)))
    && (exercise.sentence === undefined || typeof exercise.sentence === 'string' && exercise.sentence.length <= 300)
    && (exercise.hint === undefined || typeof exercise.hint === 'string' && exercise.hint.length <= 1000)
    && Number.isInteger(exercise.attempts) && Number(exercise.attempts) >= 0 && Number(exercise.attempts) <= 100
    && typeof exercise.completed === 'boolean'
    && (exercise.correct === undefined || typeof exercise.correct === 'boolean');
}
export function validateTutorMessage(value: unknown): TutorBlock[] | null {
  if (!Array.isArray(value) || value.length > 12) return null;
  const result: TutorBlock[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object' || !allowedBlocks.has((item as { type?: string }).type ?? '')) return null;
    const block = item as Record<string, unknown>;
    if (block.type === 'exercise') {
      if (!isSupportedExercise(block.exercise)) return null;
      result.push({ type: 'exercise', exercise: block.exercise });
    } else if (['text', 'explanation', 'feedback', 'hint', 'vocabulary', 'suggestion', 'lesson_summary'].includes(String(block.type))) {
      if (typeof block.text !== 'string' || block.text.length > 5000) return null;
      result.push({ type: block.type as 'text', text: block.text, ...(typeof block.title === 'string' ? { title: block.title.slice(0, 100) } : {}) });
    } else if (block.type === 'audio' && isLocalAssetPath(block.src) && typeof block.label === 'string') result.push({ type: 'audio', src: block.src, label: block.label.slice(0, 120) });
    else if (block.type === 'image' && isLocalAssetPath(block.src) && typeof block.alt === 'string') result.push({ type: 'image', src: block.src, alt: block.alt.slice(0, 160) });
    else return null;
  }
  return result;
}
