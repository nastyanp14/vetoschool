import { lessonStatusLabel } from '@/lib/teacherUi';
import { scheduleDate, scheduleLocale } from '@/lib/studentSchedule';
import type { Lang } from '@/lib/i18n';
import type { LessonStatus } from '@/lib/teachers';

export const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const lessonStatuses: LessonStatus[] = [
  'scheduled', 'upcoming', 'ready', 'in_progress', 'completed', 'cancelled', 'rescheduled', 'student_absent', 'teacher_absent',
];

export const adminScheduleCopy = {
  ru: {
    assign: 'Назначить урок', lesson: 'Урок', students: 'Ученики', participants: 'Учитель и участники',
    details: 'Параметры урока', materials: 'Воркбук и материалы', workbook: 'Воркбук', unit: 'Раздел',
    search: 'Поиск по теме, учителю или участнику', allTeachers: 'Все учителя',
    all: 'Все уроки', planned: 'Запланированные', completed: 'Проведённые', otherStatuses: 'Другие статусы',
    searchStudents: 'Имя или email ученика', clearSearch: 'Очистить поиск', recipient: 'Кому назначить',
    when: 'Дата и время', noDate: 'Дата не указана', action: 'Действия', individual: 'Индивидуальный', group: 'Групповой', trial: 'Пробный',
    noLessons: 'Уроков пока нет', noMatches: 'По вашему запросу ничего не найдено', reset: 'Сбросить фильтры',
    previous: 'Предыдущая страница', next: 'Следующая страница', loading: 'Загружаем расписание…', retry: 'Повторить',
    pickStudent: 'Выберите ученика в списке, чтобы открыть его расписание.', blocks: 'Блоки',
    saved: 'Урок сохранён', deleted: 'Урок удалён', selectStudent: 'Выберите ученика', selectGroup: 'Выберите группу',
    upcoming: 'Скоро', ready: 'Готов к началу', in_progress: 'Идёт',
  },
  ua: {
    assign: 'Призначити урок', lesson: 'Урок', students: 'Учні', participants: 'Учитель та учасники',
    details: 'Параметри уроку', materials: 'Воркбук і матеріали', workbook: 'Воркбук', unit: 'Розділ',
    search: 'Пошук за темою, учителем або учасником', allTeachers: 'Усі вчителі',
    all: 'Усі уроки', planned: 'Заплановані', completed: 'Проведені', otherStatuses: 'Інші статуси',
    searchStudents: 'Ім’я або email учня', clearSearch: 'Очистити пошук', recipient: 'Кому призначити',
    when: 'Дата й час', noDate: 'Дату не вказано', action: 'Дії', individual: 'Індивідуальний', group: 'Груповий', trial: 'Пробний',
    noLessons: 'Уроків поки немає', noMatches: 'За вашим запитом нічого не знайдено', reset: 'Скинути фільтри',
    previous: 'Попередня сторінка', next: 'Наступна сторінка', loading: 'Завантажуємо розклад…', retry: 'Повторити',
    pickStudent: 'Оберіть учня зі списку, щоб відкрити його розклад.', blocks: 'Блоки',
    saved: 'Урок збережено', deleted: 'Урок видалено', selectStudent: 'Оберіть учня', selectGroup: 'Оберіть групу',
    upcoming: 'Незабаром', ready: 'Готовий до початку', in_progress: 'Триває',
  },
  en: {
    assign: 'Assign lesson', lesson: 'Lesson', students: 'Students', participants: 'Teacher and participants',
    details: 'Lesson details', materials: 'Workbook and materials', workbook: 'Workbook', unit: 'Unit',
    search: 'Search by topic, teacher or participant', allTeachers: 'All teachers',
    all: 'All lessons', planned: 'Scheduled', completed: 'Completed', otherStatuses: 'Other statuses',
    searchStudents: 'Student name or email', clearSearch: 'Clear search', recipient: 'Assign to',
    when: 'Date and time', noDate: 'Date not set', action: 'Actions', individual: 'Individual', group: 'Group', trial: 'Trial',
    noLessons: 'No lessons yet', noMatches: 'No results found', reset: 'Reset filters',
    previous: 'Previous page', next: 'Next page', loading: 'Loading schedule…', retry: 'Retry',
    pickStudent: 'Select a student from the list to open their schedule.', blocks: 'Blocks',
    saved: 'Lesson saved', deleted: 'Lesson deleted', selectStudent: 'Choose student', selectGroup: 'Choose group',
    upcoming: 'Upcoming', ready: 'Ready', in_progress: 'In progress',
  },
};

export function adminLessonStatus(status: string, lang: Lang) {
  if (status === 'upcoming' || status === 'ready' || status === 'in_progress') return adminScheduleCopy[lang][status];
  return lessonStatusLabel(status, lang);
}

export function adminLessonDate(row: {
  scheduled_date?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  is_conducted?: boolean;
  lesson_status?: string;
}): Date | null {
  const scheduled = scheduleDate(row.scheduled_date);
  if (scheduled) return scheduled;
  const completed = row.is_conducted || row.lesson_status === 'completed';
  for (const value of [row.started_at, completed ? row.completed_at : null]) {
    if (!value) continue;
    const date = new Date(value);
    if (Number.isFinite(date.getTime())) return date;
  }
  return null;
}

export function adminWeekday(day: string, lang: Lang) {
  const index = weekdays.findIndex(value => value.toLowerCase() === day.toLowerCase());
  if (index === -1) return day;
  const text = new Intl.DateTimeFormat(scheduleLocale(lang), { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 10, 2 + index)));
  return text.charAt(0).toLocaleUpperCase(scheduleLocale(lang)) + text.slice(1);
}

export function localScheduleDate() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
}
