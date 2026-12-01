import { useEffect, useMemo, useState } from 'react';
import { Bell, Check, CheckCheck, ChevronRight, CircleAlert, CircleCheck, Clock3, Timer, Trash2, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useConferences } from '@/hooks/useConferences';
import type { Lang } from '@/lib/i18n';
import type { ContentItem } from '@/lib/content';
import type { ScheduleSlot } from '@/lib/schedule';
import { buildStudentNotifications, loadDismissedNotifications, loadReadNotifications, notificationDismissedKey, notificationReadKey, saveDismissedNotifications, saveReadNotifications, type StudentNotification } from '@/lib/studentNotifications';
import './StudentNotifications.css';

const copy = {
  ru: {
    title: 'Уведомления', subtitle: 'Всё важное об учёбе — здесь', allRead: 'Прочитать все', read: 'Отметить прочитанным',
    empty: 'Пока всё спокойно', emptyHint: 'Здесь появятся задания, оценки, комментарии учителя и напоминания об уроках.',
    caughtUp: 'Все уведомления прочитаны', unread: 'Непрочитанных', open: 'Открыть', join: 'Войти на урок', close: 'Закрыть уведомления',
    revision: 'Работа на доработку', grade: 'Новая оценка', homework: 'Домашнее задание', comment: 'Комментарий учителя',
    reminder: 'Скоро занятие', started: 'Занятие началось', live: 'Урок идёт', countdown: 'До начала',
    waiting: 'Ожидаем начала урока', waitingHint: 'Преподаватель ещё не запустил занятие. Как только урок начнётся, здесь появится кнопка входа.',
    completed: 'Урок окончен', missed: 'Вы пропустили урок',
    conferenceError: 'Не удалось обновить конференции.', retry: 'Повторить',
    clear: 'Очистить', clearAll: 'Очистить уведомления', remove: 'Убрать уведомление', cleared: 'Уведомления убраны', undo: 'Отменить',
  },
  ua: {
    title: 'Сповіщення', subtitle: 'Усе важливе про навчання — тут', allRead: 'Прочитати всі', read: 'Позначити прочитаним',
    empty: 'Поки все спокійно', emptyHint: 'Тут з’являться завдання, оцінки, коментарі вчителя та нагадування про уроки.',
    caughtUp: 'Усі сповіщення прочитано', unread: 'Непрочитаних', open: 'Відкрити', join: 'Увійти на урок', close: 'Закрити сповіщення',
    revision: 'Робота на доопрацювання', grade: 'Нова оцінка', homework: 'Домашнє завдання', comment: 'Коментар учителя',
    reminder: 'Незабаром заняття', started: 'Заняття почалося', live: 'Урок триває', countdown: 'До початку',
    waiting: 'Очікуємо початку уроку', waitingHint: 'Викладач ще не розпочав заняття. Щойно урок почнеться, тут з’явиться кнопка входу.',
    completed: 'Урок завершено', missed: 'Ви пропустили урок',
    conferenceError: 'Не вдалося оновити конференції.', retry: 'Повторити',
    clear: 'Очистити', clearAll: 'Очистити сповіщення', remove: 'Прибрати сповіщення', cleared: 'Сповіщення прибрано', undo: 'Скасувати',
  },
  en: {
    title: 'Notifications', subtitle: 'Your learning updates, all in one place', allRead: 'Read all', read: 'Mark as read',
    empty: 'All quiet for now', emptyHint: 'Assignments, grades, teacher comments and lesson reminders will appear here.',
    caughtUp: 'All notifications read', unread: 'Unread', open: 'Open', join: 'Join lesson', close: 'Close notifications',
    revision: 'Revision requested', grade: 'New grade', homework: 'Homework assigned', comment: 'Teacher comment',
    reminder: 'Lesson starts soon', started: 'Lesson has started', live: 'Lesson in progress', countdown: 'Starts in',
    waiting: 'Waiting for the lesson to start', waitingHint: 'Your teacher has not started the lesson yet. The join button will appear here when it starts.',
    completed: 'Lesson finished', missed: 'You missed the lesson',
    conferenceError: 'Could not refresh conferences.', retry: 'Retry',
    clear: 'Clear', clearAll: 'Clear notifications', remove: 'Dismiss notification', cleared: 'Notifications cleared', undo: 'Undo',
  },
};
const stickers = {
  live: '/dashboard/meet/camera.png',
  reminder: '/dashboard/meet/camera.png',
  waiting: '/dashboard/meet/camera.png',
  started: '/dashboard/meet/camera.png',
  completed: '/dashboard/meet/camera.png',
  missed: '/dashboard/meet/camera.png',
  grade: '/dashboard/notifications/grade-star.png',
  revision: '/dashboard/checkpoint-revision-sticker.png',
  homework: '/dashboard/homework-pencil.png',
  comment: '/dashboard/notifications/teacher-comment.png',
};

export default function StudentNotifications({ userId, lang, content, schedule, enabled = true, onOpen }: {
  userId: string; lang: Lang; content: ContentItem[]; schedule: ScheduleSlot[]; enabled?: boolean;
  onOpen: (notification: StudentNotification) => void;
}) {
  const c = copy[lang];
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [read, setRead] = useState(() => loadReadNotifications(userId));
  const [dismissed, setDismissed] = useState(() => loadDismissedNotifications(userId));
  const [lastDismissed, setLastDismissed] = useState<string[]>([]);
  const conferences = useConferences({ enabled });
  const allNotifications = useMemo(() => enabled ? buildStudentNotifications({ content, schedule, conferences: conferences.rows, now }) : [],
    [content, schedule, conferences.rows, now, enabled]);
  const notifications = allNotifications.filter(item => !dismissed.has(item.id));
  const unread = notifications.filter(item => !read.has(item.id)).length;
  const locale = lang === 'ua' ? 'uk-UA' : lang === 'en' ? 'en-GB' : 'ru-RU';

  useEffect(() => {
    if (!enabled) return;
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, open ? 1_000 : 15_000);
    window.addEventListener('focus', update);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', update); };
  }, [enabled, open]);
  useEffect(() => {
    setRead(loadReadNotifications(userId));
    setDismissed(loadDismissedNotifications(userId));
    setLastDismissed([]);
    setOpen(false);
    const sync = (event: StorageEvent) => {
      if (!event.key || event.key === notificationReadKey(userId)) setRead(loadReadNotifications(userId));
      if (!event.key || event.key === notificationDismissedKey(userId)) setDismissed(loadDismissedNotifications(userId));
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [userId]);

  useEffect(() => {
    if (lastDismissed.length === 0) return;
    const timer = window.setTimeout(() => setLastDismissed([]), 7_000);
    return () => window.clearTimeout(timer);
  }, [lastDismissed]);

  const markRead = (ids: string[]) => {
    setRead(previous => {
      const next = new Set([...loadReadNotifications(userId), ...previous, ...ids]);
      saveReadNotifications(userId, next);
      return next;
    });
  };
  const dismiss = (ids: string[]) => {
    setDismissed(previous => {
      const next = new Set([...loadDismissedNotifications(userId), ...previous, ...ids]);
      saveDismissedNotifications(userId, next);
      return next;
    });
    setLastDismissed(ids);
  };
  const undoDismiss = () => {
    setDismissed(previous => {
      const next = new Set([...loadDismissedNotifications(userId), ...previous]);
      lastDismissed.forEach(id => next.delete(id));
      saveDismissedNotifications(userId, next);
      return next;
    });
    setLastDismissed([]);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="student-notifications__trigger" aria-label={`${c.title}${unread ? `: ${c.unread.toLowerCase()} ${unread}` : ''}`}>
          <Bell size={20} strokeWidth={1.8} aria-hidden="true" />
          {unread > 0 && <span className="student-notifications__badge" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={12} collisionPadding={12} className="student-notifications__panel z-[80] w-[440px] max-w-[calc(100vw-24px)] rounded-[28px] p-0" aria-label={c.title}>
        <div className="student-notifications__header">
          <span className="student-notifications__heading-icon"><img className="telegram-feature-sticker--bell" src="/dashboard/telegram-feature-bell.png" alt="" aria-hidden="true" /></span>
          <div><span className="student-notifications__wordmark">Vetoschool</span><h2>{c.title}</h2><p>{c.subtitle}</p></div>
          <button type="button" className="student-notifications__close" onClick={() => setOpen(false)} aria-label={c.close}><X size={18} /></button>
        </div>
        <div className="student-notifications__toolbar">
          <span className="student-notifications__count" role="status">{unread ? <><span aria-hidden="true" className="student-notifications__dot" />{c.unread}: {unread}</> : <><CheckCheck size={14} aria-hidden="true" />{c.caughtUp}</>}</span>
          <div className="student-notifications__toolbar-actions">
            {unread > 0 && <button type="button" onClick={() => markRead(notifications.map(item => item.id))}><CheckCheck size={15} aria-hidden="true" />{c.allRead}</button>}
            {notifications.length > 0 && <button type="button" aria-label={c.clearAll} onClick={() => dismiss(notifications.map(item => item.id))}><Trash2 size={14} aria-hidden="true" />{c.clear}</button>}
          </div>
        </div>
        {lastDismissed.length > 0 && <div className="student-notifications__undo" role="status"><span>{c.cleared}</span><button type="button" onClick={undoDismiss}>{c.undo}</button></div>}
        {enabled && (conferences.error || conferences.syncError) && <p className="student-notifications__error" role="status">{c.conferenceError} <button type="button" onClick={() => void conferences.refresh()}>{c.retry}</button></p>}
        <div className="student-notifications__list">
          {notifications.length ? notifications.map(item => {
            const isRead = read.has(item.id);
            const displayDate = item.kind === 'reminder' || item.kind === 'waiting' || item.kind === 'started' ? item.startsAt : item.date;
            const secondsLeft = item.kind === 'reminder' && item.startsAt ? Math.max(0, Math.ceil((item.startsAt - now) / 1_000)) : 0;
            const countdown = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`;
            return <article key={item.id} className={`student-notifications__item is-${item.kind} ${isRead ? 'is-read' : 'is-unread'}`}>
              <span className={`student-notifications__sticker is-${item.kind}`}><img src={stickers[item.kind]} alt="" aria-hidden="true" draggable={false} /></span>
              <div className="student-notifications__body">
                <div className="student-notifications__type">
                  {item.kind === 'live' ? <span className="student-notifications__live-status"><span className="student-notifications__live-dot" aria-hidden="true" />{c.live}</span>
                    : item.kind === 'completed' || item.kind === 'missed' ? <span className="student-notifications__outcome">{item.kind === 'completed' ? <CircleCheck size={13} aria-hidden="true" /> : <CircleAlert size={13} aria-hidden="true" />}{c[item.kind]}</span>
                    : c[item.kind]}
                  {!isRead && <span className="student-notifications__dot" aria-label={c.unread} />}
                </div>
                <h3>{item.title}</h3>
                {item.kind === 'waiting' && <p className="student-notifications__waiting-hint">{c.waitingHint}</p>}
                {secondsLeft > 0 && <div className="student-notifications__countdown" role="timer" aria-live="off" aria-label={`${c.countdown} ${countdown}`}>
                  <Timer size={14} aria-hidden="true" /><span>{c.countdown}</span><strong>{countdown}</strong>
                </div>}
                {item.detail && <p className="student-notifications__comment">{item.detail}</p>}
                <div className="student-notifications__meta">
                  {item.rating && <span className="student-notifications__rating">{item.rating}<span>/ 5</span></span>}
                  {displayDate > 0 && <time dateTime={new Date(displayDate).toISOString()}><Clock3 size={12} aria-hidden="true" />{new Date(displayDate).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>}
                </div>
              </div>
              <div className="student-notifications__actions">
                <button type="button" className="student-notifications__open" onClick={() => { markRead([item.id]); setOpen(false); onOpen(item); }}>{item.kind === 'live' && item.roomId ? c.join : c.open}<ChevronRight size={16} aria-hidden="true" /></button>
                {!isRead && <button type="button" className="student-notifications__read" aria-label={`${c.read}: ${c[item.kind]} — ${item.title}`} title={c.read} onClick={() => markRead([item.id])}><Check size={17} aria-hidden="true" /></button>}
                <button type="button" className="student-notifications__read student-notifications__dismiss" aria-label={`${c.remove}: ${c[item.kind]} — ${item.title}`} title={c.remove} onClick={() => dismiss([item.id])}><Trash2 size={15} aria-hidden="true" /></button>
              </div>
            </article>;
          }) : <div className="student-notifications__empty"><span><img src="/dashboard/telegram-feature-bell.png" alt="" aria-hidden="true" /></span><h3>{c.empty}</h3><p>{c.emptyHint}</p></div>}
        </div>
      </PopoverContent>
    </Popover>
  );
}
