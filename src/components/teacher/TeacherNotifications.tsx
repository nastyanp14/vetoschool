import { useEffect, useMemo, useState } from 'react';
import { Bell, Check, CheckCheck, ChevronRight, Clock3, Timer, Trash2, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { Lang } from '@/lib/i18n';
import type { TeacherNotification } from '@/lib/teacherNotificationTypes';
import { teacherNotificationAction, teacherNotificationLabel, teacherNotificationSticker } from '@/lib/teacherNotificationPresentation';
import './TeacherNotifications.css';

const copy = {
  ru: {
    title: 'Уведомления', subtitle: 'Все важное по ученикам и урокам — здесь', allRead: 'Прочитать все', read: 'Отметить прочитанным',
    empty: 'Пока всё спокойно', emptyHint: 'Здесь появятся новые работы, результаты интерактивных заданий, присутствие учеников и напоминания об уроках.',
    caughtUp: 'Все уведомления прочитаны', unread: 'Непрочитанных', open: 'Открыть', review: 'Проверить работу', start: 'Начать урок', join: 'Войти в урок', close: 'Закрыть уведомления',
    revision: 'Работа отправлена повторно', grade: 'Интерактивный тест пройден', homework: 'Получена работа', reminder: 'Скоро урок', started: 'Время урока', live: 'Урок идёт', completed: 'Ученик подключился', missed: 'Ученик не подключился', waiting: 'Ожидает запуска', countdown: 'До начала',
    clear: 'Очистить', clearAll: 'Очистить уведомления', remove: 'Убрать уведомление', cleared: 'Уведомления убраны', undo: 'Отменить', waitingHint: 'Запланированное время уже наступило. Можно открыть ссылку урока или начать урок в панели.',
  },
  ua: {
    title: 'Сповіщення', subtitle: 'Усе важливе про учнів та уроки — тут', allRead: 'Прочитати всі', read: 'Позначити прочитаним',
    empty: 'Поки все спокійно', emptyHint: 'Тут з’являться нові роботи, результати інтерактивних завдань, присутність учнів і нагадування про уроки.',
    caughtUp: 'Усі сповіщення прочитано', unread: 'Непрочитаних', open: 'Відкрити', review: 'Перевірити роботу', start: 'Почати урок', join: 'Увійти в урок', close: 'Закрити сповіщення',
    revision: 'Роботу надіслано повторно', grade: 'Інтерактивний тест пройдено', homework: 'Отримано роботу', reminder: 'Незабаром урок', started: 'Час уроку', live: 'Урок триває', completed: 'Учень підключився', missed: 'Учень не підключився', waiting: 'Очікує запуску', countdown: 'До початку',
    clear: 'Очистити', clearAll: 'Очистити сповіщення', remove: 'Прибрати сповіщення', cleared: 'Сповіщення прибрано', undo: 'Скасувати', waitingHint: 'Запланований час уже настав. Можна відкрити посилання уроку або почати урок у панелі.',
  },
  en: {
    title: 'Notifications', subtitle: 'Student and lesson updates, all in one place', allRead: 'Read all', read: 'Mark as read',
    empty: 'All quiet for now', emptyHint: 'New submissions, interactive results, student attendance and lesson reminders will appear here.',
    caughtUp: 'All notifications read', unread: 'Unread', open: 'Open', review: 'Review work', start: 'Start lesson', join: 'Join lesson', close: 'Close notifications',
    revision: 'Work resubmitted', grade: 'Interactive test completed', homework: 'Work received', reminder: 'Lesson starts soon', started: 'Lesson time', live: 'Lesson in progress', completed: 'Student joined', missed: 'Student did not join', waiting: 'Waiting to start', countdown: 'Starts in',
    clear: 'Clear', clearAll: 'Clear notifications', remove: 'Dismiss notification', cleared: 'Notifications cleared', undo: 'Undo', waitingHint: 'The scheduled time has arrived. Open the lesson link or start the lesson from the panel.',
  },
};

const attendanceCopy = {
  ru: { present: 'Присутствовал', late: 'Опоздал', 'connection issue': 'Проблемы с подключением', absent: 'Не подключился' },
  ua: { present: 'Був присутній', late: 'Запізнився', 'connection issue': 'Проблеми з підключенням', absent: 'Не підключився' },
  en: { present: 'Present', late: 'Late', 'connection issue': 'Connection issue', absent: 'Did not join' },
};
const dismissedKey = (teacherId: string) => `vetoschool:teacher-notifications:dismissed:${teacherId}`;

function readDismissed(teacherId: string) {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(dismissedKey(teacherId)) || '[]');
    return new Set(Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : []);
  } catch { return new Set<string>(); }
}

export default function TeacherNotifications({ teacherId, lang, notifications, onRead, onOpen, presentation, onOpenChange }: {
  teacherId: string; lang: Lang; notifications: TeacherNotification[];
  onRead: (notification: TeacherNotification, opened?: boolean) => void;
  onOpen: (notification: TeacherNotification) => void;
  presentation?: { subtitle: string; emptyHint: string; label?: (notification: TeacherNotification) => string };
  onOpenChange?: (open: boolean) => void;
}) {
  const c = { ...copy[lang], ...presentation };
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [dismissed, setDismissed] = useState(() => readDismissed(teacherId));
  const [lastDismissed, setLastDismissed] = useState<string[]>([]);
  const visible = useMemo(() => notifications.filter(item => !dismissed.has(item.id)), [notifications, dismissed]);
  const unread = visible.filter(item => !item.read).length;
  const locale = lang === 'ua' ? 'uk-UA' : lang === 'en' ? 'en-GB' : 'ru-RU';

  useEffect(() => {
    setDismissed(readDismissed(teacherId));
    setLastDismissed([]);
    setOpen(false);
    const sync = (event: StorageEvent) => {
      if (!event.key || event.key === dismissedKey(teacherId)) setDismissed(readDismissed(teacherId));
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [teacherId]);
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), open ? 1_000 : 15_000);
    const refreshOnFocus = () => setNow(Date.now());
    window.addEventListener('focus', refreshOnFocus);
    return () => { window.clearInterval(interval); window.removeEventListener('focus', refreshOnFocus); };
  }, [open]);
  useEffect(() => {
    if (!lastDismissed.length) return;
    const timer = window.setTimeout(() => setLastDismissed([]), 7_000);
    return () => window.clearTimeout(timer);
  }, [lastDismissed]);

  const dismiss = (ids: string[]) => {
    setDismissed(previous => {
      const next = new Set([...readDismissed(teacherId), ...previous, ...ids]);
      try { window.localStorage.setItem(dismissedKey(teacherId), JSON.stringify([...next])); } catch { /* The current view still updates. */ }
      return next;
    });
    setLastDismissed(ids);
  };
  const undoDismiss = () => {
    setDismissed(previous => {
      const next = new Set([...readDismissed(teacherId), ...previous]);
      lastDismissed.forEach(id => next.delete(id));
      try { window.localStorage.setItem(dismissedKey(teacherId), JSON.stringify([...next])); } catch { /* The current view still updates. */ }
      return next;
    });
    setLastDismissed([]);
  };

  return (
    <Popover open={open} onOpenChange={next => { setOpen(next); onOpenChange?.(next); }}>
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
          <span className="student-notifications__count" role="status">{unread ? <><span className="student-notifications__dot" aria-hidden="true" />{c.unread}: {unread}</> : <><CheckCheck size={14} aria-hidden="true" />{c.caughtUp}</>}</span>
          <div className="student-notifications__toolbar-actions">
            {unread > 0 && <button type="button" onClick={() => visible.filter(item => !item.read).forEach(item => onRead(item))}><CheckCheck size={15} aria-hidden="true" />{c.allRead}</button>}
            {visible.length > 0 && <button type="button" aria-label={c.clearAll} onClick={() => dismiss(visible.map(item => item.id))}><Trash2 size={14} aria-hidden="true" />{c.clear}</button>}
          </div>
        </div>
        {lastDismissed.length > 0 && <div className="student-notifications__undo" role="status"><span>{c.cleared}</span><button type="button" onClick={undoDismiss}>{c.undo}</button></div>}
        <div className="student-notifications__list">
          {visible.length ? visible.map(item => {
            const isRead = item.read;
            const displayDate = item.startsAt || new Date(item.date).getTime();
            const secondsLeft = item.kind === 'reminder' && item.startsAt ? Math.max(0, Math.ceil((item.startsAt - now) / 1_000)) : 0;
            const countdown = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`;
            const label = presentation?.label?.(item) || teacherNotificationLabel(item, lang);
            const action = teacherNotificationAction(item, lang);
            return <article key={item.id} className={`student-notifications__item is-${item.kind} ${isRead ? 'is-read' : 'is-unread'}`}>
              <span className={`student-notifications__sticker is-${item.kind}`}><img src={teacherNotificationSticker(item)} alt="" aria-hidden="true" draggable={false} /></span>
              <div className="student-notifications__body">
                <div className="student-notifications__type">{label}{!isRead && <span className="student-notifications__dot" aria-label={c.unread} />}</div>
                <h3>{item.topic || item.text}</h3>
                {item.studentName && <p className="student-notifications__comment">{item.studentName}{item.detail ? ` · ${attendanceCopy[lang][item.detail as keyof typeof attendanceCopy.ru] || item.detail}` : ''}</p>}
                {!item.studentName && item.detail && <p className="student-notifications__comment">{attendanceCopy[lang][item.detail as keyof typeof attendanceCopy.ru] || item.detail}</p>}
                {item.kind === 'waiting' && item.type !== 'Student lesson attendance' && <p className="student-notifications__waiting-hint">{c.waitingHint}</p>}
                {secondsLeft > 0 && <div className="student-notifications__countdown" role="timer" aria-live="off" aria-label={`${c.countdown} ${countdown}`}><Timer size={14} aria-hidden="true" /><span>{c.countdown}</span><strong>{countdown}</strong></div>}
                <div className="student-notifications__meta">
                  {item.scorePercent != null && <span className="student-notifications__rating">{item.scorePercent}<span>%</span></span>}
                  {item.rating != null && item.rating > 0 && <span className="student-notifications__rating">{item.rating}<span>/ 5</span></span>}
                  {displayDate > 0 && <time dateTime={new Date(displayDate).toISOString()}><Clock3 size={12} aria-hidden="true" />{new Date(displayDate).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>}
                </div>
              </div>
              <div className="student-notifications__actions">
                <button type="button" className="student-notifications__open" onClick={() => { onRead(item, true); setOpen(false); onOpen(item); }}>{action}<ChevronRight size={16} aria-hidden="true" /></button>
                {!isRead && <button type="button" className="student-notifications__read" aria-label={`${c.read}: ${label} — ${item.topic || item.text}`} title={c.read} onClick={() => onRead(item)}><Check size={17} aria-hidden="true" /></button>}
                <button type="button" className="student-notifications__read student-notifications__dismiss" aria-label={`${c.remove}: ${label} — ${item.topic || item.text}`} title={c.remove} onClick={() => dismiss([item.id])}><Trash2 size={15} aria-hidden="true" /></button>
              </div>
            </article>;
          }) : <div className="student-notifications__empty"><span><img src="/dashboard/telegram-feature-bell.png" alt="" aria-hidden="true" /></span><h3>{c.empty}</h3><p>{c.emptyHint}</p></div>}
        </div>
      </PopoverContent>
    </Popover>
  );
}
