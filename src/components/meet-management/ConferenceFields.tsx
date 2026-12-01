import { useState } from 'react';
import { CalendarDays, Clock3, ChevronDown } from 'lucide-react';
import { format } from 'date-fns';
import { enGB, ru, uk } from 'date-fns/locale';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Lang } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export function ConferenceSelect({ label, value, placeholder, options, onChange, optionsClassName }: {
  label: string; value: string; placeholder?: string;
  options: { value: string; label: string }[]; onChange: (value: string) => void;
  optionsClassName?: string;
}) {
  return <Select value={value} onValueChange={onChange}>
    <SelectTrigger aria-label={label} className="conf-picker-trigger"><SelectValue placeholder={placeholder} /></SelectTrigger>
    <SelectContent className={cn('conf-ui conf-select-menu', optionsClassName)}
      position="popper" sideOffset={6} collisionPadding={16}>
      {options.map(option => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
    </SelectContent>
  </Select>;
}

export function ConferenceDate({ label, value, lang, onChange, teacher = false }: {
  label: string; value: string; lang: Lang; onChange: (value: string) => void; teacher?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = value ? new Date(`${value}T12:00:00`) : undefined;
  const locale = { en: enGB, ru, ua: uk }[lang];
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild><button type="button" aria-label={label} className="conf-picker-trigger">
      <CalendarDays size={18} /><span>{selected ? format(selected, 'd MMM yyyy', { locale }) : label}</span><ChevronDown size={16} />
    </button></PopoverTrigger>
    <PopoverContent align="start" sideOffset={8} collisionPadding={16} className={`conf-ui conf-picker-popover${teacher ? ' conf-teacher-date-picker' : ''}`}>
      <Calendar mode="single" locale={locale} weekStartsOn={1} selected={selected} defaultMonth={selected} initialFocus
        className={teacher ? 'conf-teacher-date-picker__calendar' : undefined}
        classNames={teacher ? {
          months: 'conf-teacher-date-picker__months', month: 'conf-teacher-date-picker__month',
          caption: 'conf-teacher-date-picker__caption', caption_label: 'conf-teacher-date-picker__month-label',
          nav: 'conf-teacher-date-picker__nav', nav_button: 'conf-teacher-date-picker__nav-button',
          nav_button_previous: 'conf-teacher-date-picker__previous', nav_button_next: 'conf-teacher-date-picker__next',
          table: 'conf-teacher-date-picker__table', head_row: 'conf-teacher-date-picker__week', head_cell: 'conf-teacher-date-picker__weekday',
          row: 'conf-teacher-date-picker__week', cell: 'conf-teacher-date-picker__cell', day: 'conf-teacher-date-picker__day',
          day_selected: 'conf-teacher-date-picker__selected', day_today: 'conf-teacher-date-picker__today', day_outside: 'conf-teacher-date-picker__outside',
        } : { day_selected: 'conf-calendar-selected', day_today: 'conf-calendar-today' }}
        onSelect={date => { if (date) { onChange(format(date, 'yyyy-MM-dd')); setOpen(false); } }} />
    </PopoverContent>
  </Popover>;
}

const timeLabels = {
  en: { hours: 'Hours', minutes: 'Minutes', done: 'Done', choose: 'Choose time', clear: 'Clear' },
  ru: { hours: 'Часы', minutes: 'Минуты', done: 'Готово', choose: 'Выбрать время', clear: 'Очистить' },
  ua: { hours: 'Години', minutes: 'Хвилини', done: 'Готово', choose: 'Обрати час', clear: 'Очистити' },
};

const timeOptions = (count: number) => Array.from({ length: count }, (_, i) => {
  const text = String(i).padStart(2, '0');
  return { value: text, label: text };
});
const hourOptions = timeOptions(24);
const minuteOptions = timeOptions(60);

export function ConferenceTime({
  id, label, value, lang, onChange, disabled, clearable, triggerClassName = 'conf-picker-trigger',
  popoverClassName, optionsClassName,
}: {
  id?: string;
  label: string;
  value: string;
  lang: Lang;
  onChange: (value: string) => void;
  disabled?: boolean;
  clearable?: boolean;
  triggerClassName?: string;
  popoverClassName?: string;
  optionsClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const labels = timeLabels[lang];
  const storedTime = value.match(/^([01]?\d|2[0-3]):([0-5]\d)(?:$|:)/);
  const normalizedTime = storedTime ? storedTime[1].padStart(2, '0') + ':' + storedTime[2] : '';
  const displayValue = clearable ? normalizedTime || labels.choose : value;
  const [hour, minute] = (clearable ? draft : value).split(':');
  const changeTime = clearable ? setDraft : onChange;
  const changeOpen = (next: boolean) => {
    if (next && clearable) setDraft(normalizedTime || '12:00');
    setOpen(next);
  };
  const finish = (time: string) => {
    if (clearable) onChange(time);
    setOpen(false);
  };
  return <Popover open={open} onOpenChange={changeOpen}>
    <PopoverTrigger asChild><button id={id} type="button" disabled={disabled} data-placeholder={(clearable && !normalizedTime) || undefined}
      aria-label={clearable ? label + ': ' + displayValue : label} className={triggerClassName}>
      <Clock3 size={clearable ? 16 : 18} aria-hidden="true" /><span>{displayValue}</span><ChevronDown size={16} aria-hidden="true" />
    </button></PopoverTrigger>
    <PopoverContent align="end" sideOffset={8} collisionPadding={16} aria-label={label}
      className={cn('conf-ui conf-picker-popover conf-time-picker', clearable && 'conf-time-picker--clearable', popoverClassName)}>
      <p className="conf-time-heading"><Clock3 size={18} aria-hidden="true" />{label}</p>
      <div className="conf-time-columns">
        <div><span>{labels.hours}</span><ConferenceSelect label={labels.hours} value={hour} options={hourOptions}
          optionsClassName={optionsClassName} onChange={next => changeTime(`${next}:${minute}`)} /></div>
        <b aria-hidden="true">:</b>
        <div><span>{labels.minutes}</span><ConferenceSelect label={labels.minutes} value={minute} options={minuteOptions}
          optionsClassName={optionsClassName} onChange={next => changeTime(`${hour}:${next}`)} /></div>
      </div>
      {clearable ? (
        <div className="conf-time-actions">
          <button type="button" className="conf-button conf-secondary" disabled={!value} onClick={() => finish('')}>{labels.clear}</button>
          <button type="button" className="conf-button conf-primary" onClick={() => finish(draft)}>{labels.done}</button>
        </div>
      ) : (
        <button type="button" className="conf-button conf-primary" onClick={() => setOpen(false)}>{labels.done}</button>
      )}
    </PopoverContent>
  </Popover>;
}
