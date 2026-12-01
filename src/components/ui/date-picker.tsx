import { useState } from 'react';
import { CalendarDays, ChevronDown } from 'lucide-react';
import { format, isValid, parseISO } from 'date-fns';
import { enGB, ru, uk } from 'date-fns/locale';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { Lang } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import './date-picker.css';

const labels = {
  ru: { choose: 'Выбрать дату', clearDate: 'Без даты', today: 'Сегодня', tomorrow: 'Завтра', clear: 'Без срока', previous: 'Предыдущий месяц', next: 'Следующий месяц' },
  ua: { choose: 'Обрати дату', clearDate: 'Без дати', today: 'Сьогодні', tomorrow: 'Завтра', clear: 'Без терміну', previous: 'Попередній місяць', next: 'Наступний місяць' },
  en: { choose: 'Choose a date', clearDate: 'No date', today: 'Today', tomorrow: 'Tomorrow', clear: 'No due date', previous: 'Previous month', next: 'Next month' },
};

export function DatePicker({ id, label, value, lang, onChange, className, popoverClassName, disabled, dueDate, compact, clearable = true, openBelow = false }: {
  id: string;
  label: string;
  value: string;
  lang: Lang;
  onChange: (value: string) => void;
  className: string;
  popoverClassName?: string;
  disabled?: boolean;
  dueDate?: boolean;
  compact?: boolean;
  clearable?: boolean;
  openBelow?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const locale = { ru, ua: uk, en: enGB }[lang];
  const copy = labels[lang];
  const parsedDate = parseISO(value);
  const selected = isValid(parsedDate) ? parsedDate : undefined;
  const displayValue = selected ? format(selected, compact ? 'P' : 'd MMMM yyyy', { locale }) : copy.choose;
  const select = (date?: Date) => {
    onChange(date ? format(date, 'yyyy-MM-dd') : '');
    setOpen(false);
  };
  const chooseRelative = (offset: number) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    select(date);
  };

  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <button id={id} type="button" className={className} disabled={disabled}
        data-placeholder={!selected || undefined} aria-label={label + ': ' + displayValue}>
        {compact && <CalendarDays size={16} aria-hidden="true" />}
        <span>{displayValue}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
    </PopoverTrigger>
    <PopoverContent align="start" side="bottom" avoidCollisions={!openBelow} sideOffset={8} collisionPadding={16}
      className={cn('date-picker', popoverClassName)} aria-label={label}>
      <p className="date-picker__title">{label}</p>
      <Calendar mode="single" required selected={selected} defaultMonth={selected} onSelect={date => { if (date) select(date); }}
        locale={locale} weekStartsOn={1} initialFocus className="date-picker__calendar"
        labels={{ labelPrevious: () => copy.previous, labelNext: () => copy.next }}
        classNames={{
          months: 'date-picker__months', month: 'date-picker__month',
          caption: 'date-picker__caption', caption_label: 'date-picker__month-label',
          nav: 'date-picker__nav', nav_button: 'date-picker__nav-button',
          nav_button_previous: 'date-picker__previous', nav_button_next: 'date-picker__next',
          table: 'date-picker__table', head_row: 'date-picker__week', head_cell: 'date-picker__weekday',
          row: 'date-picker__week', cell: 'date-picker__cell', day: 'date-picker__day',
          day_selected: 'date-picker__selected', day_today: 'date-picker__today', day_outside: 'date-picker__outside',
        }} />
      <div className="date-picker__shortcuts">
        <button type="button" onClick={() => chooseRelative(0)}>{copy.today}</button>
        <button type="button" onClick={() => chooseRelative(1)}>{copy.tomorrow}</button>
        {clearable && <button type="button" onClick={() => select()}>{dueDate ? copy.clear : copy.clearDate}</button>}
      </div>
    </PopoverContent>
  </Popover>;
}
