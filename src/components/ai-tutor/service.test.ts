import { beforeEach, describe, expect, it } from 'vitest';
import { AITutorService, buildStudentContext, loadConversations, MockAIProvider, saveConversations } from './service';
import { exerciseRegistry, validateTutorMessage } from './types';

describe('AI Tutor mock architecture', () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
      removeItem: (key: string) => { values.delete(key); },
    } });
  });
  it('provides the five explicitly prepared topics and clearly identifies as mock', async () => {
    const provider = new MockAIProvider();
    expect(provider.mode).toBe('mock');
    for (const text of ['There are books', 'Present Simple', 'Animals', 'My Family', 'Colors']) {
      const blocks = await provider.respond({ text, context: buildStudentContext('en') });
      expect(blocks.some(block => block.type === 'exercise')).toBe(true);
    }
  });

  it('returns an honest boundary for an unsupported question', async () => {
    const blocks = await new AITutorService(new MockAIProvider()).reply({ text: 'Tell me about space travel', context: buildStudentContext('en') });
    expect(blocks[0]).toMatchObject({ type: 'text' });
    expect((blocks[0] as { text: string }).text).toContain('haven’t connected a real AI');
  });

  it('validates only safe structured blocks and supported exercise payloads', () => {
    expect(validateTutorMessage([{ type: 'text', text: 'A safe example.' }])).not.toBeNull();
    expect(validateTutorMessage([{ type: 'raw_html', html: '<script>alert(1)</script>' }])).toBeNull();
    expect(validateTutorMessage([{ type: 'exercise', exercise: { kind: 'speaking', prompt: 'Speak', answer: 'x' } }])).toBeNull();
    expect(validateTutorMessage([{ type: 'image', src: '//example.com/track.png', alt: 'unsafe' }])).toBeNull();
    expect(validateTutorMessage([{ type: 'exercise', exercise: { id: 'q1', kind: 'multiple_choice', prompt: 'Pick one', answer: 'A', explanation: 'A is correct', options: ['A', 'B'], attempts: 0, completed: false } }])).not.toBeNull();
    expect(Object.values(exerciseRegistry).filter(item => item.supported)).toHaveLength(3);
  });

  it('stores histories under separate student keys', () => {
    const conversation = { id: 'chat-1', title: 'Practice', createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', messages: [] };
    saveConversations('student-a', [conversation]);
    expect(loadConversations('student-a')).toHaveLength(1);
    expect(loadConversations('student-b')).toHaveLength(0);
    localStorage.removeItem('vetoschool:ai-tutor:v1:student-a');
  });
});
