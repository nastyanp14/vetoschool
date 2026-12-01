import { useEffect, useState } from 'react';
import { CalendarDays, ChevronRight, Clock3, Video } from 'lucide-react';
import { useConferences } from '@/hooks/useConferences';
import type { Lang } from '@/lib/i18n';
import type { ScheduleSlot } from '@/lib/schedule';
import { selectUpcomingLesson } from '@/lib/studentUpcomingLesson';
import './StudentUpcomingEvents.css';

const copy = {
  ru: { title: 'Ближайшие события', next: 'Следующий урок', live: 'Урок идёт', join: 'Подключиться', date: 'Дата', time: 'Время', minutes: 'мин', waiting: 'Кнопка станет доступна, когда учитель начнёт урок.', noLink: 'Ссылка появится, когда учитель подготовит занятие.', empty: 'Новые уроки впереди', emptyHint: 'Как только учитель назначит занятие, оно появится здесь.', schedule: 'Открыть расписание', loading: 'Ищем ближайший урок…', error: 'Не удалось обновить события.', retry: 'Обновить' },
  ua: { title: 'Найближчі події', next: 'Наступний урок', live: 'Урок триває', join: 'Приєднатися', date: 'Дата', time: 'Час', minutes: 'хв', waiting: 'Кнопка стане доступною, коли вчитель почне урок.', noLink: 'Посилання з’явиться, коли вчитель підготує заняття.', empty: 'Нові уроки попереду', emptyHint: 'Щойно вчитель призначить заняття, воно з’явиться тут.', schedule: 'Відкрити розклад', loading: 'Шукаємо найближчий урок…', error: 'Не вдалося оновити події.', retry: 'Оновити' },
  en: { title: 'Upcoming events', next: 'Next lesson', live: 'Lesson in progress', join: 'Join lesson', date: 'Date', time: 'Time', minutes: 'min', waiting: 'You can join when your teacher starts the lesson.', noLink: 'The link will appear when your teacher prepares the lesson.', empty: 'More lessons ahead', emptyHint: 'Your next lesson will appear here as soon as your teacher schedules it.', schedule: 'View schedule', loading: 'Finding your next lesson…', error: 'Could not refresh events.', retry: 'Refresh' },
};


export default function StudentUpcomingEvents({ lang, schedule, enabled = true, onJoinRoom, onOpenSchedule }: {
  lang: Lang; schedule: ScheduleSlot[]; enabled?: boolean; onJoinRoom: (roomId: string) => void; onOpenSchedule: () => void;
}) {
  const c = copy[lang];
  const data = useConferences({ enabled });
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const update = () => setNow(Date.now());
    const timer = window.setInterval(update, 15_000);
    window.addEventListener('focus', update);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', update); };
  }, []);
  const lesson = selectUpcomingLesson(schedule, enabled ? data.rows : [], now);
  const locale = lang === 'ua' ? 'uk-UA' : lang === 'en' ? 'en-GB' : 'ru-RU';
  const canJoin = !!lesson && (lesson.conference ? lesson.live && !!lesson.roomId : !!lesson.url);
  const error = enabled && (data.error || data.syncError);
  const loading = enabled && data.loading;

  return <section className="grades-events" aria-labelledby="grades-events-title" aria-busy={loading}>
    <h3 id="grades-events-title">{c.title}</h3>
    {lesson ? <>
      <div className="grades-events-lesson">
        <img src="/dashboard/meet/camera.png" alt="" aria-hidden="true" draggable={false} />
        <div><span className="grades-events-label" data-live={lesson.live}>{lesson.live && <i aria-hidden="true" />}{lesson.live ? c.live : c.next}</span><h4>{lesson.title}</h4></div>
      </div>
      <dl className="grades-events-meta">
        <div><dt><CalendarDays size={14} aria-hidden="true" />{c.date}</dt><dd><time dateTime={`${new Date(lesson.startsAt).getFullYear()}-${String(new Date(lesson.startsAt).getMonth() + 1).padStart(2, '0')}-${String(new Date(lesson.startsAt).getDate()).padStart(2, '0')}`}>{new Date(lesson.startsAt).toLocaleDateString(locale, { day: 'numeric', month: 'long', ...(new Date(lesson.startsAt).getFullYear() !== new Date(now).getFullYear() ? { year: 'numeric' } : {}) })}</time><small>{new Date(lesson.startsAt).toLocaleDateString(locale, { weekday: 'long' })}</small></dd></div>
        <div><dt><Clock3 size={14} aria-hidden="true" />{c.time}</dt><dd><time dateTime={lesson.time}>{lesson.time}</time><small>{lesson.duration} {c.minutes}</small></dd></div>
      </dl>
      {lesson.url ? <a className="grades-events-action" href={lesson.url} target="_blank" rel="noopener noreferrer"><Video size={18} aria-hidden="true" />{c.join}<ChevronRight size={17} aria-hidden="true" /></a> : <button type="button" className="grades-events-action" disabled={!canJoin} onClick={() => { if (lesson.live && lesson.roomId) onJoinRoom(lesson.roomId); }}><Video size={18} aria-hidden="true" />{c.join}<ChevronRight size={17} aria-hidden="true" /></button>}
      {!canJoin && <p className="grades-events-hint">{lesson.conference && !lesson.live ? c.waiting : c.noLink}</p>}
    </> : <div className="grades-events-empty">
      <img src="/dashboard/schedule-calendar.png" alt="" aria-hidden="true" draggable={false} />
      <h4>{loading ? c.loading : error ? c.error : c.empty}</h4>
      {!loading && !error && <p>{c.emptyHint}</p>}
      {!loading && <button type="button" className="grades-events-schedule" onClick={onOpenSchedule}>{c.schedule}<ChevronRight size={16} aria-hidden="true" /></button>}
    </div>}
    {error && <p className="grades-events-error" role="status">{lesson && c.error} <button type="button" onClick={() => void data.refresh()}>{c.retry}</button></p>}
  </section>;
}
