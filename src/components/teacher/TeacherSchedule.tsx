import { useEffect, useState } from 'react';
import { CalendarDays, Check, ChevronRight, Clock3, History, Play, UserRound, Users, X } from 'lucide-react';
import { format } from 'date-fns';
import { enGB, ru, uk } from 'date-fns/locale';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Lang } from '@/lib/i18n';
import type { TeacherLesson, TeacherWorkspace } from '@/lib/teachers';
import { scheduleDate, scheduleLocale, scheduleState, scheduleTime, scheduleWeekday } from '@/lib/studentSchedule';
import '../StudentSchedule.css';
import './TeacherSchedule.css';

const copy = {
  ru: { title: 'Расписание', current: 'Актуальные уроки', history: 'История занятий', all: 'Все группы', individual: 'Индивидуальные', groupFilter: 'Группа или ученик', dateFilter: 'Выбрать дату', clearDate: 'Убрать фильтр по дате', next: 'Ближайший урок', time: 'Начало урока', minutes: 'мин', group: 'Групповой урок', single: 'Индивидуальный урок', trial: 'Пробный урок', lesson: 'Урок английского', students: 'Ученики', pendingStudent: 'Ученик уточняется', date: 'Дата уточняется', missing: 'У некоторых занятий ещё нет точной даты. Она появится после назначения в расписании.', empty: 'Нет запланированных уроков', emptyHint: 'Назначенные вам занятия появятся здесь.', noHistory: 'Здесь будет история занятий', historyHint: 'Завершённые, отменённые и перенесённые уроки появятся в этой вкладке.', noMatches: 'Нет уроков по выбранным фильтрам', reset: 'Сбросить фильтры', open: 'Открыть урок', start: 'Начать урок', continue: 'Продолжить урок', completed: 'Проведён', cancelled: 'Отменён', rescheduled: 'Перенесён', student_absent: 'Ученик отсутствовал', teacher_absent: 'Учитель отсутствовал', pending: 'Нужно завершить', live: 'Время урока', scheduled: 'Запланирован', inProgress: 'Урок идёт', unit: 'Юнит' },
  ua: { title: 'Розклад', current: 'Актуальні уроки', history: 'Історія занять', all: 'Усі групи', individual: 'Індивідуальні', groupFilter: 'Група або учень', dateFilter: 'Обрати дату', clearDate: 'Прибрати фільтр за датою', next: 'Найближчий урок', time: 'Початок уроку', minutes: 'хв', group: 'Груповий урок', single: 'Індивідуальний урок', trial: 'Пробний урок', lesson: 'Урок англійської', students: 'Учні', pendingStudent: 'Учень уточнюється', date: 'Дата уточнюється', missing: 'Деякі заняття ще не мають точної дати. Вона з’явиться після призначення в розкладі.', empty: 'Немає запланованих уроків', emptyHint: 'Призначені вам заняття з’являться тут.', noHistory: 'Тут буде історія занять', historyHint: 'Завершені, скасовані та перенесені уроки з’являться в цій вкладці.', noMatches: 'Немає уроків за обраними фільтрами', reset: 'Скинути фільтри', open: 'Відкрити урок', start: 'Почати урок', continue: 'Продовжити урок', completed: 'Проведено', cancelled: 'Скасовано', rescheduled: 'Перенесено', student_absent: 'Учень був відсутній', teacher_absent: 'Учитель був відсутній', pending: 'Потрібно завершити', live: 'Час уроку', scheduled: 'Заплановано', inProgress: 'Урок триває', unit: 'Юніт' },
  en: { title: 'Schedule', current: 'Current lessons', history: 'Lesson history', all: 'All groups', individual: 'Individual lessons', groupFilter: 'Group or student', dateFilter: 'Choose a date', clearDate: 'Clear date filter', next: 'Next lesson', time: 'Lesson starts', minutes: 'min', group: 'Group lesson', single: 'Individual lesson', trial: 'Trial lesson', lesson: 'English lesson', students: 'Students', pendingStudent: 'Student to be confirmed', date: 'Date to be confirmed', missing: 'Some lessons do not have an exact date yet. It will appear once assigned in the schedule.', empty: 'No lessons scheduled', emptyHint: 'Lessons assigned to you will appear here.', noHistory: 'Your lesson history starts here', historyHint: 'Completed, cancelled and rescheduled lessons will appear in this tab.', noMatches: 'No lessons match these filters', reset: 'Reset filters', open: 'Open lesson', start: 'Start lesson', continue: 'Continue lesson', completed: 'Completed', cancelled: 'Cancelled', rescheduled: 'Rescheduled', student_absent: 'Student absent', teacher_absent: 'Teacher absent', pending: 'Needs completion', live: 'Lesson time', scheduled: 'Scheduled', inProgress: 'In progress', unit: 'Unit' },
};

const isHistory = (lesson: TeacherLesson) => lesson.isConducted || ['completed', 'cancelled', 'rescheduled', 'student_absent', 'teacher_absent'].includes(lesson.status);
const lessonMoment = (lesson: TeacherLesson) => scheduleDate(lesson.date) && scheduleTime(lesson.time) !== '—' ? new Date(`${lesson.date}T${lesson.time}`).getTime() : null;

export default function TeacherSchedule({ workspace, lang, onOpenLesson, onStartLesson }: {
  workspace: Pick<TeacherWorkspace, 'lessons' | 'groups' | 'students'>; lang: Lang;
  onOpenLesson: (lesson: TeacherLesson) => void; onStartLesson: (lesson: TeacherLesson) => void;
}) {
  const [tab, setTab] = useState<'current' | 'history'>('current');
  const [date, setDate] = useState('');
  const [groupId, setGroupId] = useState('all');
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const c = copy[lang];
  const locale = { ru, ua: uk, en: enGB }[lang];
  const selected = scheduleDate(date) || undefined;
  const selectedGroup = groupId === 'all' ? c.all : groupId === 'individual' ? c.individual : workspace.groups.find(group => group.id === groupId)?.name || c.all;
  const calendarLabels = { ru: ['Предыдущий месяц', 'Следующий месяц'], ua: ['Попередній місяць', 'Наступний місяць'], en: ['Previous month', 'Next month'] }[lang];
  const filtered = workspace.lessons.filter(lesson => (!date || lesson.date === date) && (groupId === 'all' || (groupId === 'individual' ? !lesson.groupId : lesson.groupId === groupId)));
  const compare = (a: TeacherLesson, b: TeacherLesson, direction: number) => {
    const left = lessonMoment(a), right = lessonMoment(b);
    return left === null || right === null ? left === right ? a.time.localeCompare(b.time) : left === null ? 1 : -1 : direction * (left - right);
  };
  const groups = {
    current: filtered.filter(lesson => !isHistory(lesson)).sort((a, b) => compare(a, b, 1)),
    history: filtered.filter(isHistory).sort((a, b) => compare(a, b, -1)),
  };
  const rows = groups[tab];
  const nextId = workspace.lessons.filter(lesson => !isHistory(lesson) && lessonMoment(lesson) !== null && scheduleState(lesson, now) !== 'pending').sort((a, b) => compare(a, b, 1))[0]?.id;
  const hasFilters = Boolean(date || groupId !== 'all');
  const reset = () => { setDate(''); setGroupId('all'); };
  return <section className="student-schedule teacher-schedule" aria-label={c.title}>
    <div className="student-schedule-surface">
      <div className="teacher-schedule-toolbar">
        <div className="student-schedule-tabs" role="group" aria-label={c.title}>
          {(['current', 'history'] as const).map(key => <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}><span>{c[key]}</span><b>{groups[key].length}</b></button>)}
        </div>
        <div className="teacher-schedule-filters">
          {workspace.groups.length > 0 && <Select value={groupId} onValueChange={setGroupId}>
            <SelectTrigger className="teacher-schedule-filter teacher-schedule-group" aria-label={c.groupFilter}><Users size={15} aria-hidden="true" /><SelectValue>{selectedGroup}</SelectValue></SelectTrigger>
            <SelectContent className="teacher-schedule-group-menu" position="popper" sideOffset={8} collisionPadding={16}>
              <SelectGroup><SelectLabel className="teacher-schedule-group-label">{c.groupFilter}</SelectLabel>
              <SelectItem value="all" textValue={c.all}><span className="teacher-schedule-group-choice"><span className="teacher-schedule-choice-icon"><Users size={17} aria-hidden="true" /></span><strong>{c.all}</strong></span></SelectItem>
              <SelectItem value="individual" textValue={c.individual}><span className="teacher-schedule-group-choice"><span className="teacher-schedule-choice-icon"><UserRound size={17} aria-hidden="true" /></span><strong>{c.individual}</strong></span></SelectItem>
              <SelectSeparator className="teacher-schedule-group-separator" />
              {workspace.groups.map(group => <SelectItem key={group.id} value={group.id} textValue={group.name}><span className="teacher-schedule-group-choice"><span className="teacher-schedule-choice-icon"><Users size={17} aria-hidden="true" /></span><span><strong>{group.name}</strong><small>{c.students}: {group.studentIds.length}</small></span></span></SelectItem>)}
              </SelectGroup>
            </SelectContent>
          </Select>}
          <div className="teacher-schedule-date-filter">
            <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
              <PopoverTrigger asChild><button type="button" className="teacher-schedule-filter" aria-label={date ? `${c.dateFilter}: ${date}` : c.dateFilter}><CalendarDays size={15} aria-hidden="true" />{selected ? format(selected, 'd MMM yyyy', { locale }) : c.dateFilter}</button></PopoverTrigger>
              <PopoverContent align="end" sideOffset={8} collisionPadding={16} className="teacher-schedule-calendar" aria-label={c.dateFilter}>
                <p className="teacher-schedule-calendar-title"><CalendarDays size={16} aria-hidden="true" />{c.dateFilter}</p>
                <Calendar mode="single" selected={selected} defaultMonth={selected} locale={locale} weekStartsOn={1} initialFocus
                  className="teacher-schedule-calendar__calendar"
                  labels={{ labelPrevious: () => calendarLabels[0], labelNext: () => calendarLabels[1] }}
                  classNames={{
                    months: 'teacher-schedule-calendar__months', month: 'teacher-schedule-calendar__month',
                    caption: 'teacher-schedule-calendar__caption', caption_label: 'teacher-schedule-calendar__month-label',
                    nav: 'teacher-schedule-calendar__nav', nav_button: 'teacher-schedule-calendar__nav-button',
                    nav_button_previous: 'teacher-schedule-calendar__previous', nav_button_next: 'teacher-schedule-calendar__next',
                    table: 'teacher-schedule-calendar__table', head_row: 'teacher-schedule-calendar__week', head_cell: 'teacher-schedule-calendar__weekday',
                    row: 'teacher-schedule-calendar__week', cell: 'teacher-schedule-calendar__cell', day: 'teacher-schedule-calendar__day',
                    day_selected: 'teacher-schedule-calendar__selected', day_today: 'teacher-schedule-calendar__today', day_outside: 'teacher-schedule-calendar__outside',
                  }}
                  onSelect={value => { setDate(value ? format(value, 'yyyy-MM-dd') : ''); setCalendarOpen(false); }} />
              </PopoverContent>
            </Popover>
            {date && <button type="button" className="teacher-schedule-clear" aria-label={c.clearDate} onClick={() => setDate('')}><X size={14} aria-hidden="true" /></button>}
          </div>
        </div>
      </div>
      {rows.some(lesson => !scheduleDate(lesson.date)) && <p className="student-schedule-notice"><CalendarDays size={16} aria-hidden="true" />{c.missing}</p>}
      {rows.length === 0 ? <div className="student-schedule-empty"><span aria-hidden="true">{tab === 'current' ? <img src="/dashboard/schedule-empty-calendar.png" alt="" /> : <History />}</span><h3>{hasFilters ? c.noMatches : tab === 'current' ? c.empty : c.noHistory}</h3><p>{hasFilters ? <button type="button" className="teacher-schedule-reset" onClick={reset}>{c.reset}</button> : tab === 'current' ? c.emptyHint : c.historyHint}</p></div> :
        <ul className="student-schedule-list">{rows.map(lesson => {
          return <li key={lesson.id}><TeacherScheduleLessonCard workspace={workspace} lesson={lesson} lang={lang} now={now} isNext={tab === 'current' && lesson.id === nextId} onOpenLesson={onOpenLesson} onStartLesson={onStartLesson} /></li>;
        })}</ul>}
    </div>
  </section>;
}

// Shared with the student's assigned lessons so both views use the same card.
export function TeacherScheduleLessonCard({ workspace, lesson, lang, onOpenLesson, onStartLesson, isNext = false, showOpen = false, now = Date.now() }: {
  workspace: Pick<TeacherWorkspace, 'groups' | 'students'>;
  lesson: TeacherLesson;
  lang: Lang;
  onOpenLesson: (lesson: TeacherLesson) => void;
  onStartLesson?: (lesson: TeacherLesson) => void;
  isNext?: boolean;
  showOpen?: boolean;
  now?: number;
}) {
  const c = copy[lang];
  const lessonDate = scheduleDate(lesson.date);
  const group = workspace.groups.find(item => item.id === lesson.groupId);
  const students = workspace.students.filter(student => group ? group.studentIds.includes(student.id) : student.id === lesson.studentId);
  const state = scheduleState({ ...lesson, durationMinutes: lesson.durationMinutes || group?.lessonDurationMinutes }, now);
  const inProgress = !isHistory(lesson) && (lesson.status === 'in_progress' || Boolean(lesson.startedAt));
  const canStart = Boolean(onStartLesson) && !isHistory(lesson) && !inProgress && lessonMoment(lesson) !== null && (lesson.status === 'ready' || ((lessonMoment(lesson)! - now) <= 15 * 60_000 && state !== 'pending'));
  const course = group?.course || students[0]?.course;
  const unit = group?.currentUnit || lesson.lessonNumber;
  return <article className="student-schedule-card" data-state={inProgress ? 'live' : state} data-next={isNext}>
    <div className="student-schedule-date" aria-label={lessonDate ? lessonDate.toLocaleDateString(scheduleLocale(lang), { day: 'numeric', month: 'long', year: 'numeric' }) : c.date}>
      <span>{lessonDate ? lessonDate.toLocaleDateString(scheduleLocale(lang), { month: 'short' }).replace(/\.$/, '') : '—'}</span><strong>{lessonDate ? lessonDate.getDate() : '—'}</strong><small>{lessonDate ? lessonDate.getFullYear() : c.date}</small>
    </div>
    <div className="student-schedule-lesson">
      {isNext && <span className="student-schedule-next">{c.next}</span>}
      <h3>{lesson.topic.trim() || lesson.title.trim() || c.lesson}</h3>
      <p className="student-schedule-weekday">{scheduleWeekday(lesson, lang)}</p>
      <p className="student-schedule-teacher">{lesson.groupId ? <Users size={14} aria-hidden="true" /> : <UserRound size={14} aria-hidden="true" />}<strong>{group?.name || students.map(student => student.name).join(', ') || c.pendingStudent}</strong></p>
      {group && <p className="teacher-schedule-students">{c.students}: {students.map(student => student.name).join(', ') || '—'}</p>}
      <p className="student-schedule-format">{lesson.type === 'trial' ? c.trial : lesson.groupId || lesson.type === 'group' ? c.group : c.single} · {lesson.durationMinutes || group?.lessonDurationMinutes || 60} {c.minutes}</p>
      {(course || unit) && <p className="teacher-schedule-course">{[course, unit && `${c.unit} ${unit}`].filter(Boolean).join(' · ')}</p>}
    </div>
    <div className="student-schedule-time"><span><Clock3 size={14} aria-hidden="true" />{c.time}</span><time dateTime={lessonDate && scheduleTime(lesson.time) !== '—' ? `${lesson.date}T${lesson.time}` : undefined}>{scheduleTime(lesson.time)}</time></div>
    <div className="student-schedule-actions">
      <span className="student-schedule-status">{state === 'completed' && <Check size={14} aria-hidden="true" />}{inProgress ? c.inProgress : c[state]}</span>
      <div className="teacher-schedule-buttons">
        {canStart && <button type="button" className="student-schedule-join teacher-schedule-primary" onClick={() => onStartLesson?.(lesson)}><Play size={15} aria-hidden="true" />{c.start}</button>}
        {(showOpen || !isHistory(lesson) || state === 'completed') && <button type="button" className={inProgress ? 'student-schedule-join teacher-schedule-primary' : 'teacher-schedule-open'} onClick={() => onOpenLesson(lesson)}>{inProgress ? c.continue : c.open}<ChevronRight size={15} aria-hidden="true" /></button>}
      </div>
    </div>
  </article>;
}
