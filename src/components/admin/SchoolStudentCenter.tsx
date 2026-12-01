import { useEffect, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { AlertCircle, BarChart3, Check, ChevronRight, Clock3, Loader2, Search, X } from 'lucide-react';
import type { User } from '@/lib/auth';
import { loadStudentContent, type ContentItem } from '@/lib/content';
import { t, type Lang } from '@/lib/i18n';
import { isActiveScheduleSlot, loadStudentSchedule, scheduleSlotTimeValue, type ScheduleSlot } from '@/lib/schedule';
import { UserPortrait } from '@/components/UserPortrait';
import { scheduleDate, scheduleLocale, scheduleTime, scheduleWeekday } from '@/lib/studentSchedule';
import { listTeacherDirectory, type StudentGroup, type TeacherDirectoryItem } from '@/lib/teachers';
import { teacherLocalizedDisplayName } from '@/lib/teacherUi';
import './SchoolStudentCenter.css';

const copy = {
  ru: {
    students: 'Все ученики', profile: 'Профиль ученика', analytics: 'Открыть аналитику', group: 'Группа', teacher: 'Учитель', payment: 'Оплата',
    active: 'Активен', pending: 'Ожидает активации', suspended: 'Доступ приостановлен', cancelled: 'Доступ закрыт',
    paid: 'Оплачено', unpaid: 'Не оплачено', pending_review: 'На проверке', refunded: 'Возвращено', failed: 'Ошибка оплаты',
    attendance: 'Посещаемость', completed: 'Пройденные уроки', planned: 'Запланированные уроки', homeworkRating: 'Средняя оценка ДЗ',
    progress: 'Прогресс', homework: 'Проверенные ДЗ', recent: 'Последние уроки', learning: 'Обучение', unit: 'Текущий юнит', lesson: 'Текущий урок',
    next: 'Следующий урок', last: 'Последний урок', lessonRating: 'Средняя оценка уроков', checkpoints: 'Чекпоинты', schedule: 'Расписание',
    noSchedule: 'Уроков в расписании пока нет', noActivity: 'История уроков пока пуста', noGrades: 'Оценок пока нет', noData: 'Не указано',
    empty: 'Ученики не найдены', emptyHint: 'Попробуйте изменить поиск или фильтр.', loading: 'Загружаем данные ученика…',
    error: 'Не удалось загрузить данные ученика.', directoryError: 'Не удалось загрузить группы и учителей.', retry: 'Повторить', clear: 'Очистить поиск',
  },
  ua: {
    students: 'Усі учні', profile: 'Профіль учня', analytics: 'Відкрити аналітику', group: 'Група', teacher: 'Учитель', payment: 'Оплата',
    active: 'Активний', pending: 'Очікує активації', suspended: 'Доступ призупинено', cancelled: 'Доступ закрито',
    paid: 'Оплачено', unpaid: 'Не оплачено', pending_review: 'На перевірці', refunded: 'Повернено', failed: 'Помилка оплати',
    attendance: 'Відвідуваність', completed: 'Пройдені уроки', planned: 'Заплановані уроки', homeworkRating: 'Середня оцінка ДЗ',
    progress: 'Прогрес', homework: 'Перевірені ДЗ', recent: 'Останні уроки', learning: 'Навчання', unit: 'Поточний юніт', lesson: 'Поточний урок',
    next: 'Наступний урок', last: 'Останній урок', lessonRating: 'Середня оцінка уроків', checkpoints: 'Чекпоінти', schedule: 'Розклад',
    noSchedule: 'Уроків у розкладі поки немає', noActivity: 'Історія уроків поки порожня', noGrades: 'Оцінок поки немає', noData: 'Не вказано',
    empty: 'Учнів не знайдено', emptyHint: 'Спробуйте змінити пошук або фільтр.', loading: 'Завантажуємо дані учня…',
    error: 'Не вдалося завантажити дані учня.', directoryError: 'Не вдалося завантажити групи та вчителів.', retry: 'Повторити', clear: 'Очистити пошук',
  },
  en: {
    students: 'All students', profile: 'Student profile', analytics: 'Open analytics', group: 'Group', teacher: 'Teacher', payment: 'Payment',
    active: 'Active', pending: 'Pending activation', suspended: 'Access suspended', cancelled: 'Access closed',
    paid: 'Paid', unpaid: 'Unpaid', pending_review: 'Under review', refunded: 'Refunded', failed: 'Payment failed',
    attendance: 'Attendance', completed: 'Completed lessons', planned: 'Planned lessons', homeworkRating: 'Avg homework rating',
    progress: 'Progress', homework: 'Reviewed homework', recent: 'Recent lessons', learning: 'Learning', unit: 'Current unit', lesson: 'Current lesson',
    next: 'Next lesson', last: 'Last lesson', lessonRating: 'Avg lesson rating', checkpoints: 'Checkpoints', schedule: 'Schedule',
    noSchedule: 'No lessons scheduled yet', noActivity: 'No lesson history yet', noGrades: 'No grades yet', noData: 'Not specified',
    empty: 'No students found', emptyHint: 'Try adjusting your search or filter.', loading: 'Loading student data…',
    error: 'Could not load student data.', directoryError: 'Could not load groups and teachers.', retry: 'Retry', clear: 'Clear search',
  },
};

type StudentData = { studentId: string; content: ContentItem[]; schedule: ScheduleSlot[]; status: 'loading' | 'ready' | 'error' };
const emptyData = { studentId: '', content: [], schedule: [], status: 'loading' } satisfies StudentData;

function Avatar({ student, large = false }: { student: User; large?: boolean }) {
  return <span className="school-student-center__avatar" data-large={large} aria-hidden="true">
    <UserPortrait name={student.name} avatarId={student.avatarId} size="inherit" />
  </span>;
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return <div className="school-student-center__detail"><dt>{label}</dt><dd>{children}</dd></div>;
}

function Metric({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return <div className="school-student-center__metric"><dt>{label}</dt><dd>{value}</dd>{hint && <span>{hint}</span>}</div>;
}

function Progress({ label, value }: { label: string; value: number }) {
  return <div className="school-student-center__progress">
    <div><span>{label}</span><strong>{value}%</strong></div>
    <div className="school-student-center__track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
      <span style={{ width: `${value}%` }} />
    </div>
  </div>;
}

function lessonMoment(slot: ScheduleSlot | undefined, lang: Lang, fallback: string) {
  if (!slot) return fallback;
  const date = slot.date ? new Date(`${slot.date}T12:00:00`) : null;
  const weekdays: Record<string, string[]> = {
    Monday: ['Пн', 'Пн', 'Mon'], Tuesday: ['Вт', 'Вт', 'Tue'], Wednesday: ['Ср', 'Ср', 'Wed'], Thursday: ['Чт', 'Чт', 'Thu'],
    Friday: ['Пт', 'Пт', 'Fri'], Saturday: ['Сб', 'Сб', 'Sat'], Sunday: ['Вс', 'Нд', 'Sun'],
  };
  const day = date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString(lang === 'ua' ? 'uk-UA' : lang === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'short' })
    : weekdays[slot.day]?.[lang === 'ru' ? 0 : lang === 'ua' ? 1 : 2] || slot.day;
  return `${day} · ${slot.time}`;
}

export default function SchoolStudentCenter({ lang, users }: { lang: Lang; users: User[] }) {
  const labels = copy[lang];
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'pending'>('all');
  const [selectedId, setSelectedId] = useState('');
  const [teachers, setTeachers] = useState<TeacherDirectoryItem[]>([]);
  const [groups, setGroups] = useState<StudentGroup[]>([]);
  const [directoryStatus, setDirectoryStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [data, setData] = useState<StudentData>(emptyData);
  const [retry, setRetry] = useState(0);

  const search = query.trim().toLocaleLowerCase();
  const filtered = users.filter(user => (`${user.name} ${user.email}`).toLocaleLowerCase().includes(search)
    && (filter === 'all' || (filter === 'active' ? user.hasAccess : !user.hasAccess)))
    .sort((a, b) => a.name.localeCompare(b.name, lang === 'ua' ? 'uk' : lang, { sensitivity: 'base', numeric: true }));
  const selected = filtered.find(user => user.id === selectedId) || filtered[0] || null;
  const studentId = selected?.id || '';

  useEffect(() => {
    let cancelled = false;
    setDirectoryStatus('loading');
    listTeacherDirectory(users).then(directory => {
      if (cancelled) return;
      setTeachers(directory.teachers);
      setGroups(directory.groups);
      setDirectoryStatus('ready');
    }).catch(() => { if (!cancelled) setDirectoryStatus('error'); });
    return () => { cancelled = true; };
  }, [users, retry]);

  useEffect(() => {
    if (!studentId) return;
    let cancelled = false;
    setData({ ...emptyData, studentId });
    Promise.all([loadStudentContent(studentId), loadStudentSchedule(studentId)]).then(([content, schedule]) => {
      if (!cancelled) setData({ studentId, content, schedule, status: 'ready' });
    }).catch(() => { if (!cancelled) setData({ ...emptyData, studentId, status: 'error' }); });
    return () => { cancelled = true; };
  }, [studentId, retry]);

  const ready = data.studentId === studentId && data.status === 'ready';
  const failed = data.studentId === studentId && data.status === 'error';
  const content = ready ? data.content : [];
  const schedule = ready ? [...data.schedule].sort((a, b) => scheduleSlotTimeValue(a) - scheduleSlotTimeValue(b)) : [];
  const activeSchedule = schedule.filter(isActiveScheduleSlot);
  const nextLesson = activeSchedule.find(slot => scheduleSlotTimeValue(slot) >= Date.now());
  const completedSchedule = schedule.filter(slot => slot.isConducted || slot.status === 'completed');
  const homework = content.filter(item => item.type === 'homework');
  const homeworkGrades = homework.map(item => item.starRating || 0).filter(Boolean);
  const lessonGrades = content.filter(item => item.type === 'lesson').map(item => item.starRating || 0).filter(Boolean);
  const average = (grades: number[]) => grades.length ? (grades.reduce((sum, value) => sum + value, 0) / grades.length).toFixed(1) : '—';
  const attendance = schedule.length ? Math.round(completedSchedule.length / schedule.length * 100) : 0;
  const homeworkCompletion = homework.length ? Math.round(homeworkGrades.length / homework.length * 100) : 0;
  const studentGroups = groups.filter(group => group.studentIds.includes(studentId));
  const studentTeachers = teachers.filter(teacher => teacher.assignedStudentIds.includes(studentId)
    || studentGroups.some(group => teacher.assignedGroupIds.includes(group.id) || group.teacherId === teacher.id));
  const groupText = studentGroups.map(group => group.name).join(', ') || labels.noData;
  const teacherText = studentTeachers.map(teacher => teacherLocalizedDisplayName(teacher, lang)).join(', ') || labels.noData;
  const currentUnit = [...new Set(studentGroups.map(group => group.currentUnit).filter(Boolean))].join(', ') || labels.noData;
  const currentLesson = [...new Set(studentGroups.map(group => group.currentLesson).filter(Boolean))].join(', ') || nextLesson?.topic || labels.noData;
  const groupValue = directoryStatus === 'ready' ? groupText : '—';
  const teacherValue = directoryStatus === 'ready' ? teacherText : '—';
  const status = selected?.hasAccess ? labels.active : labels[selected?.accessStatus || 'pending'];

  return (
    <motion.div key="student-center" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="school-student-center">
      <div className="school-student-center__toolbar">
        <div className="school-student-center__search glass">
          <Search size={19} strokeWidth={1.8} aria-hidden="true" />
          <input type="search" aria-label={t(lang, 'admin_search')} placeholder={t(lang, 'admin_search')} value={query} onChange={event => setQuery(event.target.value)} />
          {query && <button type="button" aria-label={labels.clear} onClick={() => setQuery('')}><X size={17} aria-hidden="true" /></button>}
        </div>
        <div className="school-student-center__filters" role="group" aria-label={labels.students}>
          {(['all', 'active', 'pending'] as const).map(value => (
            <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {t(lang, value === 'all' ? 'admin_all_label' : value === 'active' ? 'admin_active_label' : 'admin_pending_label')}
            </button>
          ))}
        </div>
      </div>
      <div className="school-student-center__layout">
        <aside className="school-student-center__directory" aria-label={labels.students}>
          <div className="school-student-center__directory-heading"><h2>{labels.students}</h2><span>{filtered.length}</span></div>
          <div className="school-student-center__list">
            {filtered.map(student => (
              <button key={student.id} type="button" className="school-student-center__student" aria-pressed={selected?.id === student.id}
                aria-controls="school-student-profile" onClick={() => setSelectedId(student.id)}>
                <Avatar student={student} />
                <span className="school-student-center__student-copy"><strong>{student.name}</strong><small title={student.email}>{student.email}</small></span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            ))}
            {filtered.length === 0 && <p className="school-student-center__list-empty">{labels.empty}</p>}
          </div>
        </aside>
        <div id="school-student-profile" className="school-student-center__main" role="region" aria-label={labels.profile}>
          {!selected ? <div className="school-student-center__empty"><Search size={28} aria-hidden="true" /><h2>{labels.empty}</h2><p>{labels.emptyHint}</p></div> : <>
            <section className="school-student-center__profile">
              <div className="school-student-center__profile-header">
                <div className="school-student-center__identity"><Avatar student={selected} large /><div>
                  <div className="school-student-center__name"><h2>{selected.name}</h2><span className="school-student-center__status" data-active={selected.hasAccess}>{status}</span></div>
                  <p>{selected.email}</p>
                </div></div>
                <Link to={`/analytics/${selected.id}`} className="school-student-center__analytics"><BarChart3 size={17} aria-hidden="true" />{labels.analytics}</Link>
              </div>
              <dl className="school-student-center__profile-details">
                <Detail label={labels.group}>{groupValue}</Detail><Detail label={labels.teacher}>{teacherValue}</Detail><Detail label={labels.payment}>{labels[selected.paymentStatus]}</Detail>
              </dl>
              {directoryStatus === 'error' && <div className="school-student-center__notice" role="alert">{labels.directoryError}<button type="button" onClick={() => setRetry(value => value + 1)}>{labels.retry}</button></div>}
            </section>
            {!ready ? <div className="school-student-center__loading" role={failed ? 'alert' : 'status'}>
              {failed ? <AlertCircle size={22} aria-hidden="true" /> : <Loader2 size={22} className="animate-spin" aria-hidden="true" />}
              <p>{failed ? labels.error : labels.loading}</p>
              {failed && <button type="button" onClick={() => setRetry(value => value + 1)}>{labels.retry}</button>}
            </div> : <>
              <dl className="school-student-center__metrics">
                <Metric label={labels.attendance} value={`${attendance}%`} /><Metric label={labels.completed} value={completedSchedule.length} />
                <Metric label={labels.planned} value={activeSchedule.length} /><Metric label={labels.homeworkRating} value={average(homeworkGrades)} hint={homeworkGrades.length ? undefined : labels.noGrades} />
              </dl>
              <div className="school-student-center__panels">
                <section className="school-student-center__panel">
                  <h3>{labels.progress}</h3>
                  <Progress label={labels.attendance} value={attendance} /><Progress label={labels.homework} value={homeworkCompletion} />
                  <div className="school-student-center__activity"><h4>{labels.recent}</h4>
                    {schedule.length ? <ul>{schedule.slice(-7).map(slot => {
                      const done = slot.isConducted || slot.status === 'completed';
                      return <li key={slot.id} title={`${slot.topic || labels.lesson} · ${lessonMoment(slot, lang, labels.noData)}`}>
                        <span data-done={done}>{done ? <Check size={14} aria-hidden="true" /> : <Clock3 size={14} aria-hidden="true" />}</span>
                        <span>{lessonMoment(slot, lang, labels.noData)}</span><span className="sr-only">{done ? labels.completed : labels.schedule}</span>
                      </li>;
                    })}</ul> : <p>{labels.noActivity}</p>}
                  </div>
                </section>
                <section className="school-student-center__panel">
                  <h3>{labels.learning}</h3>
                  <dl className="school-student-center__learning">
                    <Detail label={labels.unit}>{directoryStatus === 'ready' ? currentUnit : '—'}</Detail>
                    <Detail label={labels.lesson}>{currentLesson}</Detail>
                    <Detail label={labels.next}>{lessonMoment(nextLesson, lang, labels.noData)}</Detail>
                    <Detail label={labels.last}>{lessonMoment(completedSchedule[completedSchedule.length - 1], lang, labels.noData)}</Detail>
                    <Detail label={labels.lessonRating}>{lessonGrades.length ? `${average(lessonGrades)} / 5` : labels.noData}</Detail>
                    <Detail label={labels.checkpoints}>{content.filter(item => item.type === 'checkpoint').length}</Detail>
                  </dl>
                </section>
              </div>
              <section className="school-student-center__panel school-student-center__schedule">
                <div className="school-student-center__section-heading"><h3>{labels.schedule}</h3><span>{activeSchedule.length}</span></div>
                {activeSchedule.length ? <ul>{activeSchedule.map(slot => {
                  const date = scheduleDate(slot.date);
                  return <li key={slot.id}>
                    <div className="school-student-center__schedule-date" aria-label={date ? date.toLocaleDateString(scheduleLocale(lang), { day: 'numeric', month: 'long', year: 'numeric' }) : labels.noData}>
                      <span>{date ? date.toLocaleDateString(scheduleLocale(lang), { month: 'short' }).replace(/\.$/, '') : '—'}</span>
                      <strong>{date ? date.getDate() : '—'}</strong>
                      <small>{date ? date.getFullYear() : labels.noData}</small>
                    </div>
                    <div className="school-student-center__schedule-content">
                      <h4>{slot.topic || labels.lesson}</h4>
                      <p className="school-student-center__schedule-weekday">{scheduleWeekday(slot, lang)}</p>
                      {slot.teacherName && <p>{slot.teacherName}</p>}
                    </div>
                    <time className="school-student-center__schedule-time" dateTime={date && scheduleTime(slot.time) !== '—' ? `${slot.date}T${slot.time}` : undefined}>{scheduleTime(slot.time)}</time>
                    <span className="school-student-center__scheduled"><Clock3 size={13} aria-hidden="true" />{labels.planned}</span>
                  </li>;
                })}</ul> : <p className="school-student-center__schedule-empty">{labels.noSchedule}</p>}
              </section>
            </>}
          </>}
        </div>
      </div>
    </motion.div>
  );
}
