import { supabase } from '@/integrations/supabase/client';
import { persistFunctionalLocalStorage, readFunctionalLocalStorage } from './cookieConsent';

export type TranslationLanguage = 'ru' | 'uk' | 'cs';

export interface WordTranslation {
  text: string;
  source: string;
}

interface MyMemoryResponse {
  responseStatus?: number;
  responseDetails?: string;
  quotaFinished?: boolean;
  responseData?: { translatedText?: string };
  matches?: Array<{ translation?: string; quality?: number; source?: string }>;
}

const CACHE_KEY = 'vetoschool:workbook-translations:v1';
const CACHE_TTL = 1000 * 60 * 60 * 24 * 180;
const MAX_PARALLEL_REQUESTS = 2;
let activeRequests = 0;
const waitingRequests: Array<() => void> = [];
const inFlight = new Map<string, Promise<WordTranslation[]>>();

export function normalizeTranslationWord(word: string): string {
  return word.trim().toLocaleLowerCase('en-US').replace(/\s+/g, ' ');
}

function cacheKey(word: string, language: TranslationLanguage) {
  return `${language}:${normalizeTranslationWord(word)}`;
}

function readCache(key: string): WordTranslation[] | null {
  try {
    const cache = JSON.parse(readFunctionalLocalStorage(CACHE_KEY, '{}')) as Record<string, { savedAt: number; values: WordTranslation[] }>;
    const entry = cache[key];
    if (!entry || Date.now() - entry.savedAt > CACHE_TTL || !Array.isArray(entry.values)) return null;
    return entry.values;
  } catch {
    return null;
  }
}

function writeCache(key: string, values: WordTranslation[]) {
  try {
    const cache = JSON.parse(readFunctionalLocalStorage(CACHE_KEY, '{}')) as Record<string, { savedAt: number; values: WordTranslation[] }>;
    cache[key] = { savedAt: Date.now(), values };
    persistFunctionalLocalStorage(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Translation lookup should still work when browser storage is unavailable.
  }
}

async function withRequestLimit<T>(request: () => Promise<T>): Promise<T> {
  if (activeRequests >= MAX_PARALLEL_REQUESTS) await new Promise<void>(resolve => waitingRequests.push(resolve));
  activeRequests += 1;
  try {
    return await request();
  } finally {
    activeRequests -= 1;
    waitingRequests.shift()?.();
  }
}

async function fetchMyMemory(word: string, language: TranslationLanguage): Promise<WordTranslation[]> {
  const { data, error } = await supabase.functions.invoke<MyMemoryResponse>('workbook-translate', {
    body: { word, language },
  });
  if (error || !data) throw new Error(error?.message || 'Translation source is unavailable');
  if (data.quotaFinished || (data.responseStatus && data.responseStatus !== 200)) {
    throw new Error(data.responseDetails || 'Translation source is unavailable');
  }

  const values: WordTranslation[] = [];
  const add = (text?: string, source?: string) => {
    const clean = text?.trim();
    if (!clean || clean.toLocaleLowerCase() === word.toLocaleLowerCase()) return;
    if (!values.some(value => value.text.toLocaleLowerCase() === clean.toLocaleLowerCase())) {
      values.push({ text: clean, source: source || 'MyMemory' });
    }
  };

  // Keep dictionary matches first: they can expose genuine alternatives. The
  // machine translation fallback is included only when the memory has no match.
  (data.matches || [])
    .filter(match => (match.quality ?? 0) > 0)
    .sort((a, b) => (b.quality ?? 0) - (a.quality ?? 0))
    .forEach(match => add(match.translation, match.source));
  if (values.length === 0) add(data.responseData?.translatedText, 'MyMemory machine translation');
  return values;
}

export async function lookupWordTranslation(
  word: string,
  language: TranslationLanguage,
  options: { force?: boolean } = {},
): Promise<WordTranslation[]> {
  const normalized = normalizeTranslationWord(word);
  if (!normalized) return [];
  const key = cacheKey(normalized, language);
  if (!options.force) {
    const cached = readCache(key);
    if (cached) return cached;
  }
  const existing = inFlight.get(key);
  if (existing) return existing;
  const request = withRequestLimit(() => fetchMyMemory(normalized, language))
    .then(values => {
      if (values.length) writeCache(key, values);
      return values;
    })
    .finally(() => inFlight.delete(key));
  inFlight.set(key, request);
  return request;
}
