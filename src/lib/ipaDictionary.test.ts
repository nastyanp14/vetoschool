import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { lookupAmericanPronunciations, normalizeIpaWord, parseIpaDictionary } from './ipaDictionary';

const sample = [
  'apple\t/ˈæpəɫ/',
  'banana\t/bəˈnænə/',
  'family\t/ˈfæməɫi/, /ˈfæmɫi/',
].join('\n');

afterEach(() => vi.unstubAllGlobals());

describe('American IPA dictionary', () => {
  it('normalizes case and whitespace while preserving pronunciation variants', () => {
    const dictionary = parseIpaDictionary(`\uFEFF${sample}`);

    expect(normalizeIpaWord('  FaMiLy  ')).toBe('family');
    expect(dictionary.get('apple')).toEqual(['/ˈæpəɫ/']);
    expect(dictionary.get('family')).toEqual(['/ˈfæməɫi/', '/ˈfæmɫi/']);
    expect(dictionary.has('unknownword')).toBe(false);
  });

  it('contains the expected American pronunciations in the bundled source file', () => {
    const source = readFileSync(resolve(process.cwd(), 'public/dictionaries/en_US.txt'), 'utf8');
    const dictionary = parseIpaDictionary(source);

    expect(dictionary.get('apple')).toEqual(['/ˈæpəɫ/']);
    expect(dictionary.get('banana')).toEqual(['/bəˈnænə/']);
    expect(dictionary.get('family')).toEqual(['/ˈfæməɫi/', '/ˈfæmɫi/']);
    expect(dictionary.has('unknownword')).toBe(false);
  });

  it('loads the local dictionary once and returns no invented entry for unknown words', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, text: async () => sample });
    vi.stubGlobal('fetch', fetchMock);

    await expect(lookupAmericanPronunciations('APPLE')).resolves.toEqual(['/ˈæpəɫ/']);
    await expect(lookupAmericanPronunciations('banana')).resolves.toEqual(['/bəˈnænə/']);
    await expect(lookupAmericanPronunciations('not-in-this-dictionary')).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/dictionaries/en_US.txt', { credentials: 'same-origin' });
  });
});
