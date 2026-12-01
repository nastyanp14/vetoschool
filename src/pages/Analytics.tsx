import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, LockKeyhole, UnlockKeyhole, Star } from 'lucide-react';
import { getCurrentUser, loadAllUsers, type User } from '@/lib/auth';
import { loadStudentContent, isGradedContentType, type ContentItem, type ContentType } from '@/lib/content';
import { isActiveScheduleSlot, loadStudentSchedule, scheduleSlotTimeValue, type ScheduleSlot } from '@/lib/schedule';
import { scheduleDate, scheduleLocale, scheduleTime, scheduleWeekday } from '@/lib/studentSchedule';
import { type Lang } from '@/lib/i18n';
import { UserPortrait } from '@/components/UserPortrait';
import './Analytics.css';

const copy = {
  ru: {
    back: 'Назад в центр учеников', title: 'Аналитика ученика', center: 'Центр учеников', joined: 'Зарегистрирован',
    active: 'Активен', pending: 'Ожидает активации', suspended: 'Доступ приостановлен', cancelled: 'Доступ закрыт',
    unlocked: 'Открытые материалы', rating: 'Средняя оценка', graded: 'Оценённые работы', scheduled: 'Всего занятий',
    of: 'из', progress: 'Прогресс по разделам', overall: 'Доступ к материалам', results: 'Оценки и результаты',
    resultsHint: 'Оценки по работам в выбранном разделе', materials: 'Учебные материалы', materialsHint: 'Доступ и результаты по каждому материалу',
    schedule: 'Расписание занятий',
    lesson: 'Уроки', homework: 'Домашние задания', practice: 'Практика', grammar: 'Грамматика', listening: 'Аудирование', checkpoint: 'Контрольные',
    noGrades: 'Оценок пока нет', noMaterials: 'Материалов пока нет',
    noSchedule: 'Уроков в расписании пока нет', noHistory: 'В истории пока нет занятий', noDate: 'Дата уточняется',
    open: 'Открыто', locked: 'Закрыто', notGraded: 'Не оценено',
    upcoming: 'Запланированные', archive: 'История занятий', completed: 'Проведён', planned: 'Запланирован',
    cancelledLesson: 'Отменён', rescheduled: 'Перенесён', studentAbsent: 'Ученик отсутствовал', teacherAbsent: 'Учитель отсутствовал',
    loading: 'Загружаем аналитику…', error: 'Не удалось загрузить аналитику.', retry: 'Повторить', grade: 'Оценка', scheduledDate: 'Назначено', dueDate: 'Срок сдачи',
  },
  ua: {
    back: 'Назад до центру учнів', title: 'Аналітика учня', center: 'Центр учнів', joined: 'Зареєстровано',
    active: 'Активний', pending: 'Очікує активації', suspended: 'Доступ призупинено', cancelled: 'Доступ закрито',
    unlocked: 'Відкриті матеріали', rating: 'Середня оцінка', graded: 'Оцінені роботи', scheduled: 'Усього занять',
    of: 'з', progress: 'Прогрес за розділами', overall: 'Доступ до матеріалів', results: 'Оцінки та результати',
    resultsHint: 'Оцінки за роботи у вибраному розділі', materials: 'Навчальні матеріали', materialsHint: 'Доступ і результати за кожним матеріалом',
    schedule: 'Розклад занять',
    lesson: 'Уроки', homework: 'Домашні завдання', practice: 'Практика', grammar: 'Граматика', listening: 'Аудіювання', checkpoint: 'Контрольні',
    noGrades: 'Оцінок поки немає', noMaterials: 'Матеріалів поки немає',
    noSchedule: 'Уроків у розкладі поки немає', noHistory: 'В історії поки немає занять', noDate: 'Дата уточнюється',
    open: 'Відкрито', locked: 'Закрито', notGraded: 'Не оцінено',
    upcoming: 'Заплановані', archive: 'Історія занять', completed: 'Проведено', planned: 'Заплановано',
    cancelledLesson: 'Скасовано', rescheduled: 'Перенесено', studentAbsent: 'Учень був відсутній', teacherAbsent: 'Учитель був відсутній',
    loading: 'Завантажуємо аналітику…', error: 'Не вдалося завантажити аналітику.', retry: 'Повторити', grade: 'Оцінка', scheduledDate: 'Призначено', dueDate: 'Термін здачі',
  },
  en: {
    back: 'Back to student center', title: 'Student analytics', center: 'Student center', joined: 'Registered',
    active: 'Active', pending: 'Pending activation', suspended: 'Access suspended', cancelled: 'Access closed',
    unlocked: 'Open materials', rating: 'Average grade', graded: 'Graded work', scheduled: 'Total lessons',
    of: 'of', progress: 'Progress by section', overall: 'Material access', results: 'Grades and results',
    resultsHint: 'Grades for work in the selected section', materials: 'Learning materials', materialsHint: 'Access and results for each material',
    schedule: 'Lesson schedule',
    lesson: 'Lessons', homework: 'Homework', practice: 'Practice', grammar: 'Grammar', listening: 'Listening', checkpoint: 'Checkpoints',
    noGrades: 'No grades yet', noMaterials: 'No materials yet',
    noSchedule: 'No lessons scheduled yet', noHistory: 'No lessons in history yet', noDate: 'Date to be confirmed',
    open: 'Open', locked: 'Locked', notGraded: 'Not graded',
    upcoming: 'Scheduled', archive: 'Lesson history', completed: 'Completed', planned: 'Scheduled',
    cancelledLesson: 'Cancelled', rescheduled: 'Rescheduled', studentAbsent: 'Student absent', teacherAbsent: 'Teacher absent',
    loading: 'Loading analytics…', error: 'Could not load analytics.', retry: 'Retry', grade: 'Grade', scheduledDate: 'Scheduled', dueDate: 'Due date',
  },
};
const types: ContentType[] = ['lesson', 'homework', 'practice', 'grammar', 'listening', 'checkpoint'];
const ratedTypes = types.filter(isGradedContentType);
const pct = (done: number, total: number) => total ? Math.round(done / total * 100) : 0;
const graded = (item: ContentItem) => Boolean(item.starRating && item.starRating > 0);

function dateLabel(value: string | null | undefined, lang: Lang) {
  const date = scheduleDate(value);
  return date ? date.toLocaleDateString(scheduleLocale(lang), { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}

function Stars({ value, label }: { value: number; label: string }) {
  return <span className="analytics-stars" aria-label={`${label}: ${value}/5`}>
    {[1, 2, 3, 4, 5].map(star => <Star key={star} size={14} aria-hidden="true" data-filled={star <= value} />)}
    <b aria-hidden="true">{value}<small>/5</small></b>
  </span>;
}

function Categories({ value, onChange, options, content, lang, label }: {
  value: ContentType; onChange: (type: ContentType) => void; options: ContentType[];
  content: ContentItem[]; lang: Lang; label: string;
}) {
  return <div className="analytics-categories" role="group" aria-label={label}>
    {options.map(type => <button key={type} type="button" aria-pressed={value === type} onClick={() => onChange(type)}>
      {copy[lang][type]}<span>{content.filter(item => item.type === type).length}</span>
    </button>)}
  </div>;
}

function RatingChart({ items, lang }: { items: ContentItem[]; lang: Lang }) {
  const c = copy[lang];
  if (!items.length) return <p className="analytics-empty">{c.noGrades}</p>;
  return <div className="analytics-chart" role="img" aria-label={`${c.results}: ${items.map(item => `${item.title}: ${item.starRating}/5`).join(', ')}`}>
    <div className="analytics-chart__axis" aria-hidden="true">{[5, 4, 3, 2, 1, 0].map(n => <span key={n}>{n}</span>)}</div>
    <div className="analytics-chart__scroll" aria-hidden="true">
      <div className="analytics-chart__plot">
        {items.map((item, index) => <div key={item.id} className="analytics-chart__column">
          <div className="analytics-chart__bar-space"><div className="analytics-chart__bar" data-tone={index % 3} style={{ height: `${(item.starRating || 0) / 5 * 100}%` }}><b>{item.starRating}</b></div></div>
          <span title={item.title}>{item.title}</span>
        </div>)}
      </div>
    </div>
  </div>;
}

function MaterialRow({ item, index, lang }: { item: ContentItem; index: number; lang: Lang }) {
  const c = copy[lang];
  return <li className="analytics-material" data-locked={!item.unlocked}>
    <span className="analytics-material__number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
    <div className="analytics-row-copy"><h3>{item.title}</h3><MaterialDates item={item} lang={lang} /></div>
    <div className="analytics-material__meta">
      <span className="analytics-access" data-open={item.unlocked}>{item.unlocked ? <UnlockKeyhole size={12} aria-hidden="true" /> : <LockKeyhole size={12} aria-hidden="true" />}{item.unlocked ? c.open : c.locked}</span>
      {graded(item) ? <Stars value={item.starRating!} label={c.grade} /> : isGradedContentType(item.type) && item.unlocked && <small>{c.notGraded}</small>}
    </div>
  </li>;
}

function MaterialDates({ item, lang }: { item: ContentItem; lang: Lang }) {
  const c = copy[lang];
  return <>
    {item.scheduledDate && <p>{c.scheduledDate}: {dateLabel(item.scheduledDate, lang)}{item.scheduledTime ? ` · ${scheduleTime(item.scheduledTime)}` : ''}</p>}
    {item.dueDate && <p>{c.dueDate}: {dateLabel(item.dueDate, lang)}</p>}
  </>;
}

function ScheduleCard({ slot, lang }: { slot: ScheduleSlot; lang: Lang }) {
  const c = copy[lang];
  const date = scheduleDate(slot.date);
  const done = slot.isConducted || slot.status === 'completed';
  const statusLabels: Record<string, string> = { cancelled: c.cancelledLesson, rescheduled: c.rescheduled, student_absent: c.studentAbsent, teacher_absent: c.teacherAbsent };
  return <li className="analytics-lesson" data-done={done}>
    <div className="analytics-lesson__date" aria-label={date ? dateLabel(slot.date, lang) : c.noDate}>
      <span>{date ? date.toLocaleDateString(scheduleLocale(lang), { month: 'short' }).replace(/\.$/, '') : '—'}</span>
      <strong>{date ? date.getDate() : '—'}</strong><small>{date ? date.getFullYear() : c.noDate}</small>
    </div>
    <div className="analytics-row-copy"><h3>{slot.topic || c.lesson}</h3><p className="analytics-lesson__weekday">{scheduleWeekday(slot, lang)}</p>{slot.teacherName && <p>{slot.teacherName}</p>}</div>
    <time dateTime={date && scheduleTime(slot.time) !== '—' ? `${slot.date}T${slot.time}` : undefined}>{scheduleTime(slot.time)}</time>
    <span className="analytics-lesson__status">{done && <Check size={13} aria-hidden="true" />}{done ? c.completed : statusLabels[slot.status || ''] || c.planned}</span>
  </li>;
}

type AnalyticsData = { student: User; content: ContentItem[]; schedule: ScheduleSlot[] };

export default function Analytics({ lang }: { lang: Lang; setLang: (lang: Lang) => void }) {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const admin = getCurrentUser();
  const adminId = admin?.id;
  const adminRole = admin?.role;
  const c = copy[lang];
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retry, setRetry] = useState(0);
  const [resultType, setResultType] = useState<ContentType>('homework');
  const [materialType, setMaterialType] = useState<ContentType>('lesson');
  const [scheduleTab, setScheduleTab] = useState<'upcoming' | 'archive'>('upcoming');

  useEffect(() => {
    if (!adminId || adminRole !== 'admin') { navigate('/login'); return; }
    if (!userId) { navigate('/admin'); return; }
    let cancelled = false;
    setData(null);
    setStatus('loading');
    (async () => {
      try {
        const users = await loadAllUsers();
        if (cancelled) return;
        const student = users.find(user => user.id === userId);
        if (!student) { navigate('/admin'); return; }
        const [content, schedule] = await Promise.all([loadStudentContent(userId), loadStudentSchedule(userId)]);
        if (cancelled) return;
        setData({ student, content, schedule });
        setResultType(ratedTypes.find(type => content.some(item => item.type === type && graded(item))) || 'homework');
        setMaterialType(types.find(type => content.some(item => item.type === type)) || 'lesson');
        setScheduleTab('upcoming');
        setStatus('ready');
      } catch { if (!cancelled) setStatus('error'); }
    })();
    return () => { cancelled = true; };
  }, [userId, adminId, adminRole, navigate, retry]);

  const student = data?.student;
  const content = data?.content || [];
  const schedule = [...(data?.schedule || [])].sort((a, b) => scheduleSlotTimeValue(a) - scheduleSlotTimeValue(b));
  const gradable = content.filter(item => isGradedContentType(item.type));
  const ratings = gradable.filter(graded);
  const average = ratings.length ? Math.round(ratings.reduce((sum, item) => sum + (item.starRating || 0), 0) / ratings.length * 10) / 10 : 0;
  const opened = content.filter(item => item.unlocked);
  const overall = pct(opened.length, content.length);
  const results = content.filter(item => item.type === resultType && graded(item));
  const materials = content.filter(item => item.type === materialType);
  const upcoming = schedule.filter(isActiveScheduleSlot);
  const archive = schedule.filter(slot => !isActiveScheduleSlot(slot)).reverse();
  const visibleSchedule = scheduleTab === 'upcoming' ? upcoming : archive;

  return <div className="analytics-page page-bg-admin min-h-screen">
    <header className="student-dashboard-header analytics-header sticky top-0 z-40 glass border-b border-pink-100">
      <div className="analytics-header__inner max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
        <Link to="/admin" className="analytics-header__brand flex shrink-0 items-center gap-2"><span className="student-dashboard-brand bg-gradient-to-r from-pink-400 via-purple-400 to-blue-400 bg-clip-text font-display text-2xl font-black text-transparent">Vetoschool</span></Link>
        <Link to="/admin" state={{ section: 'studentCenter' }} className="analytics-header__back" aria-label={c.back} title={c.back}><ArrowLeft size={21} strokeWidth={1.8} aria-hidden="true" /></Link>
      </div>
    </header>
    <main className="analytics-main max-w-7xl mx-auto px-4">
      {status !== 'ready' || !student ? <div className="analytics-panel analytics-loading" role={status === 'error' ? 'alert' : 'status'}>
        {status === 'loading' && <span className="analytics-spinner" aria-hidden="true" />}
        <p>{status === 'error' ? c.error : c.loading}</p>
        {status === 'error' && <button type="button" className="analytics-more" onClick={() => setRetry(value => value + 1)}>{c.retry}</button>}
      </div> : <>
        <section className="analytics-profile analytics-panel" aria-label={student.name}>
          <div className="analytics-profile__identity">
            <span className="analytics-profile__avatar" aria-hidden="true"><UserPortrait name={student.name} avatarId={student.avatarId} size="inherit" /></span>
            <div className="analytics-profile__copy"><div className="analytics-profile__name"><h1>{student.name}</h1><span className="analytics-status" data-active={student.hasAccess}>{student.hasAccess ? c.active : c[student.accessStatus || 'pending']}</span></div>
              <p>{student.email}</p><small>{c.joined}: {dateLabel(student.joinedAt?.slice(0, 10), lang) || '—'}</small>
            </div>
          </div>
          <div className="analytics-profile__progress"><div><span>{c.overall}</span><strong>{overall}%</strong></div><div className="analytics-track" role="progressbar" aria-label={c.overall} aria-valuenow={overall} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${overall}%` }} /></div><p>{opened.length} {c.of} {content.length}</p></div>
        </section>
        <dl className="analytics-metrics">
          {[{ label: c.unlocked, value: `${opened.length}/${content.length}` }, { label: c.rating, value: average ? `${average}/5` : '—' }, { label: c.graded, value: `${ratings.length}/${gradable.length}` }, { label: c.scheduled, value: schedule.length }].map(metric => <div key={metric.label}><dt>{metric.label}</dt><dd>{metric.value}</dd></div>)}
        </dl>
        <section className="analytics-panel" aria-labelledby="analytics-progress-title">
          <div className="analytics-section-heading"><h2 id="analytics-progress-title">{c.progress}</h2><span className="analytics-count">{content.length}</span></div>
          <div className="analytics-progress-grid">{types.map(type => {
            const items = content.filter(item => item.type === type);
            const done = items.filter(item => item.unlocked).length;
            const percent = pct(done, items.length);
            return <div className="analytics-progress-item" key={type}><h3>{c[type]}</h3><strong>{percent}%</strong><div className="analytics-track" role="progressbar" aria-label={c[type]} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${percent}%` }} /></div><p>{done} {c.of} {items.length}</p></div>;
          })}</div>
        </section>
        <section className="analytics-panel" aria-labelledby="analytics-results-title">
          <div className="analytics-section-heading"><div><h2 id="analytics-results-title">{c.results}</h2><p>{c.resultsHint}</p></div><span className="analytics-count">{ratings.length}</span></div>
          <Categories value={resultType} onChange={setResultType} options={ratedTypes} content={ratings} lang={lang} label={c.results} />
          <div className="analytics-results-grid"><RatingChart items={results} lang={lang} /><div className="analytics-results-list">{results.length ? <ul>{results.map(item => <li key={item.id}><div className="analytics-row-copy"><h3>{item.title}</h3>{item.dueDate && <p>{dateLabel(item.dueDate, lang)}</p>}</div><Stars value={item.starRating!} label={c.grade} /></li>)}</ul> : <div className="analytics-results-placeholder"><span>—</span><p>{c[resultType]}</p></div>}</div></div>
        </section>
        <div className="analytics-detail-grid">
          <section className="analytics-panel" aria-labelledby="analytics-materials-title">
            <div className="analytics-section-heading"><div><h2 id="analytics-materials-title">{c.materials}</h2><p>{c.materialsHint}</p></div><span className="analytics-count">{content.length}</span></div>
            <Categories value={materialType} onChange={setMaterialType} options={types} content={content} lang={lang} label={c.materials} />
            {materials.length ? <ul className="analytics-materials-list">{materials.map((item, index) => <MaterialRow key={item.id} item={item} index={index} lang={lang} />)}</ul> : <p className="analytics-empty">{c.noMaterials}</p>}
          </section>
        <section className="analytics-panel analytics-schedule-panel" aria-labelledby="analytics-schedule-title">
          <div className="analytics-section-heading"><h2 id="analytics-schedule-title">{c.schedule}</h2><span className="analytics-count">{schedule.length}</span></div>
          <div className="analytics-categories analytics-schedule-tabs" role="group" aria-label={c.schedule}>{(['upcoming', 'archive'] as const).map(tab => <button key={tab} type="button" aria-pressed={scheduleTab === tab} onClick={() => setScheduleTab(tab)}>{c[tab]}<span>{tab === 'upcoming' ? upcoming.length : archive.length}</span></button>)}</div>
          {visibleSchedule.length ? <ul className="analytics-schedule-list">{visibleSchedule.map(slot => <ScheduleCard key={slot.id} slot={slot} lang={lang} />)}</ul> : <p className="analytics-empty">{scheduleTab === 'upcoming' ? c.noSchedule : c.noHistory}</p>}
        </section>
        </div>
      </>}
    </main>
  </div>;
}
