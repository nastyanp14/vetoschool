import type { Plugin } from 'vite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createTutorServer, SolutionVault } from './server';
import { supabaseAccess } from './context';

export function aiTutorDevPlugin(env: Record<string, string>): Plugin {
  return {
    name: 'vetoschool-local-ai-tutor',
    apply: 'serve',
    configureServer(server) {
      // *.local is already gitignored. Preserve the key across restarts for saved exercises.
      const directory = path.resolve('work/ai-tutor'); mkdirSync(directory, { recursive: true });
      const keyPath = path.join(directory, 'verification-key.local');
      let key: Buffer;
      try { key = readFileSync(keyPath); } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        key = randomBytes(32); writeFileSync(keyPath, key, { mode: 0o600, flag: 'wx' });
      }
      const handle = createTutorServer({ authenticate: supabaseAccess(env), vault: new SolutionVault(key) });
      server.middlewares.use(async (req, res, next) => {
        const pathname = req.url?.split('?')[0];
        if (!pathname?.startsWith('/api/ai-tutor/')) return next();
        const controller = new AbortController();
        res.on('close', () => { if (!res.writableEnded) controller.abort(); });
        req.on('aborted', () => controller.abort());
        try {
          const host = req.headers.host ?? '';
          const local = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
          const url = new URL(req.url!, `http://${host}`);
          if (!local.has(req.socket.remoteAddress ?? '') || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
            res.writeHead(403); res.end(); return;
          }
          if (req.headers.origin && req.headers.origin !== url.origin) { res.writeHead(403); res.end(); return; }
          if (req.method !== 'POST') { res.writeHead(405, { Allow: 'POST' }); res.end(); return; }
          const declared = Number(req.headers['content-length']);
          if (declared > 24_000) { res.writeHead(413); res.end(); return; }
          req.setTimeout(10_000, () => { controller.abort(); req.destroy(); });
          const chunks: Buffer[] = []; let bytes = 0;
          for await (const chunk of req) {
            const value = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            bytes += value.length;
            if (bytes > 24_000) { res.writeHead(413); res.end(); return; }
            chunks.push(value);
          }
          req.setTimeout(0);
          const headers = new Headers();
          for (const [name, value] of Object.entries(req.headers)) if (typeof value === 'string') headers.set(name, value);
          const response = await handle(new Request(url, { method: 'POST', headers, body: Buffer.concat(chunks), signal: controller.signal }));
          res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
          res.flushHeaders();
          const reader = response.body?.getReader();
          if (reader) {
            try {
              while (!controller.signal.aborted) {
                const { done, value } = await reader.read(); if (done) break;
                if (!res.write(value)) await Promise.race([once(res, 'drain'), once(res, 'close')]);
              }
            } finally { await reader.cancel().catch(() => undefined); reader.releaseLock(); }
          }
          res.end();
        } catch {
          if (!res.headersSent) res.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
          if (!res.destroyed) res.end(JSON.stringify({ error: 'SERVER_UNAVAILABLE' }));
        }
      });
    },
  };
}
