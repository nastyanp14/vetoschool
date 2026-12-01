import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AITutorService, buildStudentContext, checkTutorExercise, compactTutorHistory, loadConversations, OllamaAIProvider, saveConversations, saveServerConversations } from './service';
import { supabase } from '@/integrations/supabase/client';
import { validateTutorMessage, type Conversation, type TutorMessage } from './types';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { getSession: vi.fn(), getUser: vi.fn() }, from: vi.fn() } }));
const mockFetch = vi.fn();
const input = { text: 'Hello!', context: buildStudentContext('en') };
function response(events: unknown[]) {
  return new Response(events.map(e => JSON.stringify(e)).join('\n') + '\n', { headers: { 'Content-Type': 'application/x-ndjson' } });
}
beforeEach(() => {
  vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: { access_token: 'student-jwt' } }, error: null } as Awaited<ReturnType<typeof supabase.auth.getSession>>);
  vi.stubGlobal('fetch', mockFetch); mockFetch.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

describe('AI Tutor browser provider', () => {
  it('defaults to Ollama through the same-origin server and never sends a child name or solution', async () => {
    expect(new AITutorService().mode).toBe('ollama');
    mockFetch.mockResolvedValue(response([{ type: 'delta', text: 'Hi! ' }, { type: 'delta', text: 'Let’s learn.' }, { type: 'done' }]));
    const chunks = []; for await (const blocks of new OllamaAIProvider().stream({ ...input, context: { ...input.context, vocabulary: ['cat'], completedTopics: ['test'] } })) chunks.push(blocks);
    expect(chunks).toEqual([[{ type: 'text', text: 'Hi! ' }], [{ type: 'text', text: 'Hi! Let’s learn.' }]]);
    expect(mockFetch.mock.calls[0][0]).toBe('/api/ai-tutor/chat');
    expect(mockFetch.mock.calls[0][1].headers.Authorization).toBe('Bearer student-jwt');
    expect(JSON.parse(mockFetch.mock.calls[0][1].body).context).toEqual({ interfaceLanguage: 'en' });
  });
  it('rejects missing login before making a request', async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: null }, error: null });
    await expect(new OllamaAIProvider().respond(input)).rejects.toMatchObject({ code: 'UNAUTHORIZED' }); expect(mockFetch).not.toHaveBeenCalled();
  });
  it.each([
    [{ type: 'delta', text: 'partial' }],
    [{ type: 'blocks', blocks: [{ type: 'raw_html', text: '<script>' }] }, { type: 'done' }],
    [{ type: 'error', code: 'TIMEOUT' }],
  ])('handles incomplete streams, invalid blocks, and server errors', async (...events) => {
    mockFetch.mockResolvedValue(response(events));
    await expect(new OllamaAIProvider().respond(input)).rejects.toBeInstanceOf(Error);
  });
  it('excludes private exercise solutions from the bounded history', () => {
    const message: TutorMessage = { id: 'm', createdAt: new Date().toISOString(), role: 'tutor', blocks: [{ type: 'exercise', exercise: { id: 'q', kind: 'fill_blanks', prompt: 'She ___ soccer.', answer: 'secret', explanation: 'private explanation', attempts: 0, completed: false } }] };
    const history = compactTutorHistory(Array(20).fill(message));
    expect(history).toHaveLength(8); expect(JSON.stringify(history)).not.toMatch(/secret|private explanation/); expect(history[0].text).toContain('Unfinished');
  });
  it('retains Supabase ownership and surfaces save failures instead of silently losing history', async () => {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({ data: { user: { id: 'one' } }, error: null } as Awaited<ReturnType<typeof supabase.auth.getUser>>);
    const upsert = vi.fn().mockResolvedValue({ error: null });
    vi.mocked(supabase.from).mockReturnValue({ upsert } as unknown as ReturnType<typeof supabase.from>);
    const now = new Date().toISOString(); const chat: Conversation = { id: 'chat', title: 'English', createdAt: now, updatedAt: now, messages: [] };
    await saveServerConversations('two', [chat]); expect(upsert).not.toHaveBeenCalled();
    await saveServerConversations('one', [chat]); expect(upsert.mock.calls[0][0][0].user_id).toBe('one');
    upsert.mockResolvedValueOnce({ error: { message: 'RLS denied' } });
    await expect(saveServerConversations('one', [chat])).rejects.toMatchObject({ message: 'RLS denied' });
  });
  it('checks encrypted cards on the server and permits persisting/restoring them', async () => {
    const exercise = { id: 'q', kind: 'multiple_choice' as const, prompt: 'She ___ soccer.', options: ['play', 'plays'], answer: '', explanation: '', verificationToken: 'encrypted'.repeat(12), attempts: 0, completed: false };
    expect(validateTutorMessage([{ type: 'exercise', exercise }])).not.toBeNull();
    mockFetch.mockResolvedValue(new Response(JSON.stringify({ correct: true, feedback: 'Great job!', attempts: 1, verificationToken: 'updated-token' })));
    const checked = await checkTutorExercise(exercise, 'plays');
    expect(mockFetch.mock.calls[0][0]).toBe('/api/ai-tutor/check'); expect(checked.exercise.completed).toBe(true);
    const values = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => values.get(k), setItem: (k: string, v: string) => values.set(k, v) });
    const now = new Date().toISOString(); const conversation: Conversation = { id: 'chat', title: 'English', createdAt: now, updatedAt: now, messages: [{ id: 'message', role: 'tutor', createdAt: now, blocks: [{ type: 'exercise', exercise }] }] };
    saveConversations('one', [conversation]); expect(loadConversations('one')).toEqual([conversation]); expect(loadConversations('two')).toEqual([]);
  });
});
