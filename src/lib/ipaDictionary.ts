const dictionaryUrl = '/dictionaries/en_US.txt';

type IpaDictionary = Map<string, string[]>;

let dictionaryPromise: Promise<IpaDictionary> | null = null;

export function normalizeIpaWord(word: string): string {
  return word.trim().toLocaleLowerCase('en-US').replace(/\s+/g, ' ');
}

export function parseIpaDictionary(source: string): IpaDictionary {
  const dictionary: IpaDictionary = new Map();

  for (const line of source.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const separator = line.indexOf('\t');
    if (separator <= 0) continue;

    const word = normalizeIpaWord(line.slice(0, separator));
    const pronunciations = line.slice(separator + 1)
      .split(/,\s*/)
      .map(value => value.trim())
      .filter(value => value.startsWith('/') && value.endsWith('/'));
    if (!word || pronunciations.length === 0) continue;

    const existing = dictionary.get(word) || [];
    dictionary.set(word, [...new Set([...existing, ...pronunciations])]);
  }

  return dictionary;
}

export function loadAmericanIpaDictionary(): Promise<IpaDictionary> {
  if (!dictionaryPromise) {
    dictionaryPromise = fetch(dictionaryUrl, { credentials: 'same-origin' })
      .then(response => {
        if (!response.ok) throw new Error(`IPA dictionary request failed: ${response.status}`);
        return response.text();
      })
      .then(parseIpaDictionary)
      .catch(error => {
        dictionaryPromise = null;
        throw error;
      });
  }

  return dictionaryPromise;
}

export async function lookupAmericanPronunciations(word: string): Promise<string[]> {
  const key = normalizeIpaWord(word);
  if (!key) return [];
  const dictionary = await loadAmericanIpaDictionary();
  return dictionary.get(key) || [];
}
