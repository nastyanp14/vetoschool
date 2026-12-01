import * as Dialog from '@radix-ui/react-dialog';
import { Check, Info, Loader2 } from 'lucide-react';
import { t, type Lang } from '@/lib/i18n';
import './AdminSubscriptions.css';
import './RefundModal.css';

type Props = {
  lang: Lang;
  studentName: string;
  plan: string;
  paymentAmount: string;
  paymentDate: string;
  paymentId: string;
  availableAmount: number;
  availableLabel: string;
  currency: string;
  refundType: 'full' | 'partial';
  amount: string;
  reason: string;
  busy: boolean;
  onTypeChange: (type: 'full' | 'partial') => void;
  onAmountChange: (value: string) => void;
  onReasonChange: (value: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
};

export default function RefundModal({ lang, studentName, plan, paymentAmount, paymentDate, paymentId, availableAmount, availableLabel, currency, refundType, amount, reason, busy, onTypeChange, onAmountChange, onReasonChange, onCancel, onConfirm }: Props) {
  const copy = (ru: string, ua: string, en: string) => lang === 'en' ? en : lang === 'ua' ? ua : ru;
  return (
    <Dialog.Root open onOpenChange={open => { if (!open && !busy) onCancel(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="app-modal-backdrop refund-modal__overlay" />
        <Dialog.Content className="app-modal-surface admin-subscriptions refund-modal" aria-busy={busy}
          onEscapeKeyDown={event => { if (busy) event.preventDefault(); }}
          onInteractOutside={event => { if (busy) event.preventDefault(); }}>
          <form onSubmit={event => { event.preventDefault(); if (!busy && availableAmount > 0) onConfirm(); }}>
            <header className="refund-modal__header">
              <Dialog.Description className="refund-modal__eyebrow">{copy('Stripe возврат', 'Stripe повернення', 'Stripe refund')}</Dialog.Description>
              <Dialog.Title className="refund-modal__title">{copy('Оформить возврат', 'Оформити повернення', 'Issue refund')}</Dialog.Title>
            </header>

            <section className="refund-modal__payment">
              <dl className="refund-modal__details">
                <div><dt>{copy('Ученик', 'Учень', 'Student')}</dt><dd>{studentName}</dd></div>
                <div><dt>{copy('Тариф', 'Тариф', 'Plan')}</dt><dd>{plan}</dd></div>
                <div><dt>{copy('Сумма платежа', 'Сума платежу', 'Payment amount')}</dt><dd>{paymentAmount}</dd></div>
                <div><dt>{copy('Дата платежа', 'Дата платежу', 'Payment date')}</dt><dd>{paymentDate}</dd></div>
              </dl>
              <div className="refund-modal__id"><span>Stripe payment/invoice ID</span><code>{paymentId}</code></div>
            </section>

            <div className="refund-modal__available">
              <span>{copy('Доступно для возврата', 'Доступно для повернення', 'Available to refund')}</span>
              <strong>{availableLabel}</strong>
            </div>

            <fieldset className="refund-modal__types" disabled={busy}>
              <legend className="sr-only">{copy('Тип возврата', 'Тип повернення', 'Refund type')}</legend>
              {(['full', 'partial'] as const).map(type => (
                <label key={type} className="refund-modal__type" data-selected={refundType === type}>
                  <input type="radio" name="refund-type" value={type} checked={refundType === type} onChange={() => onTypeChange(type)} />
                  <span className="refund-modal__radio">{refundType === type && <Check size={12} strokeWidth={3} aria-hidden="true" />}</span>
                  {type === 'full' ? copy('Полный возврат', 'Повне повернення', 'Full refund') : copy('Частичный возврат', 'Часткове повернення', 'Partial refund')}
                </label>
              ))}
            </fieldset>

            {refundType === 'partial' && <div className="refund-modal__field">
              <label htmlFor="refund-amount">{copy('Сумма возврата', 'Сума повернення', 'Refund amount')}</label>
              <div className="refund-modal__amount">
                <input id="refund-amount" type="number" inputMode="decimal" min="0.01" max={availableAmount / 100} step="0.01" required disabled={busy} value={amount} onChange={event => onAmountChange(event.target.value)} />
                <span>{currency.toUpperCase()}</span>
              </div>
            </div>}

            <div className="refund-modal__field">
              <label htmlFor="refund-reason">{copy('Причина возврата', 'Причина повернення', 'Refund reason')}<span>{copy('обязательно', 'обов’язково', 'required')}</span></label>
              <textarea id="refund-reason" required minLength={6} disabled={busy} value={reason} onChange={event => onReasonChange(event.target.value)} placeholder={copy('Почему оформляется возврат?', 'Чому оформлюється повернення?', 'Why is this payment refunded?')} />
            </div>

            <p className="refund-modal__note"><Info size={16} aria-hidden="true" /><span>{copy('Уроки не меняются автоматически. При необходимости используйте ручную корректировку после возврата.', 'Уроки не змінюються автоматично. За потреби використайте ручну корекцію після повернення.', 'Lessons are not changed automatically. Use lesson adjustment after the refund if needed.')}</span></p>

            <footer className="refund-modal__actions">
              <button type="button" disabled={busy} onClick={onCancel} className="refund-modal__cancel">{t(lang, 'admin_cancel')}</button>
              <button type="submit" disabled={busy || availableAmount <= 0} className="admin-subscriptions__refresh refund-modal__confirm">
                {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                {busy ? copy('Оформление…', 'Оформлення…', 'Processing…') : copy('Оформить возврат', 'Оформити повернення', 'Issue refund')}
              </button>
            </footer>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
