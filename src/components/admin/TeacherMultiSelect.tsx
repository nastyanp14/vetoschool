import { useId } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from '../ui/dropdown-menu';

type Choice = { value: string; label: string; flag?: string };

export default function TeacherMultiSelect({ label, placeholder, hint, removeLabel, options, value, onChange, className = '' }: {
  label: string; placeholder: string; hint: string; removeLabel: string;
  className?: string;
  options: Choice[]; value: string[]; onChange: (value: string[]) => void;
}) {
  const id = useId();
  const choices: Choice[] = [...options, ...value.filter(item => !options.some(option => option.value === item)).map(item => ({ value: item, label: item }))];
  const toggle = (item: string) => onChange(value.includes(item) ? value.filter(selected => selected !== item) : [...value, item]);

  return (
    <div className={`admin-teachers__form-field admin-teachers__multi-field ${className}`}>
      <span id={id}>{label}</span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="admin-teachers__multi-trigger" aria-labelledby={id} aria-describedby={`${id}-hint`}>
            <span>{placeholder}</span>
            {value.length > 0 && <b>{value.length}</b>}
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="admin-teachers__options admin-teachers__multi-menu" aria-label={label}>
            {choices.map(option => (
              <DropdownMenuCheckboxItem key={option.value} checked={value.includes(option.value)} onCheckedChange={() => toggle(option.value)} onSelect={event => event.preventDefault()}>
                {option.flag && <span aria-hidden="true">{option.flag}</span>}
                <span>{option.label}</span>
              </DropdownMenuCheckboxItem>
            ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {value.length > 0 && <div className="admin-teachers__selected-tags">{value.map(item => <span key={item}>{choices.find(option => option.value === item)?.label || item}<button type="button" onClick={() => toggle(item)} aria-label={`${removeLabel}: ${choices.find(option => option.value === item)?.label || item}`}><X size={12} aria-hidden="true" /></button></span>)}</div>}
      <small id={`${id}-hint`}>{hint}</small>
    </div>
  );
}
