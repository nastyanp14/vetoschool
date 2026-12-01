import { useRef, useState } from 'react';
import { Loader2, Minus, Plus, Star } from 'lucide-react';
import type { Lang } from '@/lib/i18n';

type Props = {
  lang: Lang;
  balance: number;
  loading: boolean;
  onGrant: (amount: number) => Promise<number>;
  onBalanceChange: (balance: number) => void;
};

export default function BonusStarsForm({ lang, balance, loading, onGrant, onBalanceChange }: Props) {
  const [input, setInput] = useState('5');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const saving = useRef(false);
  const copy = (ru: string, ua: string, en: string) => lang === 'en' ? en : lang === 'ua' ? ua : ru;
  const amount = Number(input);
  const valid = input.trim() !== '' && Number.isInteger(amount) && amount >= 1 && amount <= 500;
  const update = (value: string) => { setInput(value); setMessage(''); setError(''); };

  return <section className="student-profile__panel student-profile__bonus">
    <div className="student-profile__section-heading"><h3><img className="student-profile__bonus-gift" src="/dashboard/admin-bonus-gift.png" alt="" />{copy('Бонусные звёзды', 'Бонусні зірки', 'Bonus stars')}</h3><span className="student-profile__bonus-balance">{loading ? '…' : <>{balance}<Star className="student-profile__bonus-star" size={12} aria-hidden="true" /><span className="sr-only"> ★</span></>}</span></div>
    <p className="student-profile__muted">{copy('Подарите звёзды за старания и успехи.', 'Подаруйте зірки за старання та успіхи.', 'Reward effort and progress with stars.')}</p>
    <form onSubmit={async event => {
      event.preventDefault();
      if (!valid || loading || saving.current) return;
      saving.current = true;
      setBusy(true); setMessage(''); setError('');
      try {
        const next = await onGrant(amount);
        onBalanceChange(next);
        setMessage(copy(`Начислено: ${amount} ★. Баланс: ${next} ★.`, `Нараховано: ${amount} ★. Баланс: ${next} ★.`, `Added ${amount} ★. Balance: ${next} ★.`));
        setInput('');
      } catch {
        setError(copy('Не удалось начислить звёзды. Попробуйте ещё раз.', 'Не вдалося нарахувати зірки. Спробуйте ще раз.', 'Could not add stars. Please try again.'));
      } finally { saving.current = false; setBusy(false); }
    }}>
      <label className="student-profile__field-label" htmlFor="bonus-star-amount">{copy('Количество звёзд', 'Кількість зірок', 'Number of stars')}</label>
      <div className="student-profile__bonus-controls">
        <div className="student-profile__stepper">
          <button type="button" disabled={busy || loading || amount <= 1} aria-label={copy('Уменьшить количество звёзд', 'Зменшити кількість зірок', 'Decrease stars')} onClick={() => update(String(Math.max(1, (Number.isFinite(amount) ? amount : 1) - 1)))}><Minus size={18} aria-hidden="true" /></button>
          <input id="bonus-star-amount" type="number" inputMode="numeric" min={1} max={500} step={1} required value={input} disabled={busy || loading} onChange={event => update(event.target.value)} aria-describedby="bonus-star-hint" />
          <button type="button" disabled={busy || loading || amount >= 500} aria-label={copy('Добавить звезду', 'Додати зірку', 'Add a star')} onClick={() => update(String(Math.min(500, (Number.isFinite(amount) ? amount : 0) + 1)))}><Plus size={18} aria-hidden="true" /></button>
        </div>
        <button type="submit" className="admin-subscriptions__refresh student-profile__gradient-button" disabled={busy || loading || !valid}>{busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}{busy ? copy('Начисление…', 'Нарахування…', 'Adding…') : copy('Начислить', 'Нарахувати', 'Add stars')}</button>
      </div>
      <div className="student-profile__bonus-presets">{[5, 10, 25].map(value => <button key={value} type="button" disabled={busy || loading} aria-pressed={amount === value} onClick={() => update(String(value))}>{value}<Star className="student-profile__bonus-star" size={12} aria-hidden="true" /><span className="sr-only"> ★</span></button>)}<small id="bonus-star-hint">{copy('От 1 до 500', 'Від 1 до 500', 'From 1 to 500')}</small></div>
      {valid && !loading && <p className="student-profile__bonus-preview">{copy('Баланс после начисления', 'Баланс після нарахування', 'Balance after adding')}<strong>{balance} <span>→</span> {balance + amount}<Star className="student-profile__bonus-star" size={14} aria-hidden="true" /><span className="sr-only"> ★</span></strong></p>}
      <div aria-live="polite">{message && <p className="student-profile__success" role="status">{message}</p>}{error && <p className="student-profile__error" role="alert">{error}</p>}</div>
    </form>
  </section>;
}
