export const teachingLanguageOptions = [
  { value: 'English', ru: 'Английский', ua: 'Англійська', en: 'English', flag: '🇬🇧' },
  { value: 'Czech', ru: 'Чешский', ua: 'Чеська', en: 'Czech', flag: '🇨🇿' },
  { value: 'German', ru: 'Немецкий', ua: 'Німецька', en: 'German', flag: '🇩🇪' },
  { value: 'Polish', ru: 'Польский', ua: 'Польська', en: 'Polish', flag: '🇵🇱' },
  { value: 'Ukrainian', ru: 'Украинский', ua: 'Українська', en: 'Ukrainian', flag: '🇺🇦' },
  { value: 'Russian', ru: 'Русский', ua: 'Російська', en: 'Russian', flag: '🇷🇺' },
  { value: 'French', ru: 'Французский', ua: 'Французька', en: 'French', flag: '🇫🇷' },
  { value: 'Spanish', ru: 'Испанский', ua: 'Іспанська', en: 'Spanish', flag: '🇪🇸' },
  { value: 'Italian', ru: 'Итальянский', ua: 'Італійська', en: 'Italian', flag: '🇮🇹' },
  { value: 'Slovak', ru: 'Словацкий', ua: 'Словацька', en: 'Slovak', flag: '🇸🇰' },
  { value: 'Portuguese', ru: 'Португальский', ua: 'Португальська', en: 'Portuguese', flag: '🇵🇹' },
];

export const teacherLevelOptions = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'Kids'];

export const phoneCountries = [
  { value: 'UA', code: '+380', flag: '🇺🇦' },
  { value: 'CZ', code: '+420', flag: '🇨🇿' },
  { value: 'PL', code: '+48', flag: '🇵🇱' },
  { value: 'DE', code: '+49', flag: '🇩🇪' },
  { value: 'SK', code: '+421', flag: '🇸🇰' },
  { value: 'AT', code: '+43', flag: '🇦🇹' },
  { value: 'GB', code: '+44', flag: '🇬🇧' },
  { value: 'US', code: '+1', flag: '🇺🇸' },
  { value: 'CA', code: '+1', flag: '🇨🇦' },
  { value: 'FR', code: '+33', flag: '🇫🇷' },
  { value: 'ES', code: '+34', flag: '🇪🇸' },
  { value: 'IT', code: '+39', flag: '🇮🇹' },
  { value: 'PT', code: '+351', flag: '🇵🇹' },
  { value: 'NL', code: '+31', flag: '🇳🇱' },
  { value: 'BE', code: '+32', flag: '🇧🇪' },
  { value: 'CH', code: '+41', flag: '🇨🇭' },
  { value: 'IE', code: '+353', flag: '🇮🇪' },
  { value: 'LT', code: '+370', flag: '🇱🇹' },
  { value: 'LV', code: '+371', flag: '🇱🇻' },
  { value: 'EE', code: '+372', flag: '🇪🇪' },
  { value: 'RO', code: '+40', flag: '🇷🇴' },
  { value: 'MD', code: '+373', flag: '🇲🇩' },
  { value: 'HU', code: '+36', flag: '🇭🇺' },
  { value: 'BG', code: '+359', flag: '🇧🇬' },
  { value: 'SE', code: '+46', flag: '🇸🇪' },
  { value: 'NO', code: '+47', flag: '🇳🇴' },
  { value: 'DK', code: '+45', flag: '🇩🇰' },
  { value: 'FI', code: '+358', flag: '🇫🇮' },
  { value: 'TR', code: '+90', flag: '🇹🇷' },
  { value: 'IL', code: '+972', flag: '🇮🇱' },
  { value: 'GE', code: '+995', flag: '🇬🇪' },
  { value: 'BY', code: '+375', flag: '🇧🇾' },
];

// Unknown international prefixes stay editable in full, so existing numbers are never lost.
export function splitTeacherPhone(phone: string) {
  const international = phone.trim().replace(/^00/, '+');
  const digits = international.replace(/[^\d+]/g, '');
  const country = international.startsWith('+')
    ? [...phoneCountries].sort((a, b) => b.code.length - a.code.length).find(item => digits.startsWith(item.code))
    : undefined;
  if (country) return { country: country.value, number: digits.slice(country.code.length) };
  return { country: phone.trim() ? 'international' : 'UA', number: phone };
}

export function joinTeacherPhone(country: string, number: string) {
  if (!number.trim()) return '';
  // A complete international number must never receive a second country prefix.
  if (/^(\+|00)/.test(number.trim())) return number.trim().replace(/^00/, '+');
  const prefix = phoneCountries.find(item => item.value === country)?.code || '';
  return `${prefix}${number.trim()}`;
}
