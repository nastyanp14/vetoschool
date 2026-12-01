# Local Ollama AI Tutor

This integration runs on the Mac hosting Ollama. It changes no production infrastructure, Supabase schema, RLS policies, or Ollama networking. Do not deploy the frontend alone: the new provider needs its server endpoint on the same origin.

## Run locally

1. Start the existing Ollama application with `qwen3.5:4b` installed. Keep its listener at `127.0.0.1:11434`.
2. In the Vetoschool repository, use the existing Supabase project URL and publishable key in the existing environment. No new API key, service-role key or paid AI API is used.
3. Run `npm run dev -- --host 127.0.0.1`. Use the URL Vite prints. An existing server on port 5173 is also supported; `/api/ai-tutor/*` uses that same origin.
4. Open the student dashboard, sign in with a student account and open AI Tutor. An administrator preview does not impersonate a student for this endpoint.

The Vite plugin is active in the development server only. It rejects remote TCP peers, non-loopback Host headers and mismatched Origin headers. No CORS access to Ollama is required. No tunnel, public listener or production Worker/Edge Function is installed. A cloud Supabase Edge Function cannot reach the Mac's 127.0.0.1.

## Implementation

- Browser: `OllamaAIProvider` calls `/api/ai-tutor/chat` and `/api/ai-tutor/check` with the current Supabase access token. `AITutorService` remains injectable, and `MockAIProvider` remains available for explicit tests or future configuration.
- Server: `OllamaProvider` implements `ServerAIProvider`; a different backend can be injected without changing the UI or history format.
- Fixed backend request: `http://127.0.0.1:11434/api/chat`, `model: qwen3.5:4b`, `think: false`, `stream: true`, `num_ctx: 4096`, `keep_alive: 5m`. Output limits: 220 tokens for text, 400 for one exercise; temperatures 0.35 and 0.1 respectively.
- Text travels as NDJSON deltas after sentence-level filtering; raw thinking and raw model JSON never render. Exercises are buffered until the complete JSON has passed schema, bounds, answer/option consistency and content checks.
- A one-slot FIFO allows six waiting generations. One generation per verified student is allowed at a time. Both endpoints share a limit of 12 requests per student per minute. These limits are per local server process; use a single Vite instance for ordinary use.
- Total server timeout is 90 seconds including authentication, retrieval and queue wait; the browser timeout is 100 seconds. Cancel aborts the upstream fetch and removes queued requests. Timeout, offline, truncation, invalid JSON and unexpected thinking produce explicit safe error events.
- The browser sends at most eight history messages, each capped at 800 characters. The server keeps a tail of at most 1800 characters and up to 1400 characters of reference material. Exercise solutions and assets are excluded from model history.

## Exercises and history

Multiple Choice, Fill in the Blanks and True/False use the existing cards. A kind-specific JSON Schema constrains model output; independent Zod validation runs on the server. Fill in the Blanks requires one `___` and an empty options array. Multiple Choice requires distinct options and a valid matching answer. True/False uses exactly True/False.

The browser receives an empty answer/explanation plus an AES-256-GCM encrypted verification token. Solutions, hints and explanations are decrypted only on the server, bound to the verified student and expire after 30 days. Wrong answers get a retry message and a vetted hint when available; an answer-containing hint is omitted. The explanation is released after a correct answer. Explicit solution requests about unfinished exercises in the supplied conversation receive a fixed hint without model generation.

The local encryption key is generated at `work/ai-tutor/verification-key.local`, mode 0600, covered by the existing `*.local` gitignore. Keep it across restarts; losing it invalidates saved generated exercises. It is not an API key and never reaches the browser or Supabase. Token replay cannot grant grades or rewards: this tutor does not write learning scores or stars.

Existing conversation UI, localStorage namespaces, the Supabase `ai_tutor_conversations` integration, rename/delete, voice input and old Mock cards remain. New tokens persist inside the existing message JSON. Server saves wait until generation stops; failed upserts now surface through the existing save-error display. The optional migration `20261201040000_ai_tutor_conversations.sql` was not applied by this task. If the table is absent, local history still works; cross-device history needs a separately agreed migration and a real two-device check.

## Learning context and sources

The fixed server prompt instructs Vito to use American English, explain in the selected interface language (English, Russian or Ukrainian), teach children 5–12, use simple examples and keep answers short. Age band and CEFR level can be supplied as bounded learning context. The server also recognizes explicit student statements such as “Мне 9 лет. Мой уровень A1.” It does not infer age/level from names, school records or achievements. With no known context it starts simply and may ask for an age band or level.

Source retrieval carries the student's verified JWT and publishable key; it never uses service-role privileges. It follows the current workbook availability rules: global workbooks, direct assignments and group assignments. It ranks a bounded set of theory lessons, extracts text/rules/vocabulary/examples/grammar from `theory_content` and prioritizes relevant excerpts. Names, emails, grades, homework submissions, task answer payloads, audio, images and signed asset URLs are not retrieved. This is bounded lexical retrieval, not a complete search over all files, PDFs or lesson recordings. If no source matches, the tutor can teach general English without claiming a Vetoschool source.

## Safety and limits

There is a fixed server-owned system prompt, strict request fields/roles, multilingual inappropriate-content and instruction-override patterns, output filtering including common requests for identifying details, and basic email/phone/link/self-identification redaction. No arbitrary model URL, model name, system role, tool execution or HTML rendering is accepted from a browser. No prompts, JWTs or child profiles are logged by the integration.

These pattern filters are a baseline, not a semantic child-safety guarantee. Small models can still produce inaccurate grammar, unnatural examples, overly simple explanations, indirect solution hints, or evade a keyword filter. Structured validation proves payload shape and answer consistency, not pedagogical correctness. Further content review and adversarial testing are needed before broader child access. Free-form messages can still contain identifying information beyond the basic redaction patterns; do not enter real child personal details during local testing.

## Tests

- `npx vitest run src/components/ai-tutor src/server/ai-tutor/server.test.ts src/server/ai-tutor/context.test.ts`
- `AI_TUTOR_LIVE=1 npx vitest run src/server/ai-tutor/live.test.ts`
- `npx eslint src/server/ai-tutor src/components/ai-tutor`
- `npm run build`

Live tests are opt-in. They use real local Ollama with synthetic student identities and a synthetic reference excerpt injected into an in-process handler. This test authentication is never mounted in Vite. Production JWT verification and material ownership are separately covered by boundary tests, negative HTTP checks and a signed-in browser smoke check. The offline test directs the injected fetch transport to unused loopback port 11435 to produce an actual connection refusal without stopping the user's Ollama.

## Before any production rollout

Agree on a private hosting topology first. Then implement production authentication/rate-limit persistence, shared queue capacity, secure persistent encryption-key management, monitoring without child data, broader safety evaluation, authoritative age/level mapping if available, expanded source retrieval, and an approved Supabase history migration if necessary. Do not expose the Mac's Ollama port to make a deployed frontend work.
