import { useCallback, useEffect, useState } from 'react';
import { BellRing, Loader2, Mail, RefreshCw, Send } from 'lucide-react';
import type { Lang } from '@/lib/i18n';
import {
  loadTrialNotificationHistory,
  resendTrialNotification,
  type TrialNotificationLogEntry,
} from '@/lib/trialBookings';

const copy = {
  ru: {
    title: 'История уведомлений',
    empty: 'По этой заявке уведомлений ещё не было.',
    resend: 'Отправить повторно',
    reload: 'Обновить',
    error: 'Не удалось загрузить историю',
    resent: 'Уведомление отправлено повторно',
    version: 'версия',
    statuses: { sent: 'отправлено', pending: 'в очереди', failed: 'ошибка', skipped: 'пропущено' } as Record<string, string>,
  },
  ua: {
    title: 'Історія сповіщень',
    empty: 'За цією заявкою сповіщень ще не було.',
    resend: 'Надіслати повторно',
    reload: 'Оновити',
    error: 'Не вдалося завантажити історію',
    resent: 'Сповіщення надіслано повторно',
    version: 'версія',
    statuses: { sent: 'надіслано', pending: 'у черзі', failed: 'помилка', skipped: 'пропущено' } as Record<string, string>,
  },
  en: {
    title: 'Notification history',
    empty: 'No notifications for this request yet.',
    resend: 'Send again',
    reload: 'Refresh',
    error: 'Could not load the history',
    resent: 'Notification sent again',
    version: 'version',
    statuses: { sent: 'sent', pending: 'queued', failed: 'failed', skipped: 'skipped' } as Record<string, string>,
  },
} as const;

function timeLabel(value: string | null, lang: Lang) {
  if (!value) return '';
  return new Date(value).toLocaleString(lang === 'en' ? 'en-GB' : lang === 'ua' ? 'uk-UA' : 'ru-RU', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  });
}

export default function TrialNotificationHistory({ bookingId, lang }: { bookingId: string; lang: Lang }) {
  const labels = copy[lang] || copy.ru;
  const [items, setItems] = useState<TrialNotificationLogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await loadTrialNotificationHistory(bookingId));
    } catch {
      setError(labels.error);
    } finally {
      setLoading(false);
    }
  }, [bookingId, labels.error]);

  useEffect(() => { void load(); }, [load]);

  const resend = async (eventType: string) => {
    setResending(eventType);
    setMessage('');
    try {
      await resendTrialNotification(bookingId, eventType);
      setMessage(labels.resent);
      await load();
    } catch {
      setError(labels.error);
    } finally {
      setResending('');
    }
  };

  const latestByEvent = Array.from(
    items.reduce((acc, item) => {
      if (!acc.has(item.event_type)) acc.set(item.event_type, item);
      return acc;
    }, new Map<string, TrialNotificationLogEntry>()).values(),
  );

  const eventLabel = (event: string) => {
    const titles: Record<string, [string, string, string]> = {
      trial_request_created: ['Заявка получена', 'Заявку отримано', 'Request received'],
      trial_request_confirmed: ['Урок подтверждён', 'Урок підтверджено', 'Lesson confirmed'],
      trial_reminder_24h: ['Напоминание за 24 часа', 'Нагадування за 24 години', '24-hour reminder'],
      trial_reminder_1h: ['Напоминание за час', 'Нагадування за годину', '1-hour reminder'],
      trial_reminder_10m: ['Напоминание за 10 минут', 'Нагадування за 10 хвилин', '10-minute reminder'],
      trial_request_rescheduled: ['Урок перенесён', 'Урок перенесено', 'Lesson rescheduled'],
      trial_request_cancelled: ['Урок отменён', 'Урок скасовано', 'Lesson cancelled'],
      trial_request_completed: ['Урок проведён', 'Урок проведено', 'Lesson completed'],
      trial_request_converted: ['Ученик зачислен', 'Учня зараховано', 'Student enrolled'],
      trial_request_no_show: ['Пропуск урока', 'Пропуск уроку', 'Lesson missed'],
      trial_recommendation_ready: ['Рекомендация готова', 'Рекомендація готова', 'Recommendation ready'],
    };
    return titles[event]?.[{ ru: 0, ua: 1, en: 2 }[lang]] || (event.startsWith('trial_reminder_') ? { ru: 'Напоминание об уроке', ua: 'Нагадування про урок', en: 'Lesson reminder' }[lang] : event);
  };

  return (
    <section className="trial-history" aria-label={labels.title}>
      <div className="trial-history__heading">
        <h4><BellRing size={17} aria-hidden="true" />{labels.title}</h4>
        <button type="button" onClick={() => void load()} disabled={loading || !!resending} className="trial-admin__icon-button" aria-label={labels.reload}>
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
        </button>
      </div>
      {error && <p className="trial-history__error" role="alert">{error}</p>}
      {message && <p className="trial-history__message" role="status">{message}</p>}
      {loading && <p className="trial-history__loading" role="status"><Loader2 size={18} className="animate-spin" aria-hidden="true" /></p>}
      {!loading && !error && items.length === 0 && <p className="trial-admin__hint">{labels.empty}</p>}
      <ul className="trial-history__list">
        {items.map(item => <li key={item.id}>
          <span className="trial-history__icon">{item.channel === 'email' ? <Mail size={16} aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}</span>
          <div className="trial-history__entry"><div><strong title={item.event_type}>{eventLabel(item.event_type)}</strong><span data-status={item.status}>{labels.statuses[item.status] || item.status}</span></div><p>{item.recipient_email || item.telegram_chat_id} · {item.language.toUpperCase()}</p><small>{timeLabel(item.sent_at || item.created_at, lang)} · {labels.version} {item.event_version}</small>{item.error_message && <p className="trial-history__error">{item.error_message}</p>}</div>
        </li>)}
      </ul>
      {latestByEvent.length > 0 && <div className="trial-history__resend">{latestByEvent.map(item => <button key={item.event_type} type="button" onClick={() => void resend(item.event_type)} disabled={!!resending || loading} className="trial-admin__button trial-admin__button--quiet">
        {resending === item.event_type ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <RefreshCw size={14} aria-hidden="true" />}{labels.resend}: {eventLabel(item.event_type)}
      </button>)}</div>}
    </section>
  );
}
