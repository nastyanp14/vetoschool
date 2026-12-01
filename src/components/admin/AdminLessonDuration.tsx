import { useState } from 'react';
import { Check, ChevronDown, Minus, Plus } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { Lang } from '@/lib/i18n';

const copy = {
  ru: { minutes: 'мин', done: 'Готово', less: 'Уменьшить длительность', more: 'Увеличить длительность' },
  ua: { minutes: 'хв', done: 'Готово', less: 'Зменшити тривалість', more: 'Збільшити тривалість' },
  en: { minutes: 'min', done: 'Done', less: 'Decrease duration', more: 'Increase duration' },
};

export default function AdminLessonDuration({ id, label, value, lang, onChange }: {
  id: string; label: string; value: string; lang: Lang; onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const c = copy[lang];
  const valid = /^\d+$/.test(draft) && Number(draft) >= 1 && Number.isSafeInteger(Number(draft));
  const adjust = (amount: number) => setDraft(String(Math.max(1, (Number(draft) || 0) + amount)));
  const finish = () => {
    if (!valid) return;
    onChange(String(Number(draft)));
    setOpen(false);
  };

  return <Popover open={open} onOpenChange={next => { if (next) setDraft(value); setOpen(next); }}>
    <PopoverTrigger asChild>
      <button id={id} type="button" className="admin-schedule-input admin-schedule-picker-trigger" aria-label={`${label}: ${value} ${c.minutes}`}>
        <span>{value} {c.minutes}</span><ChevronDown size={16} aria-hidden="true" />
      </button>
    </PopoverTrigger>
    <PopoverContent align="end" sideOffset={8} collisionPadding={16} aria-label={label}
      className="admin-schedule admin-schedule-picker-popup admin-schedule-duration-popup">
      <p className="admin-schedule-picker-title">{label}</p>
      <div className="admin-schedule-duration-stepper">
        <button type="button" aria-label={c.less} disabled={Number(draft) <= 1} onClick={() => adjust(-5)}><Minus size={18} /></button>
        <div><input type="number" min={1} step={1} value={draft} aria-label={label} inputMode="numeric"
          onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); finish(); } }} />
          <span>{c.minutes}</span></div>
        <button type="button" aria-label={c.more} onClick={() => adjust(5)}><Plus size={18} /></button>
      </div>
      <div className="admin-schedule-duration-presets">
        {[25, 30, 45, 50, 60, 90].map(minutes => <button key={minutes} type="button" aria-pressed={Number(draft) === minutes}
          onClick={() => setDraft(String(minutes))}>{minutes} {c.minutes}</button>)}
      </div>
      <button type="button" className="admin-schedule-button admin-schedule-primary" disabled={!valid} onClick={finish}><Check size={17} aria-hidden="true" />{c.done}</button>
    </PopoverContent>
  </Popover>;
}
