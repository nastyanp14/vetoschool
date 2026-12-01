import type { Lang } from './i18n';

// Use the teacher's established spellings from the site's RU/UA/EN copy.
// Keep unregistered names as entered rather than guessing a person's name.
const localizedNames: Record<Lang, string>[] = [
  { ru: 'Анастасия Ветощук', ua: 'Анастасія Ветощук', en: 'Anastasiia Vetoshchuk' },
];
const normalizeName = (name: string) => name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
const namesByAlias = new Map(localizedNames.flatMap(names => Object.values(names).map(name => [normalizeName(name), names] as const)));

export function localizeTeacherName(name: string | null | undefined, lang: Lang): string {
  const storedName = name?.trim() || '';
  return namesByAlias.get(normalizeName(storedName))?.[lang] || storedName;
}
