import { DatePicker } from '@/components/ui/date-picker';
import { t, type Lang } from '@/lib/i18n';

export default function HomeworkDueDate({ id, value, lang, onChange }: {
  id: string; value: string; lang: Lang; onChange: (value: string) => void;
}) {
  return <DatePicker id={id} label={t(lang, 'admin_due_label')} value={value} lang={lang}
    onChange={onChange} className="teacher-review__date-trigger" dueDate />;
}
