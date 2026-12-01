import type { Conversation, Exercise, StudentContext, TutorBlock, TutorMessage } from './types';
import { validateTutorMessage } from './types';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';

export type TutorScenario = 'there_is' | 'present_simple' | 'animals' | 'family' | 'colors';
export type TutorRequest = { text: string; scenario?: TutorScenario; kind?: 'text' | 'multiple_choice' | 'fill_blanks' | 'true_false'; context: StudentContext; history?: TutorMessage[]; signal?: AbortSignal };
export interface AIProvider {
  readonly mode: 'mock' | 'remote' | 'ollama';
  respond(input: TutorRequest): Promise<TutorBlock[]>;
  stream?(input: TutorRequest): AsyncIterable<TutorBlock[]>;
}
export type TutorIntent = 'explain' | 'practice' | 'talk' | 'homework' | 'vocabulary' | 'test';

const scenarioKeywords: Record<TutorScenario, string[]> = {
  there_is: ['there is', 'there are', 'there’s', 'there are'], present_simple: ['present simple', 'simple present', 'do and does', 'does she', 'he plays'],
  animals: ['animal', 'animals', 'animal words', 'vocabulary animals'], family: ['my family', 'family', 'mother and father', 'brother and sister'], colors: ['color', 'colors', 'colour', 'colours'],
};
const createExercise = (kind: Exercise['kind'], prompt: string, answer: string, explanation: string, options?: string[], sentence?: string): Exercise => ({ id: crypto.randomUUID(), kind, prompt, answer, explanation, options, sentence, attempts: 0, completed: false });
const intro: Record<TutorScenario, (text: string) => TutorBlock[]> = {
  there_is: text => [
    { type: 'explanation', title: 'There is / There are', text: 'Use **There is** for one thing and **There are** for two or more things. We use these phrases to say that something exists in a place.' },
    { type: 'vocabulary', title: 'Examples', text: 'There is a cat on the bed.\nThere are two books on the table.' },
    { type: 'hint', text: 'Quick check: look at the noun. Is it one thing or more than one?' },
    { type: 'exercise', exercise: createExercise('multiple_choice', '___ three apples in the basket.', 'There are', '“Apples” is plural, so we use There are.', ['There is', 'There are', 'It is']) },
  ],
  present_simple: () => [
    { type: 'explanation', title: 'Present Simple', text: 'We use the Present Simple for habits and things that are usually true. With **he**, **she**, or **it**, add **-s** to most verbs.' },
    { type: 'vocabulary', title: 'Examples', text: 'I play tennis on Saturdays.\nShe plays tennis on Saturdays.\nDo you like apples?\nDoes he like apples?' },
    { type: 'exercise', exercise: createExercise('fill_blanks', 'Complete the sentence: Mia ___ to school every day.', 'walks', 'With “Mia” (she), add -s: walks.', undefined, 'Mia ___ to school every day.') },
  ],
  animals: () => [
    { type: 'explanation', title: 'Animals', text: 'Let’s practise animal words. Match each word with a clue in your head: **cat** — a small pet that says “meow”; **elephant** — a very large animal with a trunk; **bird** — an animal that can fly.' },
    { type: 'vocabulary', title: 'Say them aloud', text: 'cat · dog · bird · fish · elephant · rabbit' },
    { type: 'exercise', exercise: createExercise('multiple_choice', 'Which animal has a long trunk?', 'elephant', 'An elephant has a long trunk.', ['rabbit', 'elephant', 'fish']) },
  ],
  family: () => [
    { type: 'explanation', title: 'My Family', text: 'Let’s practise talking about family. You can use **This is my…** to introduce someone. You never need to share real names or private details.' },
    { type: 'vocabulary', title: 'Useful words', text: 'mother · father · sister · brother · grandmother · grandfather' },
    { type: 'suggestion', text: 'Try a pretend sentence: “This is my sister. She likes music.”' },
    { type: 'exercise', exercise: createExercise('fill_blanks', 'Complete: My mother ___ kind.', 'is', 'Use “is” with one person: My mother is kind.', undefined, 'My mother ___ kind.') },
  ],
  colors: () => [
    { type: 'explanation', title: 'Colors', text: 'Color words describe things. In American English, we spell it **color**. Let’s check a few familiar colors.' },
    { type: 'vocabulary', title: 'Color words', text: 'red · blue · green · yellow · purple · orange' },
    { type: 'exercise', exercise: createExercise('true_false', 'The sky is usually blue on a clear day.', 'true', 'That is true. A clear daytime sky usually looks blue.') },
  ],
};

export class MockAIProvider implements AIProvider {
  readonly mode = 'mock' as const;
  async respond({ text, scenario, context, signal }: { text: string; scenario?: TutorScenario; context: StudentContext; signal?: AbortSignal }): Promise<TutorBlock[]> {
    if (signal?.aborted) throw signal.reason ?? new DOMException('Aborted', 'AbortError');
    const normalized = text.toLocaleLowerCase();
    const selected = scenario ?? (Object.entries(scenarioKeywords).find(([, words]) => words.some(word => normalized.includes(word)))?.[0] as TutorScenario | undefined);
    let blocks: TutorBlock[];
    if (selected) blocks = intro[selected](text);
    else blocks = [{ type: 'text', text: 'I’m in practice mode, so I can only guide a few prepared topics right now: **There is / There are**, **Present Simple**, **Animals**, **My Family**, and **Colors**. I haven’t connected a real AI yet, so I can’t answer that question reliably. Choose one of the topics below to continue.' }];
    if (context.interfaceLanguage !== 'en') blocks = [{ type: 'hint', text: context.interfaceLanguage === 'ru' ? 'Примеры английского здесь используют American English.' : 'Приклади англійської тут використовують American English.' }, ...blocks];
    return validateTutorMessage(blocks) ?? [{ type: 'text', text: 'This practice example could not be displayed safely. Please try another topic.' }];
  }
}

export class AITutorService {
  constructor(private readonly provider: AIProvider = new OllamaAIProvider()) {}
  get mode() { return this.provider.mode; }
  async reply(input: TutorRequest) { return this.provider.respond(input); }
  async *stream(input: TutorRequest): AsyncIterable<TutorBlock[]> {
    if (this.provider.stream) { yield* this.provider.stream(input); return; }
    yield await this.provider.respond(input);
  }
}

export const buildStudentContext = (lang: StudentContext['interfaceLanguage']): StudentContext => ({ interfaceLanguage: lang, completedTopics: [], vocabulary: [], commonMistakes: [] });
const storageKey = (userId: string) => `vetoschool:ai-tutor:v1:${encodeURIComponent(userId)}`;
export function loadConversations(userId: string): Conversation[] {
  if (!userId || typeof localStorage === 'undefined') return [];
  try { const value: unknown = JSON.parse(localStorage.getItem(storageKey(userId)) ?? '[]'); return Array.isArray(value) ? value.filter(isConversation).slice(0, 100) : []; } catch { return []; }
}
export function saveConversations(userId: string, conversations: Conversation[]) {
  if (!userId || typeof localStorage === 'undefined') return;
  localStorage.setItem(storageKey(userId), JSON.stringify(conversations.slice(0, 100)));
}
export async function loadServerConversations(userId: string): Promise<{ available: boolean; conversations: Conversation[] }> {
  if (!userId) return { available: false, conversations: [] };
  const { data: authData } = await supabase.auth.getUser();
  if (authData.user?.id !== userId) return { available: false, conversations: [] };
  const { data, error } = await supabase.from('ai_tutor_conversations').select('id,user_id,title,messages,created_at,updated_at').eq('user_id', authData.user.id).order('updated_at', { ascending: false });
  if (error || !data) return { available: false, conversations: [] };
  const conversations = data.map(row => ({ id: row.id, title: row.title, createdAt: row.created_at, updatedAt: row.updated_at, messages: Array.isArray(row.messages) ? row.messages as unknown as TutorMessage[] : [] })).filter(isConversation).slice(0, 100);
  return { available: true, conversations };
}
export async function saveServerConversations(userId: string, conversations: Conversation[]) {
  if (!userId || conversations.length === 0) return;
  const { data: authData } = await supabase.auth.getUser();
  if (authData.user?.id !== userId) return;
  const { error } = await supabase.from('ai_tutor_conversations').upsert(conversations.slice(0, 100).map(conversation => ({
    id: conversation.id, user_id: authData.user!.id, title: conversation.title.slice(0, 64),
    messages: conversation.messages as unknown as Json, created_at: conversation.createdAt, updated_at: conversation.updatedAt,
  })), { onConflict: 'id' });
  if (error) throw error;
}
export async function deleteServerConversation(userId: string, conversationId: string) {
  if (!userId) return;
  const { data: authData } = await supabase.auth.getUser();
  if (authData.user?.id !== userId) return;
  await supabase.from('ai_tutor_conversations').delete().eq('id', conversationId).eq('user_id', authData.user.id);
}
function isConversation(value: unknown): value is Conversation {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<Conversation>;
  return typeof row.id === 'string' && row.id.length <= 80
    && typeof row.title === 'string' && row.title.length > 0 && row.title.length <= 64
    && typeof row.createdAt === 'string' && Number.isFinite(Date.parse(row.createdAt))
    && typeof row.updatedAt === 'string' && Number.isFinite(Date.parse(row.updatedAt))
    && Array.isArray(row.messages) && row.messages.length <= 500
    && row.messages.every((message: TutorMessage) => message && typeof message.id === 'string' && message.id.length <= 80
      && (message.role === 'student' || message.role === 'tutor')
      && typeof message.createdAt === 'string' && Number.isFinite(Date.parse(message.createdAt))
      && Array.isArray(message.blocks) && validateTutorMessage(message.blocks) !== null);
}

export class TutorConnectionError extends Error {
  constructor(public readonly code: string) { super(code); }
}
async function authorizedFetch(endpoint: string, body: unknown, signal?: AbortSignal) {
  const { data } = await supabase.auth.getSession();
  if (signal?.aborted) throw signal.reason ?? new DOMException('Aborted', 'AbortError');
  if (!data.session?.access_token) throw new TutorConnectionError('UNAUTHORIZED');
  const response = await fetch(endpoint, {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session.access_token}` }, body: JSON.stringify(body),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new TutorConnectionError(typeof error.error === 'string' ? error.error : 'SERVER_UNAVAILABLE');
  }
  return response;
}
export function compactTutorHistory(history: TutorMessage[] = []) {
  return history.slice(-8).map(message => ({
    role: message.role,
    text: message.blocks.map(block => block.type === 'exercise'
      ? `[${block.exercise.completed ? 'Completed' : 'Unfinished'} ${block.exercise.kind} exercise; use its answer controls]`
      : 'text' in block ? block.text : '').join('\n').slice(0, 800),
  }));
}
export class OllamaAIProvider implements AIProvider {
  readonly mode = 'ollama' as const;
  async respond(input: TutorRequest) { let blocks: TutorBlock[] = []; for await (const next of this.stream(input)) blocks = next; return blocks; }
  async *stream(input: TutorRequest): AsyncIterable<TutorBlock[]> {
    const timeout = new AbortController();
    const abort = () => timeout.abort(input.signal?.reason);
    input.signal?.addEventListener('abort', abort, { once: true });
    if (input.signal?.aborted) abort();
    const timer = setTimeout(() => timeout.abort(new TutorConnectionError('TIMEOUT')), 100_000);
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    try {
      const response = await authorizedFetch('/api/ai-tutor/chat', {
        text: input.text, scenario: input.scenario, kind: input.kind,
        context: { interfaceLanguage: input.context.interfaceLanguage, ageGroup: input.context.ageGroup, level: input.context.level },
        history: compactTutorHistory(input.history),
      }, timeout.signal);
      if (!response.headers.get('Content-Type')?.includes('application/x-ndjson') || !response.body) throw new TutorConnectionError('SERVER_UNAVAILABLE');
      reader = response.body.getReader(); const decoder = new TextDecoder();
      let pending = ''; let text = ''; let blocks: TutorBlock[] = []; let completed = false; let bytes = 0;
      const parse = (line: string): TutorBlock[] | null => {
        const event = JSON.parse(line);
        if (event.type === 'error') throw new TutorConnectionError(event.code);
        if (event.type === 'done') { completed = true; return null; }
        if (event.type === 'delta') {
          if (typeof event.text !== 'string' || (text += event.text).length > 5000) throw new TutorConnectionError('INVALID_RESPONSE');
          return [{ type: 'text', text }];
        }
        if (event.type === 'blocks') {
          const valid = validateTutorMessage(event.blocks);
          if (!valid) throw new TutorConnectionError('INVALID_RESPONSE');
          blocks = valid; return blocks;
        }
        if (event.type !== 'status') throw new TutorConnectionError('INVALID_RESPONSE');
        return null;
      };
      while (true) {
        const chunk = await reader.read(); pending += decoder.decode(chunk.value, { stream: !chunk.done }); bytes += chunk.value?.byteLength ?? 0;
        if (bytes > 100_000 || pending.length > 20_000) throw new TutorConnectionError('INVALID_RESPONSE');
        let index: number;
        while ((index = pending.indexOf('\n')) >= 0) { const line = pending.slice(0, index); pending = pending.slice(index + 1); if (line.trim()) { const result = parse(line); if (result) yield result; } }
        if (chunk.done) break;
      }
      if (pending.trim()) { const result = parse(pending); if (result) yield result; }
      if (!completed || (!text && !blocks.length)) throw new TutorConnectionError('INCOMPLETE_RESPONSE');
    } finally {
      clearTimeout(timer); input.signal?.removeEventListener('abort', abort);
      await reader?.cancel().catch(() => undefined); reader?.releaseLock();
    }
  }
}
export async function checkTutorExercise(exercise: Exercise, answer: string, signal?: AbortSignal): Promise<{ exercise: Exercise; correct: boolean; feedback: string }> {
  // Preserve previously saved mock exercises. New Ollama cards are always checked server-side.
  if (!exercise.verificationToken) {
    const correct = answer.trim().toLowerCase() === exercise.answer.trim().toLowerCase();
    return { correct, exercise: { ...exercise, attempts: exercise.attempts + 1, completed: correct, correct }, feedback: correct ? exercise.explanation : exercise.hint ?? 'Look at the sentence and try again.' };
  }
  const response = await authorizedFetch('/api/ai-tutor/check', { verificationToken: exercise.verificationToken, answer }, signal);
  const result = await response.json();
  if (typeof result.correct !== 'boolean' || !Number.isInteger(result.attempts) || typeof result.feedback !== 'string' || typeof result.verificationToken !== 'string') throw new TutorConnectionError('INVALID_RESPONSE');
  return { correct: result.correct, feedback: result.feedback, exercise: { ...exercise, attempts: result.attempts, completed: result.correct, correct: result.correct, verificationToken: result.verificationToken } };
}
