import { describe, expect, it } from 'vitest';
import { localizeTeacherName } from './teacherNames';

describe('teacher name localization', () => {
  it.each(['Анастасия Ветощук', 'Анастасія Ветощук', 'Anastasiia Vetoshchuk', '  АНАСТАСИЯ   ВЕТОЩУК  '])('recognizes the stored spelling %s', name => {
    expect(localizeTeacherName(name, 'ru')).toBe('Анастасия Ветощук');
    expect(localizeTeacherName(name, 'ua')).toBe('Анастасія Ветощук');
    expect(localizeTeacherName(name, 'en')).toBe('Anastasiia Vetoshchuk');
  });
  it('preserves unknown names and missing teacher data', () => {
    expect(localizeTeacherName('  Anna Smith  ', 'ru')).toBe('Anna Smith');
    expect(localizeTeacherName(null, 'en')).toBe('');
    expect(localizeTeacherName(undefined, 'ua')).toBe('');
  });
});
