import { supabase } from '@/integrations/supabase/client';

export class AssetSessionChangedError extends Error {}

type Entry = { url: string; expiresAt: number };
const storageKey = 'vetoschool:private-asset-urls:v1';
const urls = new Map<string, Entry>();
const pending = new Map<string, Promise<string | null>>();
const invalidators = new Set<() => void>();
let owner: string | null | undefined;
let persistent = false;
let generation = 0;
let listening = false;
let authRevision = 0;

function identity(session: { access_token?: string; user?: { id?: string } } | null) {
  if (!session?.access_token) return { owner: null, persistent: false };
  try {
    const payload = JSON.parse(atob(session.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (session.user?.id && payload.session_id) return { owner: `${session.user.id}:${payload.session_id}`, persistent: true };
  } catch { /* Non-JWT test adapters and legacy sessions use memory only. */ }
  return { owner: session.access_token, persistent: false };
}

function persist() {
  if (typeof window === 'undefined') return;
  try {
    if (!owner || !persistent) { sessionStorage.removeItem(storageKey); return; }
    sessionStorage.setItem(storageKey, JSON.stringify({ owner, entries: [...urls] }));
  } catch { /* Memory cache remains available when tab storage is blocked/full. */ }
}

function changeOwner(next: ReturnType<typeof identity>) {
  if (owner === next.owner && persistent === next.persistent) return;
  owner = next.owner;
  persistent = next.persistent;
  generation++;
  urls.clear();
  pending.clear();
  invalidators.forEach(clear => clear());
  try {
    const saved = typeof window !== 'undefined' && persistent ? JSON.parse(sessionStorage.getItem(storageKey) || 'null') : null;
    if (saved?.owner === owner && Array.isArray(saved.entries)) {
      for (const [key, entry] of saved.entries.slice(-200)) {
        if (typeof key === 'string' && typeof entry?.url === 'string' && Number.isFinite(entry.expiresAt) && entry.expiresAt > Date.now()) urls.set(key, entry);
      }
    }
  } catch { /* Invalid/old tab cache is discarded. */ }
  persist();
}

async function syncOwner() {
  // Test/SSR adapters may not provide Auth. Production always uses the real client.
  if (!supabase.auth?.getSession) {
    changeOwner({ owner: 'adapter', persistent: false });
    return;
  }
  if (!listening && supabase.auth.onAuthStateChange) {
    const listener = supabase.auth.onAuthStateChange((_event, session) => { authRevision++; changeOwner(identity(session)); });
    listening = Boolean(listener?.data?.subscription);
  }
  const revision = authRevision;
  const { data } = await supabase.auth.getSession();
  if (revision === authRevision) changeOwner(identity(data.session));
}

export function signedAssetExpiry(url: string, fallback: number): number {
  try {
    const token = new URL(url, 'https://local.invalid').searchParams.get('token');
    if (!token) return fallback;
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return Number.isFinite(payload.exp) ? Math.min(fallback, payload.exp * 1000 - 30000) : fallback;
  } catch { return fallback; }
}

export async function cachedPrivateAssetUrl(bucket: string, path: string, ttl: number, sign: () => Promise<string | null>): Promise<string | null> {
  await syncOwner();
  if (!owner) return sign();
  const key = JSON.stringify([bucket, path, ttl]);
  const cached = urls.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.url;
  urls.delete(key);
  const existing = pending.get(key);
  if (existing) return existing;
  const token = generation;
  const startedAt = Date.now();
  const request = Promise.resolve().then(sign).then(url => {
    if (token !== generation) return null;
    if (url) {
      // Never extend a capability's original lifetime or the requested signing TTL.
      const expiresAt = signedAssetExpiry(url, startedAt + Math.max(0, ttl - 60) * 1000);
      if (expiresAt > Date.now()) {
        urls.set(key, { url, expiresAt });
        while (urls.size > 200) urls.delete(urls.keys().next().value!);
        persist();
      }
    }
    return url;
  }).finally(() => { if (pending.get(key) === request) pending.delete(key); });
  pending.set(key, request);
  return request;
}

export function clearPrivateAssetCache() {
  generation++;
  urls.clear();
  pending.clear();
  invalidators.forEach(clear => clear());
  persist();
}

// Blob fallback cache is memory-only, bounded, and invalidated on Auth changes.
const blobs = new Map<string, { blob: Blob; expiresAt: number }>();
const blobLoads = new Map<string, Promise<Blob>>();
let blobBytes = 0;
invalidators.add(() => { blobs.clear(); blobLoads.clear(); blobBytes = 0; });
export async function cachedAssetBlob(url: string, load: () => Promise<Blob>): Promise<Blob> {
  await syncOwner();
  const cached = blobs.get(url);
  if (cached && cached.expiresAt > Date.now()) {
    blobs.delete(url); blobs.set(url, cached);
    return cached.blob;
  }
  if (cached) { blobs.delete(url); blobBytes -= cached.blob.size; }
  const existing = blobLoads.get(url);
  if (existing) return existing;
  const token = generation;
  const request = Promise.resolve().then(load).then(blob => {
    if (token !== generation) throw new AssetSessionChangedError('Asset session changed');
    if (blob.size <= 24 * 1024 * 1024) {
      while (blobBytes + blob.size > 24 * 1024 * 1024 && blobs.size) {
        const [key, value] = blobs.entries().next().value!;
        blobs.delete(key); blobBytes -= value.blob.size;
      }
      blobs.set(url, { blob, expiresAt: signedAssetExpiry(url, Date.now() + 300000) });
      blobBytes += blob.size;
    }
    return blob;
  }).finally(() => { if (blobLoads.get(url) === request) blobLoads.delete(url); });
  blobLoads.set(url, request);
  return request;
}
