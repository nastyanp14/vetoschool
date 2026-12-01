import { Fragment, useId, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { Lang } from '@/lib/i18n';
import { editFillSource, readFillBlanks, writeFillBlanks, type BlankRange } from '@/lib/fillBlanks';

const copy = {
  ru: {
    text: 'Текст задания', hint: 'Введите полный текст. Выделите слово или буквы и нажмите «Сделать пропуск».',
    add: 'Сделать пропуск', preview: 'Предпросмотр', previewHint: 'Можно нажать на слово, чтобы сделать пропуск. На пропуск — чтобы вернуть ответ в текст.',
    empty: 'Здесь появится текст задания с пропусками.', answers: 'Ответы', automatic: 'Добавляются автоматически. При необходимости их можно изменить.',
    answer: 'Ответ', remove: 'Убрать пропуск', hide: 'Сделать пропуск', gap: 'Пропуск', noBlanks: 'Выберите слова в тексте выше — ответы появятся здесь.',
  },
  en: {
    text: 'Task text', hint: 'Enter the complete text. Select a word or letters and click “Make a blank”.',
    add: 'Make a blank', preview: 'Preview', previewHint: 'Click a word to hide it. Click a blank to restore its answer to the text.',
    empty: 'Your task with blanks will appear here.', answers: 'Answers', automatic: 'Added automatically. You can edit them if needed.',
    answer: 'Answer', remove: 'Remove blank', hide: 'Make a blank', gap: 'Blank', noBlanks: 'Choose words in the text above — their answers will appear here.',
  },
  ua: {
    text: 'Текст завдання', hint: 'Введіть повний текст. Виділіть слово або літери й натисніть «Зробити пропуск».',
    add: 'Зробити пропуск', preview: 'Попередній перегляд', previewHint: 'Натисніть на слово, щоб зробити пропуск. На пропуск — щоб повернути відповідь у текст.',
    empty: 'Тут з’явиться текст завдання з пропусками.', answers: 'Відповіді', automatic: 'Додаються автоматично. За потреби їх можна змінити.',
    answer: 'Відповідь', remove: 'Прибрати пропуск', hide: 'Зробити пропуск', gap: 'Пропуск', noBlanks: 'Виберіть слова в тексті вище — відповіді з’являться тут.',
  },
};

type FillPayload = { text?: string; answers?: string[] };

export default function FillBlanksEditor<T extends FillPayload>({ payload, onChange, lang }: {
  payload: T; onChange: (payload: T) => void; lang: Lang;
}) {
  const ui = copy[lang] || copy.ru;
  const id = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const { source, blanks } = readFillBlanks(payload.text, payload.answers);
  const update = (text: string, ranges: BlankRange[]) => {
    onChange({ ...payload, ...writeFillBlanks(text, ranges) });
    setSelection({ start: 0, end: 0 });
  };
  const trimRange = (range: BlankRange) => {
    const selected = source.slice(range.start, range.end);
    return { start: range.start + selected.length - selected.trimStart().length, end: range.end - selected.length + selected.trimEnd().length };
  };
  const canAdd = (range: BlankRange) => range.end > range.start && !blanks.some(blank =>
    blank.start === blank.end ? blank.start > range.start && blank.start < range.end : range.start < blank.end && range.end > blank.start);
  const add = (range: BlankRange) => {
    const trimmed = trimRange(range);
    if (canAdd(trimmed)) update(source, [...blanks, trimmed].sort((a, b) => a.start - b.start));
  };
  const remove = (index: number) => update(source, blanks.filter((_, i) => i !== index));
  const renderText = (text: string, offset: number) => {
    const tokens = Array.from(text.matchAll(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*|[^\p{L}\p{N}]+/gu));
    return tokens.map(token => /[\p{L}\p{N}]/u.test(token[0])
      ? <button key={offset + token.index!} type="button" className="wb-fill-word" aria-label={`${ui.hide}: ${token[0]}`}
          onClick={() => add({ start: offset + token.index!, end: offset + token.index! + token[0].length })}>{token[0]}</button>
      : <Fragment key={offset + token.index!}>{token[0]}</Fragment>);
  };
  return <div className="wb-fill-editor">
    <div className="wb-field">
      <label htmlFor={id}>{ui.text}</label>
      <p id={`${id}-hint`} className="wb-help">{ui.hint}</p>
      <textarea id={id} ref={input} value={source} aria-describedby={`${id}-hint`} rows={3}
        placeholder="I am a student. She is happy."
        onSelect={e => setSelection({ start: e.currentTarget.selectionStart, end: e.currentTarget.selectionEnd })}
        onChange={e => update(e.target.value, editFillSource(source, e.target.value, blanks))} />
      <div className="wb-fill-toolbar">
        <button type="button" className="wb-button" disabled={!canAdd(trimRange(selection))}
          onMouseDown={e => e.preventDefault()} onClick={() => { add(selection); input.current?.focus(); }}><Plus size={15} aria-hidden="true" />{ui.add}</button>
      </div>
    </div>
    <div className="wb-fill-preview">
      <div className="wb-section-heading"><h4>{ui.preview}</h4><span className="wb-count" aria-label={ui.gap}>{blanks.length}</span></div>
      <p className="wb-help">{ui.previewHint}</p>
      <div className="wb-fill-sentence">
        {!source && blanks.length === 0 && <span className="wb-help">{ui.empty}</span>}
        {blanks.map((blank, index) => <Fragment key={index}>
          {renderText(source.slice(index ? blanks[index - 1].end : 0, blank.start), index ? blanks[index - 1].end : 0)}
          <button type="button" className="wb-fill-gap" aria-label={`${ui.remove} ${index + 1}`} onClick={() => remove(index)}>
            <sup>{index + 1}</sup><span aria-hidden="true">···</span>
          </button>
        </Fragment>)}
        {renderText(source.slice(blanks.length ? blanks[blanks.length - 1].end : 0), blanks.length ? blanks[blanks.length - 1].end : 0)}
      </div>
    </div>
    <div className="wb-fill-answers">
      <div><h4>{ui.answers}</h4><p className="wb-help">{blanks.length ? ui.automatic : ui.noBlanks}</p></div>
      {blanks.length > 0 && <div className="wb-fill-answer-grid">{blanks.map((blank, index) => <div className="wb-fill-answer" key={index}>
        <label className="wb-count" htmlFor={`${id}-answer-${index}`}>{index + 1}</label>
        <input id={`${id}-answer-${index}`} aria-label={`${ui.answer} ${index + 1}`} value={source.slice(blank.start, blank.end)}
          onChange={e => {
            const answer = e.target.value;
            const delta = answer.length - (blank.end - blank.start);
            update(source.slice(0, blank.start) + answer + source.slice(blank.end), blanks.map((b, i) =>
              i === index ? { ...b, end: b.start + answer.length } : i > index ? { start: b.start + delta, end: b.end + delta } : b));
          }} />
        <button type="button" className="wb-icon" aria-label={`${ui.remove} ${index + 1}`} onClick={() => remove(index)}><X size={14} aria-hidden="true" /></button>
      </div>)}</div>}
    </div>
  </div>;
}
