import { useMemo, useState } from 'react';
import { Check, CheckCheck, Paperclip, UserRound } from 'lucide-react';
import type { Lang } from '@/lib/i18n';
import type { TeacherNotification } from '@/lib/teacherNotificationTypes';
import { notificationCategory } from '@/lib/teacherNotificationFeed';
import { teacherNotificationAction, teacherNotificationDetail, teacherNotificationLabel, teacherNotificationSticker } from '@/lib/teacherNotificationPresentation';
import './TeacherNotificationFeed.css';

const copy = {
  ru: { title: 'Уведомления', unread: 'Новые', readAll: 'Прочитать все', read: 'Отметить прочитанным', readStatus: 'Прочитано', today: 'Сегодня', yesterday: 'Вчера', empty: 'Здесь появятся уведомления', emptyHint: 'Новые работы учеников, изменения в уроках и сообщения администрации будут собраны здесь.', result: 'Результат', score: 'Оценка', error: 'Не удалось обновить сообщения школы и статусы прочтения. Повторим автоматически.', unknownDate: 'Ранее' },
  ua: { title: 'Сповіщення', unread: 'Нові', readAll: 'Прочитати всі', read: 'Позначити прочитаним', readStatus: 'Прочитано', today: 'Сьогодні', yesterday: 'Учора', empty: 'Тут з’являться сповіщення', emptyHint: 'Нові роботи учнів, зміни в уроках та повідомлення адміністрації будуть зібрані тут.', result: 'Результат', score: 'Оцінка', error: 'Не вдалося оновити повідомлення школи та статуси прочитання. Повторимо автоматично.', unknownDate: 'Раніше' },
  en: { title: 'Notifications', unread: 'Unread', readAll: 'Read all', read: 'Mark as read', readStatus: 'Read', today: 'Today', yesterday: 'Yesterday', empty: 'Your notifications will appear here', emptyHint: 'New submissions, lesson changes and messages from the school will be collected here.', result: 'Result', score: 'Rating', error: 'Could not refresh school messages and read status. We’ll retry automatically.', unknownDate: 'Earlier' },
};

export default function TeacherNotificationFeed({ notifications, lang, loadError = false, onRead, onOpen }: {
  notifications: TeacherNotification[]; lang: Lang; loadError?: boolean;
  onRead: (item: TeacherNotification) => void | Promise<void>;
  onOpen: (item: TeacherNotification) => void;
}) {
  const c = copy[lang];
  const [reading, setReading] = useState(false);
  const locale = lang === 'ua' ? 'uk-UA' : lang === 'en' ? 'en-GB' : 'ru-RU';
  const hasUnread = notifications.some(item => !item.read);
  const visible = useMemo(() => [...notifications].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()), [notifications]);
  const dayLabel = (value: string) => {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return c.unknownDate;
    const today = new Date();
    const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
    if (date.toDateString() === today.toDateString()) return c.today;
    if (date.toDateString() === yesterday.toDateString()) return c.yesterday;
    return date.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  };
  const readAll = async () => {
    setReading(true);
    // Sequential writes avoid duplicate inserts from concurrent read-state lookups.
    try { for (const item of notifications.filter(item => !item.read)) await onRead(item); }
    finally { setReading(false); }
  };

  return <section className="teacher-feed" aria-label={c.title}>
    <div className="teacher-feed__content">
      {hasUnread && <div className="teacher-feed__toolbar">
        <button type="button" className="teacher-feed__read-all" disabled={reading} onClick={() => void readAll()}><CheckCheck size={18} aria-hidden="true" />{c.readAll}</button>
      </div>}
      {loadError && <p role="status" className="teacher-feed__error">{c.error}</p>}
      <div className="teacher-feed__list">
        {visible.length ? visible.map(item => {
            const category = notificationCategory(item);
            const timestamp = new Date(item.date);
            const validDate = Number.isFinite(timestamp.getTime());
            const detail = teacherNotificationDetail(item, lang);
            const hasDestination = item.relatedSection !== 'notifications';
            const score = item.scorePercent != null ? `${item.scorePercent}%` : item.rating != null && item.rating > 0 ? `${item.rating} / 5` : null;
            return <article key={item.id} className={`teacher-feed__event is-${category} ${item.kind === 'grade' ? 'is-grade' : ''} ${item.read ? 'is-read' : 'is-unread'}`} aria-label={`${teacherNotificationLabel(item, lang)}: ${item.topic || item.text}`}>
              <span className="teacher-feed__sticker"><img src={teacherNotificationSticker(item)} alt="" aria-hidden="true" draggable={false} /></span>
              <div className="teacher-feed__body">
                <div className="teacher-feed__event-top"><span className="teacher-feed__type">{teacherNotificationLabel(item, lang)}</span>{!item.read && <span className="teacher-feed__unread-label"><span className="teacher-feed__new-dot" aria-hidden="true" />{c.unread}</span>}</div>
                <h3>{item.topic || item.text}</h3>
                {(item.studentName || item.groupName) && <p className="teacher-feed__person"><UserRound size={14} aria-hidden="true" />{[item.studentName, item.groupName].filter(Boolean).join(' · ')}</p>}
                {detail && <p className="teacher-feed__detail">{category === 'work' && <Paperclip size={13} aria-hidden="true" />}{detail}</p>}
                {score && <span className="teacher-feed__score">{item.scorePercent != null ? c.result : c.score}<strong>{score}</strong></span>}
              </div>
              <div className="teacher-feed__side">
                {validDate && <time dateTime={timestamp.toISOString()} title={timestamp.toLocaleString(locale)}>{dayLabel(item.date)}<span aria-hidden="true">·</span>{timestamp.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</time>}
                <div className="teacher-feed__actions">
                  {item.read ? <span className="teacher-feed__read-status"><CheckCheck size={14} aria-hidden="true" />{c.readStatus}</span> : <button type="button" className="teacher-feed__mark-read" aria-label={`${c.read}: ${item.topic || item.text}`} title={c.read} onClick={() => void onRead(item)}><Check size={18} aria-hidden="true" /></button>}
                  {hasDestination && <button type="button" className="teacher-feed__open" onClick={() => onOpen(item)}>{teacherNotificationAction(item, lang)}</button>}
                </div>
              </div>
            </article>;
          }) : <div className="teacher-feed__empty"><img src="/dashboard/telegram-feature-bell.png" alt="" aria-hidden="true" /><h3>{c.empty}</h3><p>{c.emptyHint}</p></div>}
      </div>
    </div>
  </section>;
}
