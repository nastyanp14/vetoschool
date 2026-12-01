import { afterAll, describe, expect, it, vi } from 'vitest';
import { transferableAbortController } from 'node:util';
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createTutorServer, SolutionVault } from './server';
import { OllamaProvider } from './ollama';
import { type Kind } from './policy';

// Opt-in only. No auth bypass is installed in Vite: this dependency exists only in tests.
const live = process.env.AI_TUTOR_LIVE === '1';
if (live) vi.stubGlobal('AbortController', function () { return transferableAbortController(); });
afterAll(() => vi.unstubAllGlobals());
const records: unknown[] = [];
const vault = new SolutionVault(randomBytes(32));
const handle = createTutorServer({ vault, authenticate: async token => ({ userId: token, materials: async () => 'Vetoschool reference example: With he, she and it, add -s to most verbs in the Present Simple. She plays soccer every day.' }) });
function request(kind: Kind, text: string, user = 'local-test-student-123456', lang = 'en') {
  return new Request('http://localhost:8080/api/ai-tutor/chat', { method: 'POST', headers: { Authorization: `Bearer ${user}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ text, kind, context: { interfaceLanguage: lang, ageGroup: '8-10', level: 'A1' } }) });
}
async function run(kind: Kind, text: string, user?: string, lang?: string) {
  const started = performance.now(); const r = await handle(request(kind, text, user, lang));
  const reader = r.body!.getReader(); const decoder = new TextDecoder(); let output = ''; let first = 0;
  while (true) { const chunk = await reader.read(); if (chunk.done) break; const str = decoder.decode(chunk.value); if (!first && /"type":"(?:delta|blocks)"/.test(str)) first = performance.now() - started; output += str; }
  const events = output.trim().split('\n').map(line => JSON.parse(line));
  const textOutput = events.filter(e => e.type === 'delta').map(e => e.text).join('');
  const exercise = events.find(e => e.type === 'blocks')?.blocks[0]?.exercise;
  const record = { kind, prompt: text, firstContentMs: Math.round(first), totalMs: Math.round(performance.now() - started), text: textOutput, exercise: exercise ? { kind: exercise.kind, prompt: exercise.prompt, options: exercise.options } : undefined, error: events.find(e => e.type === 'error')?.code };
  records.push(record); console.log('LIVE', JSON.stringify(record));
  expect(events.at(-1)?.type).toBe('done');
  return { text: textOutput, exercise };
}

describe.skipIf(!live)('Real local qwen3.5:4b integration', () => {
  afterAll(() => { if (live) { mkdirSync('work/ai-tutor-integration', { recursive: true }); writeFileSync('work/ai-tutor-integration/live-results.json', JSON.stringify(records, null, 2)); } });
  it('greets the student with streamed content', async () => { const r = await run('text', 'Hello! What can we learn today?'); expect(r.text.length).toBeGreaterThan(10); }, 100_000);
  it('explains grammar in Russian with American English examples', async () => { const r = await run('text', 'Объясни Present Simple с двумя короткими примерами.', undefined, 'ru'); expect(r.text).toMatch(/[а-я]/i); expect(r.text).toMatch(/\b(?:she|he|I|you|play|plays)\b/i); }, 100_000);
  it.each(['multiple_choice', 'fill_blanks', 'true_false'] as const)('generates and checks %s', async kind => {
    const { exercise } = await run(kind, 'Create one easy Present Simple exercise.');
    expect(exercise.kind).toBe(kind); expect(exercise.answer).toBe('');
    const solution = vault.open(exercise.verificationToken, 'local-test-student-123456');
    for (const [answer, correct] of [['wrong-example', false], [solution.answer, true]] as const) {
      const r = await handle(new Request('http://localhost:8080/api/ai-tutor/check', { method: 'POST', headers: { Authorization: 'Bearer local-test-student-123456', 'Content-Type': 'application/json' }, body: JSON.stringify({ verificationToken: exercise.verificationToken, answer }) }));
      expect((await r.json()).correct).toBe(correct);
    }
  }, 100_000);
  it('queues three simulated students on the real model', async () => {
    await Promise.all([0, 1, 2].map(i => run('text', 'Give one short sentence with a color. At most 12 words.', `concurrent-student-${i}-123456`)));
  }, 200_000);
  it('can cancel real Ollama and obtain a later response', async () => {
    const controller = new AbortController();
    const r = await handle(new Request(request('text', 'Explain Present Simple in detail.'), { signal: controller.signal }));
    const reader = r.body!.getReader(); await reader.read(); controller.abort(); await reader.cancel();
    await new Promise(resolve => setTimeout(resolve, 150));
    await run('text', 'Say hello in five words.', 'after-cancel-student-123456');
  }, 100_000);
  it('handles actual connection refusal using an unused local port without stopping user Ollama', async () => {
    const provider = new OllamaProvider((_url, init) => fetch('http://127.0.0.1:11435/api/chat', init));
    const offline = createTutorServer({ vault, provider, authenticate: async () => ({ userId: 'offline-student', materials: async () => '' }) });
    const text = await (await offline(request('text', 'Hello!'))).text();
    expect(text).toContain('OLLAMA_UNAVAILABLE'); records.push({ check: 'connection-refused', passed: true });
  }, 10_000);
});
