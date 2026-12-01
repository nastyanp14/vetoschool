import { useState, type ReactNode } from 'react';
import { CheckCircle2, History, RefreshCw, Search, SlidersHorizontal, UserRound, X } from 'lucide-react';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import type { User } from '@/lib/auth';
import { t, type Lang } from '@/lib/i18n';
import type { SubscriptionAdminRow, SubscriptionFilters } from '@/lib/adminSubscriptions';
import { activeSubscriptionStatus, billingStatusLabel, hasConfirmedStripePayment } from '@/lib/subscriptionStatus';
import { pricingPlanNameKeys } from '@/lib/pricingCurrency';
import './AdminSubscriptions.css';

type Props = {
  lang: Lang;
  rows: SubscriptionAdminRow[];
  filteredRows: SubscriptionAdminRow[];
  filters: SubscriptionFilters;
  onFilter: (key: keyof SubscriptionFilters, value: string) => void;
  onRefresh: () => Promise<void>;
  onProfile: (user: User) => void;
  onHistory: (id: string) => void;
  onAdjust: (user: User) => void;
  renderAvatar: (user: User) => ReactNode;
  formatPlan: (value?: string | null) => string;
  formatDate: (value?: string | null) => string;
  paymentLabels: Record<string, string>;
  children?: ReactNode;
};

export default function AdminSubscriptions({ lang, rows, filteredRows, filters, onFilter, onRefresh, onProfile, onHistory, onAdjust, renderAvatar, formatPlan, formatDate, paymentLabels, children }: Props) {
  const [refreshing, setRefreshing] = useState(false);
  const copy = (ru: string, ua: string, en: string) => lang === 'en' ? en : lang === 'ua' ? ua : ru;
  const hasFilters = filters.query !== '' || Object.entries(filters).some(([key, value]) => key !== 'query' && value !== 'all');
  const reset = () => Object.keys(filters).forEach(key => onFilter(key as keyof SubscriptionFilters, key === 'query' ? '' : 'all'));
  const formatLesson = (value: string) => value === 'individual' ? copy('Индивидуально', 'Індивідуально', 'Individual') : value === 'group' ? copy('В группе', 'У групі', 'Group') : '—';
  const filterFields: { key: Exclude<keyof SubscriptionFilters, 'query'>; label: string; all: string; options: string[]; format: (value: string) => string }[] = [
    { key: 'planId', label: copy('Тариф', 'Тариф', 'Plan'), all: copy('Все тарифы', 'Усі тарифи', 'All plans'), options: Object.keys(pricingPlanNameKeys), format: formatPlan },
    { key: 'lessonFormat', label: copy('Формат занятий', 'Формат занять', 'Lesson format'), all: copy('Все форматы', 'Усі формати', 'All formats'), options: [], format: formatLesson },
    { key: 'paymentStatus', label: copy('Оплата', 'Оплата', 'Payment'), all: copy('Все оплаты', 'Усі оплати', 'All payments'), options: [], format: value => (paymentLabels[value] || value).replace(/^[^\p{L}\p{N}]+/u, '') },
    { key: 'subscriptionStatus', label: copy('Статус подписки', 'Статус підписки', 'Subscription status'), all: copy('Все статусы', 'Усі статуси', 'All statuses'), options: ['active', 'manual_access'], format: value => billingStatusLabel(value === 'manual_access' ? 'manual_access' : 'active', lang) },
  ];
  filterFields.forEach(field => {
    if (field.key === 'subscriptionStatus') return;
    field.options = [...new Set([...field.options, ...rows.map(row => row[field.key]).filter(Boolean).sort()])];
  });

  return <div className="admin-subscriptions">
    <div className="admin-subscriptions__toolbar">
      <div className="admin-subscriptions__search-row">
        <label className="admin-subscriptions__search glass">
          <Search size={18} aria-hidden="true" />
          <input type="search" aria-label={copy('Поиск по имени или email', 'Пошук за ім’ям або email', 'Search by name or email')} placeholder={t(lang, 'admin_search')} value={filters.query} onChange={event => onFilter('query', event.target.value)} />
          {filters.query && <button type="button" aria-label={copy('Очистить поиск', 'Очистити пошук', 'Clear search')} onClick={() => onFilter('query', '')}><X size={15} /></button>}
        </label>
        <button className="admin-subscriptions__refresh" disabled={refreshing} onClick={async () => { setRefreshing(true); try { await onRefresh(); } finally { setRefreshing(false); } }}>
          <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
          {refreshing ? copy('Обновление…', 'Оновлення…', 'Refreshing…') : copy('Обновить платежи', 'Оновити платежі', 'Refresh payments')}
        </button>
      </div>
      <div className="admin-subscriptions__filters">
        {filterFields.map(field => <div className="admin-subscriptions__field" key={field.key}>
          <span id={`subscription-${field.key}`}>{field.label}</span>
          <Select value={filters[field.key]} onValueChange={value => onFilter(field.key, value)}>
            <SelectTrigger aria-labelledby={`subscription-${field.key}`} className="admin-subscriptions__select"><SelectValue /></SelectTrigger>
            <SelectContent className="admin-subscriptions__options">
              <SelectItem value="all">{field.all}</SelectItem>
              {field.options.map(value => <SelectItem key={value} value={value}>{field.format(value)}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>)}
      </div>
    </div>
    {hasFilters && <div className="admin-subscriptions__results">
      <button onClick={reset}><X size={14} aria-hidden="true" />{copy('Сбросить фильтры', 'Скинути фільтри', 'Reset filters')}</button>
    </div>}
    {children}
    {filteredRows.length === 0 ? <div className="admin-subscriptions__empty">
      <Search size={28} aria-hidden="true" />
      <h3>{copy('Подписки не найдены', 'Підписки не знайдено', 'No subscriptions found')}</h3>
      <p>{copy('Попробуйте изменить запрос или фильтры.', 'Спробуйте змінити запит або фільтри.', 'Try changing your search or filters.')}</p>
      {hasFilters && <button className="admin-subscriptions__refresh" onClick={reset}>{copy('Сбросить фильтры', 'Скинути фільтри', 'Reset filters')}</button>}
    </div> : <div className="admin-subscriptions__grid">
      {filteredRows.map(row => {
        const student = row.user;
        const status = activeSubscriptionStatus(student);
        const confirmed = hasConfirmedStripePayment(student);
        const remaining = student.lessonsRemaining ?? 0;
        const total = student.lessonsTotal ?? 0;
        return <article className="admin-subscriptions__card" key={student.id} aria-label={student.name}>
          <header className="admin-subscriptions__card-header">
            <div className="admin-subscriptions__identity">{renderAvatar(student)}<div><h3>{student.name}</h3><p title={student.email}>{student.email}</p></div></div>
            <span className="admin-subscriptions__status" data-status={status}><i />{billingStatusLabel(status, lang)}</span>
          </header>
          <dl className="admin-subscriptions__details">
            <div><dt>{copy('Тариф и формат', 'Тариф і формат', 'Plan & format')}</dt><dd>{formatPlan(student.planId)}</dd><small>{formatLesson(row.lessonFormat)}</small></div>
            <div className="admin-subscriptions__lessons"><dt>{copy('Остаток уроков', 'Залишок уроків', 'Lessons remaining')}</dt><dd>{remaining}<span> / {total}</span></dd><div className="admin-subscriptions__track" aria-hidden="true"><span style={{ width: `${total > 0 ? Math.min(100, Math.max(0, remaining / total * 100)) : 0}%` }} /></div></div>
            <div><dt>{copy('Период подписки', 'Період підписки', 'Subscription period')}</dt><dd>{student.currentPeriodStart || student.currentPeriodEnd ? <>{formatDate(student.currentPeriodStart)} – {formatDate(student.currentPeriodEnd)}</> : '—'}</dd><small>{copy('Следующий платёж', 'Наступний платіж', 'Next payment')}: {formatDate(student.nextPaymentDate)}</small>{(student.cancelAtPeriodEnd || student.subscriptionStatus === 'canceled') && <small className="admin-subscriptions__warning">{copy('Оплачено до', 'Оплачено до', 'Paid until')}: {formatDate(student.currentPeriodEnd)}</small>}</div>
            <div><dt>{copy('Последние платежи', 'Останні платежі', 'Latest payments')}</dt><dd>{formatDate(row.lastSuccessfulPaymentAt)}</dd><small className={row.lastFailedPaymentAt ? 'admin-subscriptions__failure' : ''}>{copy('Неуспешное списание', 'Невдале списання', 'Failed charge')}: {formatDate(row.lastFailedPaymentAt)}</small></div>
          </dl>
          <div className="admin-subscriptions__payment" data-paid={confirmed} data-failed={student.paymentStatus === 'failed'}>
            {confirmed && <CheckCircle2 size={14} aria-hidden="true" />}
            {confirmed ? copy('Оплата подтверждена', 'Оплату підтверджено', 'Payment confirmed') : student.paymentStatus === 'failed' ? copy('Проблема с оплатой', 'Проблема з оплатою', 'Payment problem') : copy('Нет подтверждённой Stripe-оплаты', 'Немає підтвердженої Stripe-оплати', 'No confirmed Stripe payment')}
          </div>
          <footer className="admin-subscriptions__actions">
            <button onClick={() => onProfile(student)}><UserRound size={15} aria-hidden="true" />{copy('Профиль', 'Профіль', 'Profile')}</button>
            <button onClick={() => onHistory(student.id)}><History size={15} aria-hidden="true" />{copy('История', 'Історія', 'History')}</button>
            <button onClick={() => onAdjust(student)}><SlidersHorizontal size={15} aria-hidden="true" />{copy('Корректировать уроки', 'Скоригувати уроки', 'Adjust lessons')}</button>
          </footer>
        </article>;
      })}
    </div>}
  </div>;
}
