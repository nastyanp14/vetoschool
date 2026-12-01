import { useEffect, useState } from 'react';
import { CalendarDays, Check, Clock3, History, UserRound, Users, Video } from 'lucide-react';
import type { Lang } from '@/lib/i18n';
import type { ScheduleSlot } from '@/lib/schedule';
import { localizeTeacherName } from '@/lib/teacherNames';
import { partitionStudentSchedule, scheduleDate, scheduleLocale, scheduleState, scheduleTime, scheduleWeekday } from '@/lib/studentSchedule';
import './StudentSchedule.css';

const copy = {
  ru: { title: 'Расписание', teacher: 'Учитель', teacherPending: 'Уточняется', upcoming: 'Будущие уроки', history: 'Пройденные уроки', date: 'Дата уточняется', missing: 'Для некоторых уроков пока указан только день недели. Дата появится, когда её назначит учитель.', time: 'Начало урока', minutes: 'мин', group: 'Групповой урок', individual: 'Индивидуальный урок', lesson: 'Урок английского', next: 'Ближайший урок', join: 'Присоединиться', empty: 'Новые уроки впереди', emptyHint: 'Как только учитель назначит занятие, оно появится здесь.', noHistory: 'Здесь будет история занятий', historyHint: 'После урока ты сможешь найти его в этой вкладке.', completed: 'Пройден', cancelled: 'Отменён', rescheduled: 'Перенесён', student_absent: 'Пропущен', teacher_absent: 'Учитель отсутствовал', pending: 'Ожидает отметки', live: 'Время урока', scheduled: 'Запланирован' },
  ua: { title: 'Розклад', teacher: 'Учитель', teacherPending: 'Уточнюється', upcoming: 'Майбутні уроки', history: 'Пройдені уроки', date: 'Дата уточнюється', missing: 'Для деяких уроків поки вказано лише день тижня. Дата з’явиться, коли її призначить учитель.', time: 'Початок уроку', minutes: 'хв', group: 'Груповий урок', individual: 'Індивідуальний урок', lesson: 'Урок англійської', next: 'Найближчий урок', join: 'Приєднатися', empty: 'Нові уроки попереду', emptyHint: 'Щойно вчитель призначить заняття, воно з’явиться тут.', noHistory: 'Тут буде історія занять', historyHint: 'Після уроку ти зможеш знайти його в цій вкладці.', completed: 'Пройдено', cancelled: 'Скасовано', rescheduled: 'Перенесено', student_absent: 'Пропущено', teacher_absent: 'Учитель був відсутній', pending: 'Очікує відмітки', live: 'Час уроку', scheduled: 'Заплановано' },
  en: { title: 'Schedule', teacher: 'Teacher', teacherPending: 'To be confirmed', upcoming: 'Upcoming lessons', history: 'Past lessons', date: 'Date to be confirmed', missing: 'Some lessons only have a weekday set. The date will appear when your teacher assigns it.', time: 'Lesson starts', minutes: 'min', group: 'Group lesson', individual: 'Individual lesson', lesson: 'English lesson', next: 'Next lesson', join: 'Join lesson', empty: 'More lessons ahead', emptyHint: 'Your next lesson will appear here as soon as your teacher schedules it.', noHistory: 'Your lesson history starts here', historyHint: 'After a lesson, you can find it in this tab.', completed: 'Completed', cancelled: 'Cancelled', rescheduled: 'Rescheduled', student_absent: 'Missed', teacher_absent: 'Teacher absent', pending: 'Awaiting confirmation', live: 'Lesson time', scheduled: 'Scheduled' },
};

export default function StudentSchedule({ schedule, lang }: { schedule: ScheduleSlot[]; lang: Lang }) {
  const [tab, setTab] = useState<'upcoming' | 'history'>('upcoming');
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const c = copy[lang];
  const groups = partitionStudentSchedule(schedule, now);
  const rows = groups[tab];
  const nextId = groups.upcoming.find(slot => scheduleDate(slot.date))?.id;
  return <section className="student-schedule" aria-label={c.title}>
    <div className="student-schedule-surface">
      <div className="student-schedule-tabs" role="group" aria-label={c.title}>
        {(['upcoming', 'history'] as const).map(key => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}><span>{c[key]}</span><b>{groups[key].length}</b></button>
        ))}
      </div>
      {rows.some(slot => !scheduleDate(slot.date)) && <p className="student-schedule-notice"><CalendarDays size={16} aria-hidden="true" />{c.missing}</p>}
      {rows.length === 0 ? <div className="student-schedule-empty"><span aria-hidden="true">{tab === 'upcoming' ? <img src="/dashboard/schedule-empty-calendar.png" alt="" /> : <History />}</span><h3>{tab === 'upcoming' ? c.empty : c.noHistory}</h3><p>{tab === 'upcoming' ? c.emptyHint : c.historyHint}</p></div> :
        <ul className="student-schedule-list">{rows.map(slot => {
          const date = scheduleDate(slot.date);
          const state = scheduleState(slot, now);
          const isNext = tab === 'upcoming' && slot.id === nextId;
          const canJoin = tab === 'upcoming' && /^https:\/\//i.test(slot.onlineUrl || '');
          return <li key={slot.id}><article className="student-schedule-card" data-state={state} data-next={isNext}>
            <div className="student-schedule-date" aria-label={date ? date.toLocaleDateString(scheduleLocale(lang), { day: 'numeric', month: 'long', year: 'numeric' }) : c.date}>
              <span>{date ? date.toLocaleDateString(scheduleLocale(lang), { month: 'short' }).replace(/\.$/, '') : '—'}</span>
              <strong>{date ? date.getDate() : '—'}</strong>
              <small>{date ? date.getFullYear() : c.date}</small>
            </div>
            <div className="student-schedule-lesson">
              {isNext && <span className="student-schedule-next">{c.next}</span>}
              <h3>{slot.topic.trim() || c.lesson}</h3>
              <p className="student-schedule-weekday">{scheduleWeekday(slot, lang)}</p>
              <p className="student-schedule-teacher"><UserRound size={14} aria-hidden="true" /><span>{c.teacher}: <strong>{localizeTeacherName(slot.teacherName, lang) || c.teacherPending}</strong></span></p>
              <p className="student-schedule-format">{slot.groupId ? <Users size={14} aria-hidden="true" /> : <Video size={14} aria-hidden="true" />}{slot.groupId ? c.group : c.individual}{slot.durationMinutes ? ` · ${slot.durationMinutes} ${c.minutes}` : ''}</p>
            </div>
            <div className="student-schedule-time"><span><Clock3 size={14} aria-hidden="true" />{c.time}</span><time dateTime={date && scheduleTime(slot.time) !== '—' ? `${slot.date}T${slot.time}` : undefined}>{scheduleTime(slot.time)}</time></div>
            <div className="student-schedule-actions"><span className="student-schedule-status">{state === 'completed' && <Check size={14} aria-hidden="true" />}{c[state]}</span>{canJoin && <a href={slot.onlineUrl!} target="_blank" rel="noopener noreferrer" className="student-schedule-join shop-button-static-gradient"><Video size={16} aria-hidden="true" />{c.join}</a>}</div>
          </article></li>;
        })}</ul>}
    </div>
  </section>;
}
