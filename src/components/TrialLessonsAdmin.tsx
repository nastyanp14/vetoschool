import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Loader2,
  Search,
  StickyNote,
  UserRound,
  XCircle,
  RefreshCw,
  ChevronRight,
  X,
  Users,
  ClipboardList,
  BellRing,
  Globe2,
  GraduationCap,
} from 'lucide-react';
import type { Lang } from '@/lib/i18n';
import TrialNotificationHistory from '@/components/TrialNotificationHistory';
import { UserPortrait } from '@/components/UserPortrait';
import { DatePicker } from '@/components/ui/date-picker';
import { ConferenceTime } from '@/components/meet-management/ConferenceFields';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import './meet-management/management.css';
import './admin/AdminSchedule.css';
import './TrialLessonsAdmin.css';
import {
  loadTrialBookings,
  updateTrialBooking,
  confirmTrialLesson,
  getTrialConfirmationState,
  type TrialBookingRecord,
  type TrialBookingStatus,
  type TrialBookingUpdate,
  type TrialConfirmationBlockReason,
} from '@/lib/trialBookings';

type FilterState = {
  status: 'all' | TrialBookingStatus;
  date: string;
  language: 'all' | 'ru' | 'ua' | 'en';
  recommendation: 'all' | TrialBookingRecord['preliminary_recommendation'];
  search: string;
};

const statuses: TrialBookingStatus[] = ['submitted', 'confirmed', 'completed', 'cancelled', 'no_show', 'converted'];
const recommendations: TrialBookingRecord['preliminary_recommendation'][] = [
  'Mini Kids',
  'Kids Beginners',
  'Junior Beginners',
  'Kids A1',
  'Junior A1',
];

const copy = {
  ru: {
    new: 'Новые',
    confirmed: 'Подтверждены',
    today: 'Сегодня',
    converted: 'Конвертированы',
    status: 'Статус',
    date: 'Дата',
    language: 'Язык',
    recommendation: 'Рекомендация',
    all: 'Все',
    search: 'Поиск по родителю, ребёнку или email',
    child: 'Ребёнок',
    parent: 'Родитель',
    age: 'Возраст',
    time: 'Время',
    created: 'Создано',
    details: 'Детали заявки',
    select: 'Выберите заявку из списка',
    parentBlock: 'Родитель',
    childBlock: 'Ребёнок',
    assessment: 'Оценка',
    lesson: 'Пробный урок',
    consents: 'Согласия',
    actions: 'Действия администратора',
    phone: 'Телефон',
    grade: 'Класс',
    experience: 'Опыт английского',
    notes: 'Заметки родителя',
    score: 'Внутренний балл',
    correctAnswers: 'Правильные ответы',
    percentage: 'Процент',
    preliminaryLevel: 'Предварительный уровень английского',
    recommendedGroup: 'Рекомендуемая группа',
    ageGroup: 'Возрастная группа',
    testVersion: 'Версия теста',
    teacherLevel: 'Уровень после урока',
    teacherDirection: 'Направление после урока',
    internalNotes: 'Внутренние заметки',
    lessonUrlLabel: 'Ссылка на урок (Google Meet)',
    lessonUrlHint: 'Обязательно для подтверждения. Будет отправлена родителю и преподавателю.',
    confirmSend: 'Подтвердить и отправить',
    lessonUrlInvalid: 'Введите ссылку Google Meet вида https://meet.google.com/...',
    confirmBlocked: {
      saving: 'Сохранение уже выполняется.',
      closed_status: 'Эту заявку нельзя подтвердить повторно, потому что она уже отменена, завершена, отмечена как no-show или конвертирована.',
      missing_date: 'Укажите дату пробного урока.',
      invalid_date: 'Укажите дату в формате YYYY-MM-DD.',
      missing_time: 'Укажите время пробного урока.',
      invalid_time: 'Укажите время в формате HH:MM.',
      missing_timezone: 'У заявки не указан часовой пояс.',
      invalid_timezone: 'У заявки указан некорректный часовой пояс.',
      invalid_lesson_url: 'Введите ссылку Google Meet вида https://meet.google.com/...',
    },
    timezone: 'Часовой пояс',
    privacy: 'Privacy Policy',
    guardian: 'Подтверждение родителя',
    marketing: 'Маркетинг',
    notProvided: 'Не указано',
    noMarketing: 'Нет согласия',
    save: 'Сохранить изменения',
    reload: 'Обновить',
    loading: 'Загрузка заявок...',
    empty: 'Заявок пока нет',
    error: 'Не удалось загрузить заявки.',
    saved: 'Изменения сохранены',
    statuses: {
      submitted: 'Новая',
      confirmed: 'Подтверждена',
      completed: 'Проведена',
      cancelled: 'Отменена',
      no_show: 'Не пришли',
      converted: 'Конвертирована',
    },
    experiences: {
      none: 'Нет',
      lt1: 'Менее 1 года',
      '1-2': '1–2 года',
      gt2: 'Более 2 лет',
    },
    languages: { ru: 'Русский', ua: 'Украинский', en: 'English' },
  },
  en: {
    new: 'New',
    confirmed: 'Confirmed',
    today: 'Today',
    converted: 'Converted',
    status: 'Status',
    date: 'Date',
    language: 'Language',
    recommendation: 'Recommendation',
    all: 'All',
    search: 'Search parent, child, or email',
    child: 'Child',
    parent: 'Parent',
    age: 'Age',
    time: 'Time',
    created: 'Created',
    details: 'Booking details',
    select: 'Select a booking from the list',
    parentBlock: 'Parent',
    childBlock: 'Child',
    assessment: 'Assessment',
    lesson: 'Trial lesson',
    consents: 'Consents',
    actions: 'Admin actions',
    phone: 'Phone',
    grade: 'Grade',
    experience: 'English experience',
    notes: 'Parent notes',
    score: 'Internal score',
    correctAnswers: 'Correct answers',
    percentage: 'Percentage',
    preliminaryLevel: 'Preliminary English level',
    recommendedGroup: 'Recommended group',
    ageGroup: 'Age group',
    testVersion: 'Test version',
    teacherLevel: 'Teacher-confirmed level',
    teacherDirection: 'Teacher-confirmed direction',
    internalNotes: 'Internal notes',
    lessonUrlLabel: 'Lesson link (Google Meet)',
    lessonUrlHint: 'Required to confirm. It will be sent to the parent and the teacher.',
    confirmSend: 'Confirm and send',
    lessonUrlInvalid: 'Enter a Google Meet link like https://meet.google.com/...',
    confirmBlocked: {
      saving: 'Saving is already in progress.',
      closed_status: 'This booking cannot be confirmed again because it is already cancelled, completed, no-show, or converted.',
      missing_date: 'Enter the trial lesson date.',
      invalid_date: 'Enter the date as YYYY-MM-DD.',
      missing_time: 'Enter the trial lesson time.',
      invalid_time: 'Enter the time as HH:MM.',
      missing_timezone: 'This booking has no timezone.',
      invalid_timezone: 'This booking has an invalid timezone.',
      invalid_lesson_url: 'Enter a Google Meet link like https://meet.google.com/...',
    },
    timezone: 'Timezone',
    privacy: 'Privacy Policy',
    guardian: 'Guardian confirmation',
    marketing: 'Marketing',
    notProvided: 'Not provided',
    noMarketing: 'No consent',
    save: 'Save changes',
    reload: 'Reload',
    loading: 'Loading bookings...',
    empty: 'No bookings yet',
    error: 'Could not load bookings.',
    saved: 'Changes saved',
    statuses: {
      submitted: 'New',
      confirmed: 'Confirmed',
      completed: 'Completed',
      cancelled: 'Cancelled',
      no_show: 'No-show',
      converted: 'Converted',
    },
    experiences: {
      none: 'No',
      lt1: 'Less than 1 year',
      '1-2': '1–2 years',
      gt2: 'More than 2 years',
    },
    languages: { ru: 'Russian', ua: 'Ukrainian', en: 'English' },
  },
  ua: {
    new: 'Нові',
    confirmed: 'Підтверджені',
    today: 'Сьогодні',
    converted: 'Конвертовані',
    status: 'Статус',
    date: 'Дата',
    language: 'Мова',
    recommendation: 'Рекомендація',
    all: 'Усі',
    search: 'Пошук за батьками, дитиною або email',
    child: 'Дитина',
    parent: 'Батьки',
    age: 'Вік',
    time: 'Час',
    created: 'Створено',
    details: 'Деталі заявки',
    select: 'Оберіть заявку зі списку',
    parentBlock: 'Батьки',
    childBlock: 'Дитина',
    assessment: 'Оцінка',
    lesson: 'Пробний урок',
    consents: 'Згоди',
    actions: 'Дії адміністратора',
    phone: 'Телефон',
    grade: 'Клас',
    experience: 'Досвід англійської',
    notes: 'Нотатки батьків',
    score: 'Внутрішній бал',
    correctAnswers: 'Правильні відповіді',
    percentage: 'Відсоток',
    preliminaryLevel: 'Попередній рівень англійської',
    recommendedGroup: 'Рекомендована група',
    ageGroup: 'Вікова група',
    testVersion: 'Версія тесту',
    teacherLevel: 'Рівень після уроку',
    teacherDirection: 'Напрям після уроку',
    internalNotes: 'Внутрішні нотатки',
    lessonUrlLabel: 'Посилання на урок (Google Meet)',
    lessonUrlHint: 'Обовʼязкове для підтвердження. Буде надіслане батькам і викладачу.',
    confirmSend: 'Підтвердити і надіслати',
    lessonUrlInvalid: 'Введіть посилання Google Meet виду https://meet.google.com/...',
    confirmBlocked: {
      saving: 'Збереження вже виконується.',
      closed_status: 'Цю заявку не можна підтвердити повторно, бо вона вже скасована, завершена, позначена як no-show або конвертована.',
      missing_date: 'Вкажіть дату пробного уроку.',
      invalid_date: 'Вкажіть дату у форматі YYYY-MM-DD.',
      missing_time: 'Вкажіть час пробного уроку.',
      invalid_time: 'Вкажіть час у форматі HH:MM.',
      missing_timezone: 'У заявки не вказано часовий пояс.',
      invalid_timezone: 'У заявки вказано некоректний часовий пояс.',
      invalid_lesson_url: 'Введіть посилання Google Meet виду https://meet.google.com/...',
    },
    timezone: 'Часовий пояс',
    privacy: 'Privacy Policy',
    guardian: 'Підтвердження батьків',
    marketing: 'Маркетинг',
    notProvided: 'Не вказано',
    noMarketing: 'Немає згоди',
    save: 'Зберегти зміни',
    reload: 'Оновити',
    loading: 'Завантаження заявок...',
    empty: 'Заявок поки немає',
    error: 'Не вдалося завантажити заявки.',
    saved: 'Зміни збережено',
    statuses: {
      submitted: 'Нова',
      confirmed: 'Підтверджена',
      completed: 'Проведена',
      cancelled: 'Скасована',
      no_show: 'Не прийшли',
      converted: 'Конвертована',
    },
    experiences: {
      none: 'Ні',
      lt1: 'Менше 1 року',
      '1-2': '1–2 роки',
      gt2: 'Більше 2 років',
    },
    languages: { ru: 'Російська', ua: 'Українська', en: 'English' },
  },
};

function todayIso() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kiev', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

function timeLabel(value: string) {
  return value.slice(0, 5);
}

function dateLabel(value: string, lang: Lang) {
  const locale = lang === 'en' ? 'en-GB' : lang === 'ua' ? 'uk-UA' : 'ru-RU';
  return new Date(`${value}T12:00:00`).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function timestampLabel(value: string, lang: Lang) {
  const locale = lang === 'en' ? 'en-GB' : lang === 'ua' ? 'uk-UA' : 'ru-RU';
  return new Date(value).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
}

const workspaceCopy = {
  ru: { requests: 'Заявки', shown: 'Показано', reset: 'Сбросить', profile: 'Анкета', history: 'История', close: 'Закрыть заявку', noMatches: 'Ничего не найдено', tryFilters: 'Попробуйте изменить поиск или фильтры.', choose: 'Откройте заявку, чтобы назначить урок и посмотреть анкету.', result: 'Результат теста', afterLesson: 'После урока', status: 'Статус заявки', savedAt: 'Заявка создана', details: 'Подробнее о тесте', years: 'лет' },
  ua: { requests: 'Заявки', shown: 'Показано', reset: 'Скинути', profile: 'Анкета', history: 'Історія', close: 'Закрити заявку', noMatches: 'Нічого не знайдено', tryFilters: 'Спробуйте змінити пошук або фільтри.', choose: 'Відкрийте заявку, щоб призначити урок і переглянути анкету.', result: 'Результат тесту', afterLesson: 'Після уроку', status: 'Статус заявки', savedAt: 'Заявку створено', details: 'Докладніше про тест', years: 'років' },
  en: { requests: 'Requests', shown: 'Showing', reset: 'Reset', profile: 'Profile', history: 'History', close: 'Close request', noMatches: 'No matches', tryFilters: 'Try changing your search or filters.', choose: 'Open a request to schedule a lesson and view the profile.', result: 'Test result', afterLesson: 'After the lesson', status: 'Request status', savedAt: 'Request created', details: 'More test details', years: 'years' },
};

function DetailRow({ label, value }: { label: string; value: string | number | null }) {
  return <div className="trial-admin__detail-row"><dt>{label}</dt><dd>{value ?? '—'}</dd></div>;
}

function StatusBadge({ status, label }: { status: TrialBookingStatus; label: string }) {
  return <span className="trial-admin__badge" data-status={status}>{label}</span>;
}

function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: Array<{ value: string; label: string }> }) {
  return <Select value={value} onValueChange={onChange}>
    <SelectTrigger aria-label={label} className="trial-admin__picker"><SelectValue /></SelectTrigger>
    <SelectContent className="trial-admin-menu" position="popper" sideOffset={6} collisionPadding={16}>
      {options.map(option => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
    </SelectContent>
  </Select>;
}

export default function TrialLessonsAdmin({ lang }: { lang: Lang }) {
  const labels = copy[lang];
  const ui = workspaceCopy[lang];
  const reducedMotion = useReducedMotion();
  const readerRef = useRef<HTMLElement>(null);
  const [tab, setTab] = useState<'lesson' | 'profile' | 'history'>('lesson');
  const [bookings, setBookings] = useState<TrialBookingRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [filters, setFilters] = useState<FilterState>({
    status: 'all',
    date: '',
    language: 'all',
    recommendation: 'all',
    search: '',
  });
  const [draft, setDraft] = useState<TrialBookingUpdate>({});

  const filtered = useMemo(() => {
    const search = filters.search.trim().toLowerCase();
    return bookings.filter(booking => {
      const matchesSearch = !search
        || booking.parent_name.toLowerCase().includes(search)
        || booking.child_name.toLowerCase().includes(search)
        || booking.parent_email.toLowerCase().includes(search);
      return matchesSearch
        && (filters.status === 'all' || booking.status === filters.status)
        && (!filters.date || booking.selected_date === filters.date)
        && (filters.language === 'all' || booking.preferred_language === filters.language)
        && (filters.recommendation === 'all' || booking.preliminary_recommendation === filters.recommendation);
    });
  }, [bookings, filters]);


  const selected = selectedId === '' ? undefined : filtered.find(booking => booking.id === selectedId) || filtered[0];
  const hasFilters = Object.entries(filters).some(([key, value]) => key === 'search' || key === 'date' ? Boolean(value) : value !== 'all');
  const resetFilters = () => setFilters({ status: 'all', date: '', language: 'all', recommendation: 'all', search: '' });
  const selectBooking = (id: string) => {
    setSelectedId(id);
    setMessage('');
    setError('');
    if (window.matchMedia('(max-width: 900px)').matches) {
      window.requestAnimationFrame(() => readerRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' }));
    }
  };
  const confirmationState = selected
    ? getTrialConfirmationState({
        status: selected.status,
        selectedDate: draft.selected_date,
        selectedTime: draft.selected_time,
        timezone: selected.timezone,
        lessonUrl: draft.lesson_url,
        saving,
      })
    : { enabled: false, reason: null };
  const confirmationBlockMessage = confirmationState.reason
    ? labels.confirmBlocked[confirmationState.reason as TrialConfirmationBlockReason]
    : '';

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const rows = await loadTrialBookings();
      setBookings(rows);
      setSelectedId(current => current === null ? rows[0]?.id || null : current);
    } catch {
      setError(labels.error);
    } finally {
      setLoading(false);
    }
  }, [labels.error]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!selected) return;
    setDraft({
      selected_date: selected.selected_date,
      selected_time: timeLabel(selected.selected_time),
      teacher_confirmed_level: selected.teacher_confirmed_level || '',
      teacher_confirmed_direction: selected.teacher_confirmed_direction || '',
      lesson_url: selected.lesson_url || '',
      internal_notes: selected.internal_notes || '',
    });
  }, [selected]);


  const stats = useMemo(() => ({
    new: bookings.filter(booking => booking.status === 'submitted').length,
    confirmed: bookings.filter(booking => booking.status === 'confirmed').length,
    today: bookings.filter(booking => booking.selected_date === todayIso()).length,
    converted: bookings.filter(booking => booking.status === 'converted').length,
  }), [bookings]);

  const replaceBooking = (updated: TrialBookingRecord) => {
    setBookings(current => current.map(booking => booking.id === updated.id ? updated : booking));
    setMessage(labels.saved);
    window.setTimeout(() => setMessage(''), 2400);
  };

  const savePatch = async (patch: TrialBookingUpdate) => {
    if (!selected) return;
    setSaving(true);
    setError('');
    try {
      const updated = await updateTrialBooking(selected.id, patch);
      replaceBooking(updated);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : labels.error);
    } finally {
      setSaving(false);
    }
  };

  const saveDraft = () => {
    void savePatch({
      selected_date: draft.selected_date,
      selected_time: draft.selected_time,
      teacher_confirmed_level: draft.teacher_confirmed_level || null,
      teacher_confirmed_direction: draft.teacher_confirmed_direction || null,
      internal_notes: draft.internal_notes || null,
      ...(draft.lesson_url ? { lesson_url: draft.lesson_url } : {}),
    });
  };

  const confirmWithLink = async () => {
    if (!selected) return;
    if (!confirmationState.enabled) {
      setError(confirmationBlockMessage || labels.lessonUrlInvalid);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const updated = await confirmTrialLesson(selected.id, String(draft.lesson_url), {
        selected_date: draft.selected_date,
        selected_time: draft.selected_time,
      });
      replaceBooking(updated);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : labels.error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div className="trial-admin" initial={reducedMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <div className="trial-admin__overview">
        <div className="trial-admin__stats">
          {[
            { label: labels.new, value: stats.new, icon: UserRound, tone: 'violet', active: filters.status === 'submitted', onClick: () => setFilters(current => ({ ...current, status: current.status === 'submitted' ? 'all' : 'submitted' })) },
            { label: labels.confirmed, value: stats.confirmed, icon: CheckCircle2, tone: 'mint', active: filters.status === 'confirmed', onClick: () => setFilters(current => ({ ...current, status: current.status === 'confirmed' ? 'all' : 'confirmed' })) },
            { label: labels.today, value: stats.today, icon: CalendarDays, tone: 'peach', active: filters.date === todayIso(), onClick: () => setFilters(current => ({ ...current, date: current.date === todayIso() ? '' : todayIso() })) },
            { label: labels.converted, value: stats.converted, icon: GraduationCap, tone: 'blue', active: filters.status === 'converted', onClick: () => setFilters(current => ({ ...current, status: current.status === 'converted' ? 'all' : 'converted' })) },
          ].map(({ label, value, icon: Icon, tone, active, onClick }) => (
            <button key={tone} type="button" className="trial-admin__stat" data-tone={tone} aria-pressed={active} onClick={onClick}>
              <span className="trial-admin__stat-icon"><Icon size={20} aria-hidden="true" /></span>
              <span><span className="trial-admin__stat-label">{label}</span><strong>{value}</strong></span>
            </button>
          ))}
        </div>
      </div>

      <div className="trial-admin__toolbar">
        <label className="trial-admin__search">
          <Search size={18} aria-hidden="true" />
          <input type="search" value={filters.search} onChange={event => setFilters(current => ({ ...current, search: event.target.value }))} placeholder={labels.search} aria-label={labels.search} />
        </label>
        <button type="button" onClick={() => void load()} disabled={loading || saving} className="trial-admin__button trial-admin__button--quiet">
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} aria-hidden="true" />{labels.reload}
        </button>
      </div>
      <div className="trial-admin__filters" role="group" aria-label={lang === 'en' ? 'Request filters' : lang === 'ua' ? 'Фільтри заявок' : 'Фильтры заявок'}>
        <FilterSelect label={labels.status} value={filters.status} onChange={value => setFilters(current => ({ ...current, status: value as FilterState['status'] }))} options={[{ value: 'all', label: `${labels.status}: ${labels.all}` }, ...statuses.map(status => ({ value: status, label: labels.statuses[status] }))]} />
        <DatePicker id="trial-filter-date" label={labels.date} value={filters.date} lang={lang} className="trial-admin__picker trial-admin__date-time-trigger" popoverClassName="admin-schedule admin-schedule-picker-popup" compact onChange={date => setFilters(current => ({ ...current, date }))} />
        <FilterSelect label={labels.language} value={filters.language} onChange={value => setFilters(current => ({ ...current, language: value as FilterState['language'] }))} options={[{ value: 'all', label: `${labels.language}: ${labels.all}` }, ...(['ru', 'ua', 'en'] as const).map(value => ({ value, label: labels.languages[value] }))]} />
        <FilterSelect label={labels.recommendation} value={filters.recommendation} onChange={value => setFilters(current => ({ ...current, recommendation: value as FilterState['recommendation'] }))} options={[{ value: 'all', label: `${labels.recommendation}: ${labels.all}` }, ...recommendations.map(value => ({ value, label: value }))]} />
      </div>

      {message && <div role="status" className="trial-admin__feedback trial-admin__feedback--success"><CheckCircle2 size={17} aria-hidden="true" />{message}</div>}
      {error && <div role="alert" className="trial-admin__feedback trial-admin__feedback--error"><XCircle size={17} aria-hidden="true" />{error}</div>}

      <div className="trial-admin__layout">
        <section className="trial-admin__list-panel" aria-label={ui.requests}>
          <div className="trial-admin__list-heading"><h3>{ui.requests}<span>{filtered.length}</span></h3>{hasFilters && <button type="button" className="trial-admin__reset" onClick={resetFilters}><X size={13} aria-hidden="true" />{ui.reset}</button>}</div>
          <div className="trial-admin__list" aria-busy={loading}>
            {loading ? <div className="trial-admin__empty" role="status"><Loader2 size={24} className="animate-spin" aria-hidden="true" /><p>{labels.loading}</p></div>
              : !filtered.length ? <div className="trial-admin__empty"><Search size={28} aria-hidden="true" /><h4>{hasFilters ? ui.noMatches : labels.empty}</h4>{hasFilters && <><p>{ui.tryFilters}</p><button type="button" className="trial-admin__button trial-admin__button--quiet" onClick={resetFilters}>{ui.reset}</button></>}</div>
              : filtered.map(booking => <button type="button" key={booking.id} className="trial-admin__request" disabled={saving} aria-pressed={selected?.id === booking.id} onClick={() => selectBooking(booking.id)}>
                <span className="trial-admin__request-top"><UserPortrait name={booking.child_name} size={44} /><span className="trial-admin__identity"><strong>{booking.child_name}</strong><span>{labels.age}: {booking.child_age} · {booking.preliminary_recommendation}</span></span><ChevronRight size={16} aria-hidden="true" /></span>
                <span className="trial-admin__parent"><span>{booking.parent_name}</span><small>{booking.parent_email}</small></span>
                <span className="trial-admin__request-bottom"><span><CalendarDays size={13} aria-hidden="true" /><time dateTime={booking.selected_date}>{dateLabel(booking.selected_date, lang)}</time><b>{timeLabel(booking.selected_time)}</b></span><StatusBadge status={booking.status} label={labels.statuses[booking.status]} /></span>
              </button>)}
          </div>
          <div className="trial-admin__list-footer">{ui.shown} {filtered.length} / {bookings.length}</div>
        </section>

        <section ref={readerRef} className="trial-admin__reader" aria-label={labels.details}>
          {!selected ? <div className="trial-admin__empty trial-admin__empty--reader"><span className="trial-admin__empty-icon"><ClipboardList size={30} aria-hidden="true" /></span><h3>{labels.select}</h3><p>{ui.choose}</p></div> : <div key={selected.id} className="trial-admin__reader-content">
            <header className="trial-admin__profile-header">
              <UserPortrait name={selected.child_name} size={64} />
              <div className="trial-admin__profile-title"><span className="trial-admin__eyebrow">{labels.details}</span><h3>{selected.child_name}</h3><p>{labels.age}: {selected.child_age} · {selected.preliminary_recommendation}</p></div>
              <div className="trial-admin__profile-actions"><StatusBadge status={selected.status} label={labels.statuses[selected.status]} /><button type="button" disabled={saving} aria-label={ui.close} className="trial-admin__icon-button" onClick={() => setSelectedId('')}><X size={18} aria-hidden="true" /></button></div>
            </header>
            <div className="trial-admin__tabs" role="tablist" aria-label={labels.details}>
              {([{ id: 'lesson', label: labels.lesson, icon: CalendarDays }, { id: 'profile', label: ui.profile, icon: Users }, { id: 'history', label: ui.history, icon: BellRing }] as const).map(({ id, label, icon: Icon }, index) => <button key={id} type="button" role="tab" id={`trial-tab-${id}`} aria-controls={`trial-panel-${id}`} aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)} onKeyDown={event => {
                const tabs = ['lesson', 'profile', 'history'] as const;
                const next = event.key === 'ArrowRight' ? (index + 1) % 3 : event.key === 'ArrowLeft' ? (index + 2) % 3 : event.key === 'Home' ? 0 : event.key === 'End' ? 2 : -1;
                if (next !== -1) { event.preventDefault(); setTab(tabs[next]); document.getElementById(`trial-tab-${tabs[next]}`)?.focus(); }
              }}><Icon size={16} aria-hidden="true" />{label}</button>)}
            </div>

            <div key={tab} role="tabpanel" id={`trial-panel-${tab}`} aria-labelledby={`trial-tab-${tab}`} className="trial-admin__tab-panel">
              {tab === 'lesson' && <>
                <section className="trial-admin__section">
                  <div className="trial-admin__section-heading"><h4><CalendarDays size={17} aria-hidden="true" />{labels.lesson}</h4><span className="trial-admin__timezone"><Globe2 size={13} aria-hidden="true" />{selected.timezone}</span></div>
                  <div className="trial-admin__field-grid">
                    <div className="trial-admin__field"><label htmlFor="trial-lesson-date">{labels.date}</label><DatePicker id="trial-lesson-date" label={labels.date} value={draft.selected_date || ''} lang={lang} className="trial-admin__picker trial-admin__date-time-trigger" popoverClassName="admin-schedule admin-schedule-picker-popup" compact clearable={false} disabled={saving} onChange={date => setDraft(current => ({ ...current, selected_date: date }))} /></div>
                    <div className="trial-admin__field"><label htmlFor="trial-lesson-time">{labels.time}</label><ConferenceTime id="trial-lesson-time" label={labels.time} value={draft.selected_time || ''} lang={lang} triggerClassName="trial-admin__picker trial-admin__date-time-trigger" popoverClassName="admin-schedule admin-schedule-picker-popup" optionsClassName="admin-schedule-options admin-schedule-time-options" disabled={saving} onChange={time => setDraft(current => ({ ...current, selected_time: time }))} /></div>
                  </div>
                  <div className="trial-admin__field"><label htmlFor="trial-lesson-url">{labels.lessonUrlLabel}</label><input id="trial-lesson-url" type="url" value={draft.lesson_url || ''} disabled={saving} onChange={event => setDraft(current => ({ ...current, lesson_url: event.target.value }))} placeholder="https://meet.google.com/xxx-xxxx-xxx" aria-describedby="trial-link-hint" className="trial-admin__input" /><p id="trial-link-hint" className="trial-admin__hint">{labels.lessonUrlHint}</p></div>
                  {confirmationBlockMessage && confirmationState.reason !== 'saving' && <p className="trial-admin__hint" id="trial-confirm-hint">{confirmationBlockMessage}</p>}
                  <button type="button" onClick={() => void confirmWithLink()} disabled={!confirmationState.enabled} aria-describedby={confirmationBlockMessage && confirmationState.reason !== 'saving' ? 'trial-confirm-hint' : undefined} className="trial-admin__button trial-admin__button--confirm">{saving ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <CheckCircle2 size={17} aria-hidden="true" />}{labels.confirmSend}</button>
                </section>

                <section className="trial-admin__section">
                  <div className="trial-admin__section-heading"><h4><GraduationCap size={18} aria-hidden="true" />{ui.result}</h4></div>
                  <div className="trial-admin__assessment">
                    <div><span>{labels.preliminaryLevel}</span><strong>{selected.english_level || '—'}</strong></div>
                    <div><span>{labels.correctAnswers}</span><strong>{selected.correct_answers == null || selected.total_questions == null ? '—' : `${selected.correct_answers} / ${selected.total_questions}`}</strong></div>
                    <div><span>{labels.recommendedGroup}</span><strong>{selected.recommended_group || selected.preliminary_recommendation}</strong></div>
                  </div>
                  {selected.percentage != null && <div className="trial-admin__progress"><div role="progressbar" aria-label={labels.percentage} aria-valuenow={selected.percentage} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${Math.min(100, Math.max(0, selected.percentage))}%` }} /></div><span>{selected.percentage}%</span></div>}
                  <details className="trial-admin__test-details"><summary>{ui.details}<ChevronRight size={15} aria-hidden="true" /></summary><dl className="trial-admin__detail-grid"><DetailRow label={labels.ageGroup} value={selected.age_group || labels.notProvided} /><DetailRow label={labels.testVersion} value={selected.test_version || labels.notProvided} /><DetailRow label={labels.score} value={selected.assessment_score} /></dl></details>
                  <h5 className="trial-admin__subheading">{ui.afterLesson}</h5>
                  <div className="trial-admin__field-grid">
                    <div className="trial-admin__field"><label htmlFor="trial-teacher-level">{labels.teacherLevel}</label><input id="trial-teacher-level" value={draft.teacher_confirmed_level || ''} disabled={saving} onChange={event => setDraft(current => ({ ...current, teacher_confirmed_level: event.target.value }))} placeholder="—" className="trial-admin__input" /></div>
                    <div className="trial-admin__field"><label htmlFor="trial-teacher-direction">{labels.teacherDirection}</label><input id="trial-teacher-direction" value={draft.teacher_confirmed_direction || ''} disabled={saving} onChange={event => setDraft(current => ({ ...current, teacher_confirmed_direction: event.target.value }))} placeholder="—" className="trial-admin__input" /></div>
                  </div>
                </section>

                <section className="trial-admin__section">
                  <div className="trial-admin__section-heading"><h4><StickyNote size={17} aria-hidden="true" />{labels.actions}</h4></div>
                  <span className="trial-admin__field-label">{ui.status}</span>
                  <div className="trial-admin__statuses" role="group" aria-label={ui.status}>
                    {statuses.map(status => <button type="button" key={status} aria-pressed={selected.status === status} data-status={status} onClick={() => status === 'confirmed' ? void confirmWithLink() : void savePatch({ status })} disabled={saving || selected.status === status || (status === 'confirmed' && !confirmationState.enabled)}>{selected.status === status && <CheckCircle2 size={14} aria-hidden="true" />}{labels.statuses[status]}</button>)}
                  </div>
                  <div className="trial-admin__field"><label htmlFor="trial-internal-notes">{labels.internalNotes}</label><textarea id="trial-internal-notes" value={draft.internal_notes || ''} disabled={saving} onChange={event => setDraft(current => ({ ...current, internal_notes: event.target.value }))} rows={3} placeholder={labels.internalNotes} className="trial-admin__input" /></div>
                </section>
              </>}

              {tab === 'profile' && <>
                <section className="trial-admin__section"><div className="trial-admin__section-heading"><h4><Users size={17} aria-hidden="true" />{labels.parentBlock}</h4></div><dl className="trial-admin__detail-grid"><DetailRow label={labels.parent} value={selected.parent_name} /><DetailRow label="Email" value={selected.parent_email} /><DetailRow label={labels.phone} value={selected.parent_phone || labels.notProvided} /><DetailRow label={labels.language} value={labels.languages[selected.preferred_language]} /></dl></section>
                <section className="trial-admin__section"><div className="trial-admin__section-heading"><h4><UserRound size={17} aria-hidden="true" />{labels.childBlock}</h4></div><dl className="trial-admin__detail-grid"><DetailRow label={labels.child} value={selected.child_name} /><DetailRow label={labels.age} value={selected.child_age} /><DetailRow label={labels.grade} value={selected.school_grade} /><DetailRow label={labels.experience} value={labels.experiences[selected.english_experience]} /></dl><dl className="trial-admin__parent-notes"><DetailRow label={labels.notes} value={selected.parent_notes || labels.notProvided} /></dl></section>
                <section className="trial-admin__section"><div className="trial-admin__section-heading"><h4><CheckCircle2 size={17} aria-hidden="true" />{labels.consents}</h4></div><dl className="trial-admin__detail-grid"><DetailRow label={labels.privacy} value={timestampLabel(selected.privacy_accepted_at, lang)} /><DetailRow label={labels.guardian} value={timestampLabel(selected.guardian_confirmed_at, lang)} /><DetailRow label={labels.marketing} value={selected.marketing_consent_at ? timestampLabel(selected.marketing_consent_at, lang) : labels.noMarketing} /></dl></section>
              </>}
              {tab === 'history' && <><dl className="trial-admin__created"><DetailRow label={ui.savedAt} value={timestampLabel(selected.created_at, lang)} /></dl><TrialNotificationHistory bookingId={selected.id} lang={lang} /></>}
            </div>
            <footer className="trial-admin__save-bar"><span><Clock3 size={14} aria-hidden="true" />{timestampLabel(selected.created_at, lang)}</span><button type="button" onClick={saveDraft} disabled={saving} className="trial-admin__button trial-admin__button--primary">{saving && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}{labels.save}</button></footer>
          </div>}
        </section>
      </div>
    </motion.div>
  );
}
