import { useId } from 'react';
import { ConferenceTime } from '@/components/meet-management/ConferenceFields';
import { DatePicker } from '@/components/ui/date-picker';
import { t, type Lang } from '@/lib/i18n';

const fieldLabels = {
  date: 'admin_date_label',
  due: 'admin_due_label',
  time: 'admin_time_label',
} as const;

export default function AdminContentDateTimeField({ kind, value, lang, disabled, onChange }: {
  kind: keyof typeof fieldLabels;
  value: string;
  lang: Lang;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const label = t(lang, fieldLabels[kind]).replace(/^(📅|⏰) /u, '');
  const className = 'admin-content__input admin-content__picker-trigger';
  const props = { id, label, value, lang, disabled, onChange, popoverClassName: 'admin-content__picker-popup' };

  return (
    <div className="admin-content__field">
      <label htmlFor={id} className="admin-content__field-label">{label}</label>
      {kind === 'time'
        ? <ConferenceTime {...props} triggerClassName={className} optionsClassName="admin-content__picker-options" clearable />
        : <DatePicker {...props} className={className} compact dueDate={kind === 'due'} />}
    </div>
  );
}
