export type BlankRange = { start: number; end: number };

// Keep the existing student payload format; ranges are only used while authoring.
export function readFillBlanks(text = '', answers: string[] = []) {
  const parts = text.split('___');
  const blanks: BlankRange[] = [];
  let source = parts[0];
  parts.slice(1).forEach((part, index) => {
    const answer = answers[index] || '';
    blanks.push({ start: source.length, end: source.length + answer.length });
    source += answer + part;
  });
  return { source, blanks };
}

export function writeFillBlanks(source: string, blanks: BlankRange[]) {
  let cursor = 0;
  let text = '';
  const answers = blanks.map(blank => {
    text += source.slice(cursor, blank.start) + '___';
    cursor = blank.end;
    return source.slice(blank.start, blank.end);
  });
  return { text: text + source.slice(cursor), answers };
}

// Shift gaps after an edit, update answers edited inside a gap, and unmark gaps
// crossed by a replacement so unrelated answers never move to another word.
export function editFillSource(source: string, next: string, blanks: BlankRange[]) {
  if (source === next) return blanks;
  let start = 0;
  while (start < source.length && start < next.length && source[start] === next[start]) start++;
  let oldEnd = source.length;
  let newEnd = next.length;
  while (oldEnd > start && newEnd > start && source[oldEnd - 1] === next[newEnd - 1]) {
    oldEnd--;
    newEnd--;
  }
  const delta = next.length - source.length;
  return blanks.flatMap(blank => {
    if (blank.end <= start && blank.start < start) return [blank];
    if (blank.start >= oldEnd) return [{ start: blank.start + delta, end: blank.end + delta }];
    if (blank.start <= start && blank.end >= oldEnd && blank.end + delta > blank.start) {
      return [{ start: blank.start, end: blank.end + delta }];
    }
    return [];
  });
}
