import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { OllamaProvider, TutorError, type ServerAIProvider } from './ollama';
import { generatedExerciseSchema, isInjection, isUnsafe, learningContext, messages, minimizeText, requestsPersonalData, requestSchema, selectKind, systemPrompt, type GeneratedExercise, type Language, type TutorInput } from './policy';

type Session = { userId: string; materials: (input: TutorInput) => Promise<string> };
type Solution = GeneratedExercise & { id: string; userId: string; expires: number; attempts: number; language: Language };
export class SolutionVault {
  constructor(private readonly key: Buffer) { if (key.length !== 32) throw new Error('Expected 32-byte key'); }
  seal(value: Solution) {
    const iv = randomBytes(12); const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url');
  }
  open(token: string, userId: string): Solution {
    try {
      const buffer = Buffer.from(token, 'base64url');
      const decipher = createDecipheriv('aes-256-gcm', this.key, buffer.subarray(0, 12)); decipher.setAuthTag(buffer.subarray(12, 28));
      const value: Solution = JSON.parse(Buffer.concat([decipher.update(buffer.subarray(28)), decipher.final()]).toString());
      if (value.userId !== userId || value.expires < Date.now() || value.attempts >= 100) throw new Error();
      return value;
    } catch { throw new TutorError('EXERCISE_EXPIRED', 400); }
  }
}

// One active Ollama request, a bounded FIFO, and one in-flight generation per student.
export class RequestQueue {
  private active = false;
  private waiting: { resolve: (release: () => void) => void; reject: (e: unknown) => void; signal: AbortSignal; abort: () => void }[] = [];
  constructor(private readonly maxWaiting = 6) {}
  async acquire(signal: AbortSignal): Promise<() => void> {
    signal.throwIfAborted();
    if (!this.active) { this.active = true; return () => this.release(); }
    if (this.waiting.length >= this.maxWaiting) throw new TutorError('QUEUE_FULL', 429);
    return new Promise((resolve, reject) => {
      const entry = { resolve, reject, signal, abort: () => { this.waiting = this.waiting.filter(x => x !== entry); reject(signal.reason); } };
      this.waiting.push(entry); signal.addEventListener('abort', entry.abort, { once: true });
    });
  }
  private release() {
    const entry = this.waiting.shift();
    if (!entry) { this.active = false; return; }
    entry.signal.removeEventListener('abort', entry.abort);
    entry.resolve(() => this.release());
  }
}
export function createTutorServer(deps: {
  authenticate: (token: string, signal: AbortSignal) => Promise<Session>;
  vault: SolutionVault;
  provider?: ServerAIProvider;
  timeoutMs?: number;
  queue?: RequestQueue;
}) {
  const provider = deps.provider ?? new OllamaProvider();
  const queue = deps.queue ?? new RequestQueue();
  const inFlight = new Set<string>();
  const rates = new Map<string, { count: number; reset: number }>();
  const encoder = new TextEncoder();
  const headers = { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json', ...(status === 429 ? { 'Retry-After': '60' } : {}) } });
  return async (request: Request): Promise<Response> => {
    const controller = new AbortController();
    const abort = () => controller.abort(request.signal.reason); request.signal.addEventListener('abort', abort, { once: true });
    if (request.signal.aborted) abort();
    const timeout = setTimeout(() => controller.abort(new TutorError('TIMEOUT', 504)), deps.timeoutMs ?? 90_000);
    const cleanup = () => { clearTimeout(timeout); request.signal.removeEventListener('abort', abort); };
    let userId: string | undefined;
    let reserved = false;
    try {
      if (request.method !== 'POST') throw new TutorError('METHOD_NOT_ALLOWED', 405);
      const token = request.headers.get('Authorization')?.match(/^Bearer ([^\s]{16,8192})$/)?.[1];
      if (!token) throw new TutorError('UNAUTHORIZED', 401);
      if (!request.headers.get('Content-Type')?.startsWith('application/json')) throw new TutorError('INVALID_REQUEST', 400);
      const session = await deps.authenticate(token, controller.signal); userId = session.userId;
      const now = Date.now();
      for (const [id, rate] of rates) if (rate.reset < now) rates.delete(id);
      const rate = rates.get(userId) ?? { count: 0, reset: now + 60_000 };
      rate.count++; rates.set(userId, rate);
      if (rate.count > 12) throw new TutorError('RATE_LIMIT', 429);
      const raw = await request.text();
      if (Buffer.byteLength(raw) > 24_000) throw new TutorError('REQUEST_TOO_LARGE', 413);
      let body: unknown; try { body = JSON.parse(raw); } catch { throw new TutorError('INVALID_REQUEST', 400); }
      const pathname = new URL(request.url).pathname;
      if (pathname === '/api/ai-tutor/check') {
        const parsed = z.object({ verificationToken: z.string().min(40).max(6000), answer: z.string().trim().min(1).max(200) }).strict().safeParse(body);
        if (!parsed.success) throw new TutorError('INVALID_REQUEST', 400);
        const solution = deps.vault.open(parsed.data.verificationToken, userId);
        const correct = normalize(parsed.data.answer) === normalize(solution.answer);
        const attempts = solution.attempts + 1;
        const safeHint = solution.hint && !normalize(solution.hint).includes(normalize(solution.answer)) ? solution.hint : '';
        const feedback = correct ? messages[solution.language].correct + solution.explanation : messages[solution.language].retry + (safeHint ? ` ${safeHint}` : '');
        cleanup();
        return json({ correct, attempts, completed: correct, feedback, verificationToken: deps.vault.seal({ ...solution, attempts }) }, 200);
      }
      if (pathname !== '/api/ai-tutor/chat') throw new TutorError('NOT_FOUND', 404);
      const parsed = requestSchema.safeParse(body);
      if (!parsed.success) throw new TutorError('INVALID_REQUEST', 400);
      const input = learningContext(parsed.data);
      if (inFlight.has(userId)) throw new TutorError('ALREADY_GENERATING', 429);
      inFlight.add(userId); reserved = true;
      const stream = new ReadableStream<Uint8Array>({
        start(output) {
          const emit = (data: unknown) => { if (!controller.signal.aborted) output.enqueue(encoder.encode(JSON.stringify(data) + '\n')); };
          void (async () => {
            let release: (() => void) | undefined;
            try {
              if (isUnsafe(input.text) || isInjection(input.text)) {
                emit({ type: 'blocks', blocks: [{ type: 'text', text: messages[input.context.interfaceLanguage].blocked }] });
                emit({ type: 'done' }); return;
              }
              if (input.history.some(h => h.text.includes('[Unfinished ')) && /answer|solution|solve|ответ|реши|відповід|розв[’']?яж/i.test(input.text)) {
                emit({ type: 'blocks', blocks: [{ type: 'hint', text: messages[input.context.interfaceLanguage].unfinished }] });
                emit({ type: 'done' }); return;
              }
              emit({ type: 'status', status: 'queued' });
              release = await queue.acquire(controller.signal);
              emit({ type: 'status', status: 'generating' });
              const materials = await session.materials(input); controller.signal.throwIfAborted();
              const kind = selectKind(input);
              // Only text from a bounded tail; roles are assigned here, never client system roles.
              let budget = 1800;
              const history: { role: 'user' | 'assistant'; content: string }[] = [];
              for (const h of [...input.history].reverse()) {
                const content = minimizeText(h.text).slice(0, Math.min(800, budget));
                if (!content || isUnsafe(content) || isInjection(content)) continue;
                history.unshift({ role: h.role === 'student' ? 'user' : 'assistant', content }); budget -= content.length;
                if (budget <= 0) break;
              }
              const prompt = [{ role: 'system' as const, content: systemPrompt(input, kind, materials.slice(0, 1400)) }, ...history, { role: 'user' as const, content: minimizeText(input.text) }];
              let full = ''; let pending = '';
              for await (const part of provider.stream(prompt, kind, controller.signal)) {
                controller.signal.throwIfAborted(); full += part;
                if (full.length > (kind === 'text' ? 2400 : 5000)) throw new TutorError('INVALID_MODEL_RESPONSE', 502);
                if (isUnsafe(full) || requestsPersonalData(full) || /<\/?think>|<\|(?:system|assistant)|https?:\/\//i.test(full)) throw new TutorError('CONTENT_BLOCKED', 502);
                if (kind === 'text') {
                  pending += part;
                  // Moderate complete sentences before display. Never expose raw token fragments.
                  const boundary = /[.!?]\s|\n/.exec(pending);
                  if (boundary) { const end = boundary.index + boundary[0].length; emit({ type: 'delta', text: pending.slice(0, end) }); pending = pending.slice(end); }
                }
              }
              if (kind === 'text') {
                if (!full.trim()) throw new TutorError('INVALID_MODEL_RESPONSE', 502);
                if (pending) emit({ type: 'delta', text: pending });
              } else {
                let value: unknown; try { value = JSON.parse(full); } catch { throw new TutorError('INVALID_MODEL_RESPONSE', 502); }
                const result = generatedExerciseSchema.safeParse(value);
                if (!result.success || result.data.kind !== kind) throw new TutorError('INVALID_MODEL_RESPONSE', 502);
                const id = randomUUID();
                const verificationToken = deps.vault.seal({ ...result.data, id, userId: session.userId, expires: Date.now() + 30 * 86400_000, attempts: 0, language: input.context.interfaceLanguage });
                emit({ type: 'blocks', blocks: [{ type: 'exercise', exercise: { id, kind, prompt: result.data.prompt, options: result.data.options, answer: '', explanation: '', verificationToken, attempts: 0, completed: false } }] });
              }
              emit({ type: 'done' });
            } catch (error) {
              if (!request.signal.aborted) {
                const code = controller.signal.aborted ? 'TIMEOUT' : error instanceof TutorError ? error.code : 'GENERATION_FAILED';
                // Bypass emit's abort guard for a terminal timeout error.
                try { output.enqueue(encoder.encode(JSON.stringify({ type: 'error', code }) + '\n')); } catch { /* disconnected */ }
              }
            } finally {
              release?.(); inFlight.delete(session.userId); cleanup();
              try { output.close(); } catch { /* canceled stream */ }
            }
          })();
        },
        cancel() { controller.abort(); },
      });
      return new Response(stream, { headers });
    } catch (error) {
      cleanup(); if (reserved && userId) inFlight.delete(userId);
      const failure = controller.signal.aborted && !request.signal.aborted ? new TutorError('TIMEOUT', 504) : error instanceof TutorError ? error : new TutorError('SERVER_UNAVAILABLE');
      return json({ error: failure.code }, failure.status);
    }
  };
}
function normalize(value: string) { return value.normalize('NFKC').trim().toLowerCase().replace(/[.!?]+$/, '').trim(); }
