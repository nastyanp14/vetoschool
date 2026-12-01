import { schemaForKind, type Kind } from './policy';

export class TutorError extends Error {
  constructor(public readonly code: string, public readonly status = 503) { super(code); }
}
export interface ServerAIProvider {
  stream(messages: { role: 'system' | 'user' | 'assistant'; content: string }[], kind: Kind, signal: AbortSignal): AsyncIterable<string>;
}
// Fixed loopback endpoint. Never accept a URL/model/system prompt from the browser.
export class OllamaProvider implements ServerAIProvider {
  constructor(private readonly fetcher: typeof fetch = fetch) {}
  async *stream(messages: { role: 'system' | 'user' | 'assistant'; content: string }[], kind: Kind, signal: AbortSignal) {
    let response: Response;
    try {
      response = await this.fetcher('http://127.0.0.1:11434/api/chat', {
        method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, redirect: 'error',
        body: JSON.stringify({ model: 'qwen3.5:4b', think: false, stream: true, keep_alive: '5m', messages,
          options: { num_ctx: 4096, num_predict: kind === 'text' ? 220 : 400, temperature: kind === 'text' ? 0.35 : 0.1 },
          ...(kind !== 'text' ? { format: schemaForKind(kind) } : {}),
        }),
      });
    } catch (error) { if (signal.aborted) throw error; throw new TutorError('OLLAMA_UNAVAILABLE'); }
    if (!response.ok || !response.body) throw new TutorError(response.status === 404 ? 'MODEL_UNAVAILABLE' : 'OLLAMA_UNAVAILABLE');
    const reader = response.body.getReader();
    const decoder = new TextDecoder(); let pending = ''; let size = 0; let done = false;
    const parse = (line: string): string => {
      let data: { error?: unknown; done?: boolean; done_reason?: string; message?: { content?: unknown; thinking?: unknown } };
      try { data = JSON.parse(line); } catch { throw new TutorError('INVALID_MODEL_RESPONSE', 502); }
      if (data.error || data.done_reason === 'length') throw new TutorError('INVALID_MODEL_RESPONSE', 502);
      if (data.message?.thinking) throw new TutorError('UNEXPECTED_THINKING', 502);
      if (data.done) done = true;
      return typeof data.message?.content === 'string' ? data.message.content : '';
    };
    try {
      while (true) {
        const chunk = await reader.read();
        pending += decoder.decode(chunk.value, { stream: !chunk.done });
        size += chunk.value?.byteLength ?? 0;
        if (size > 150_000 || pending.length > 20_000) throw new TutorError('INVALID_MODEL_RESPONSE', 502);
        let newline: number;
        while ((newline = pending.indexOf('\n')) >= 0) {
          const line = pending.slice(0, newline).trim(); pending = pending.slice(newline + 1);
          if (line) { const text = parse(line); if (text) yield text; }
        }
        if (chunk.done) break;
      }
      if (pending.trim()) { const text = parse(pending); if (text) yield text; }
      if (!done) throw new TutorError('INCOMPLETE_MODEL_RESPONSE', 502);
    } finally { await reader.cancel().catch(() => undefined); reader.releaseLock(); }
  }
}
