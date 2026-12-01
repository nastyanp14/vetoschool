import { signedUrlFor, type InteractiveTask } from './workbooks';
import type { MechanicType } from './mechanics';
import { VoiceManager, type VoiceClip } from './voiceManager';

// Add real ID/path pairs here as files arrive; existing paths stay unchanged.
// A Storage resolver can also be configured once on the global manager.
export const interactiveVoiceCatalog: Readonly<Record<string, string>> = {
  matchingInstruction: '/sounds/matching-instruction.mp3',
  trueFalseInstruction: '/sounds/true-false-instruction.mp3',
  oddOneOutInstruction: '/sounds/odd-one-out-instruction.mp3',
  fillLettersInstruction: '/sounds/fill-letters-instruction.mp3',
  categorySortingInstruction: '/sounds/category-sorting-instruction.mp3',
  wordSearchInstruction: '/sounds/word-search-instruction.mp3',
  anagramInstruction: '/sounds/anagram-instruction.mp3',
  speakingInstruction: '/sounds/speaking-instruction.mp3',
  cipherDecoderInstruction: '/sounds/cipher-decoder-instruction.mp3',
  miniShopInstruction: '/sounds/mini-shop-instruction.mp3',
};

type TaskVoiceEvents = Partial<Record<'instruction' | 'correct' | 'wrong' | 'complete' | 'hint', string>>;
// Future feedback phrases are assigned centrally, without editing task components.
export const interactiveTaskVoices: Partial<Record<MechanicType, TaskVoiceEvents>> = {
  matching: { instruction: 'matchingInstruction' },
  word_lego: { instruction: 'matchingInstruction' },
  true_false: { instruction: 'trueFalseInstruction' },
  odd_one_out: { instruction: 'oddOneOutInstruction' },
  fill_letters: { instruction: 'fillLettersInstruction' },
  category_sorting: { instruction: 'categorySortingInstruction' },
  word_search: { instruction: 'wordSearchInstruction' },
  anagram_unscramble: { instruction: 'anagramInstruction' },
  speaking_practice: { instruction: 'speakingInstruction' },
  cipher_decoder: { instruction: 'cipherDecoderInstruction' },
  mini_shop: { instruction: 'miniShopInstruction' },
};

export const voiceAssetId = (path: string) => `asset:${path}`;
export async function resolveInteractiveVoiceUrl(id: string): Promise<string> {
  if (Object.prototype.hasOwnProperty.call(interactiveVoiceCatalog, id)) return interactiveVoiceCatalog[id];
  if (!id.startsWith('asset:')) return '';
  const path = id.slice('asset:'.length);
  if (/^(https?:|data:|blob:|\/)/.test(path)) return path;
  return (await signedUrlFor(path, 3600)) || '';
}

export function speakingVoiceClip(source: string, text: string, lang: string): VoiceClip | null {
  if (source) return { id: voiceAssetId(source) };
  return text.trim() ? { text, lang } : null;
}

export function getTaskVoicePlan(task: Pick<InteractiveTask, 'mechanic_type' | 'payload_json'> | undefined) {
  const events = interactiveTaskVoices[task?.mechanic_type] || {};
  const intro: VoiceClip[] = events.instruction ? [{ id: events.instruction }] : [];
  if (task?.mechanic_type === 'speaking_practice') {
    const payload = task.payload_json || {};
    const model = speakingVoiceClip(String(payload.audio || '').trim(), String(payload.target || payload.prompt || '').trim(), 'en-US');
    if (model) intro.push(model);
  }
  return {
    events,
    intro,
    preload: [...new Set([...Object.values(events), ...intro.flatMap(clip => 'id' in clip ? [clip.id] : [])])],
  };
}

export const voiceManager = new VoiceManager(resolveInteractiveVoiceUrl);
