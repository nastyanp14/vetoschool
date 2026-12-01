import * as Dialog from '@radix-ui/react-dialog';
import { History, Loader2, Minus, Plus } from 'lucide-react';
import { t, type Lang } from '@/lib/i18n';
import type { User } from '@/lib/auth';
import './AdminSubscriptions.css';
import './LessonAdjustmentModal.css';

type Props = {
  lang: Lang;
  student: Pick<User, 'name' | 'lessonsRemaining'>;
  lessons: string;
  reason: string;
  busy: boolean;
  onLessonsChange: (value: string) => void;
  onReasonChange: (value: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
};

export default function LessonAdjustmentModal({ lang, student, lessons, reason, busy, onLessonsChange, onReasonChange, onCancel, onConfirm }: Props) {
  const copy = (ru: string, ua: string, en: string) => lang === 'en' ? en : lang === 'ua' ? ua : ru;
  const amount = Number(lessons);
  const changeAmount = (delta: number) => onLessonsChange(String(Math.min(1000, Math.max(0, (Number.isFinite(amount) ? amount : 0) + delta))));

  return <Dialog.Root open onOpenChange={open => { if (!open && !busy) onCancel(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="app-modal-backdrop lesson-adjustment__overlay" />
      <Dialog.Content className="app-modal-surface admin-subscriptions lesson-adjustment" aria-busy={busy} onEscapeKeyDown={event => { if (busy) event.preventDefault(); }} onInteractOutside={event => { if (busy) event.preventDefault(); }}>
        <form onSubmit={event => { event.preventDefault(); if (!busy) onConfirm(); }}>
          <header className="lesson-adjustment__header">
            <div>
              <Dialog.Title className="lesson-adjustment__eyebrow">{copy('Корректировка уроков', 'Корекція уроків', 'Lesson adjustment')}</Dialog.Title>
              <Dialog.Description className="lesson-adjustment__name">{student.name}</Dialog.Description>
            </div>
          </header>
          <div className="lesson-adjustment__balance">
            <span>{copy('Текущий остаток', 'Поточний залишок', 'Current balance')}</span>
            <strong>{student.lessonsRemaining ?? 0}</strong>
          </div>
          <div className="lesson-adjustment__field">
            <label htmlFor="adjustment-lessons">{copy('Новый остаток уроков', 'Новий залишок уроків', 'New lessons remaining')}</label>
            <div className="lesson-adjustment__stepper">
              <button type="button" aria-label={copy('Уменьшить на один урок', 'Зменшити на один урок', 'Decrease by one lesson')} disabled={busy || amount <= 0} onClick={() => changeAmount(-1)}><Minus size={20} aria-hidden="true" /></button>
              <input id="adjustment-lessons" type="number" inputMode="numeric" min={0} max={1000} step={1} required value={lessons} disabled={busy} onChange={event => onLessonsChange(event.target.value)} />
              <button type="button" aria-label={copy('Добавить один урок', 'Додати один урок', 'Add one lesson')} disabled={busy || amount >= 1000} onClick={() => changeAmount(1)}><Plus size={20} aria-hidden="true" /></button>
            </div>
          </div>
          <div className="lesson-adjustment__field">
            <label htmlFor="adjustment-reason">{copy('Причина', 'Причина', 'Reason')}<span>{copy('обязательно', 'обов’язково', 'required')}</span></label>
            <textarea id="adjustment-reason" value={reason} disabled={busy} required minLength={6} onChange={event => onReasonChange(event.target.value)} placeholder={copy('Почему меняется остаток?', 'Чому змінюється залишок?', 'Why is the balance changing?')} />
          </div>
          <p className="lesson-adjustment__note"><History size={16} aria-hidden="true" />{copy('Изменение и причина сохранятся в истории.', 'Зміна та причина збережуться в історії.', 'The change and reason will be saved in the history.')}</p>
          <footer className="lesson-adjustment__actions">
            <button type="button" disabled={busy} onClick={onCancel} className="lesson-adjustment__cancel">{t(lang, 'admin_cancel')}</button>
            <button type="submit" disabled={busy} className="admin-subscriptions__refresh">{busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}{busy ? copy('Сохранение…', 'Збереження…', 'Saving…') : copy('Подтвердить', 'Підтвердити', 'Confirm')}</button>
          </footer>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
