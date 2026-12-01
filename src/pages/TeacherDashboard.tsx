import LiveLessonMonitor from '@/components/LiveLessonMonitor';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Eye,
  ExternalLink,
  FilePenLine,
  GraduationCap,
  Lock,
  MonitorPlay,
  PlayCircle,
  Pin,
  PinOff,
  Plus,
  Trash2,
  Clock3,
  LoaderCircle,
  RefreshCw,
  Search,
  Star,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import ConferenceManager from '@/components/meet-management/ConnectedConferenceManager';
import OnlineClassBanner from '@/components/meet/OnlineClassBanner';
import { managerCopy } from '@/components/meet-management/copy';
import TeacherNotifications from '@/components/teacher/TeacherNotifications';
import HomeworkDueDate from '@/components/teacher/HomeworkDueDate';
import TeacherSchedule, { TeacherScheduleLessonCard } from '@/components/teacher/TeacherSchedule';
import TeacherOverviewStats from '@/components/teacher/TeacherOverviewStats';
import TeacherNotificationFeed from '@/components/teacher/TeacherNotificationFeed';
import { isHomeworkResubmission, mergeTeacherNotifications } from '@/lib/teacherNotificationFeed';
import DashboardHeader from '@/components/DashboardHeader';
import { TeacherAvatar } from '@/components/teacher/TeacherAvatar';
import { TeacherAvatarUploader } from '@/components/teacher/TeacherAvatarUploader';
import '@/components/teacher/TeacherProfile.css';
import '@/components/teacher/TeacherNotes.css';
import '@/components/teacher/TeacherHomework.css';
import '@/components/teacher/TeacherLessons.css';
import '@/components/teacher/TeacherLessonWorkspace.css';
import '@/components/teacher/TeacherStudents.css';
import ContentAccessSwitch from '@/components/ContentAccessSwitch';
import '@/components/teacher/TeacherStudentHistory.css';
import '@/components/teacher/TeacherStudentAnalytics.css';
import '@/components/teacher/TeacherGroups.css';
import '@/components/StudentSchedule.css';
import '@/components/teacher/TeacherNextLesson.css';
import * as NoteAlertDialog from '@radix-ui/react-alert-dialog';
import * as StudentGroupSelect from '@radix-ui/react-select';
import { useConferences } from '@/hooks/useConferences';
import { conferenceLink } from '@/components/meet-management/model';
import InteractiveLessonRoom from '@/components/InteractiveLessonRoom';
import { supabase } from '@/integrations/supabase/client';
import { getCurrentUser, logout, type User } from '@/lib/auth';
import { Lang } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import type { TeacherNotification, TeacherSection } from '@/lib/teacherNotificationTypes';
import { listTeacherConferenceAttendance, transitionConferenceRemote, type TeacherConferenceAttendance } from '@/lib/conferences';
import {
  addTeacherNote,
  AttendanceStatus,
  completeTeacherLesson,
  deleteTeacherNote,
  loadTeacherWorkspace,
  loadTeacherNotificationInbox,
  saveHomeworkComment,
  saveTeacherNotificationState,
  TeacherHomework,
  TeacherLesson,
  TeacherLessonAttendance,
  TeacherLessonResult,
  LessonStructureSection,
  TeacherNote,
  TeacherRecord,
  TeacherStudent,
  TeacherWorkspace,
  updateTeacherContentAccess,
  updateTeacherContentDueDate,
  updateTeacherNotePinned,
  updateOwnTeacherProfile,
  updateTeacherLesson,
  setStudentGroupLessonUrl,
} from '@/lib/teachers';
import type { StudentGroup } from '@/lib/teachers';
import { formatLessonMoment, formatTeacherDate, missingValue, teacherDisplayName, teacherLocalizedDisplayName } from '@/lib/teacherUi';
import { resolveFileUrl } from '@/lib/content';
import { homeworkMatchesGroup } from '@/lib/teacherHomeworkGroups';
import { scheduleDate, scheduleLocale, scheduleTime, scheduleWeekday } from '@/lib/studentSchedule';
import { getLessonById } from '@/lib/workbooks';
import type { Lesson as WorkbookLesson } from '@/lib/workbooks';

type TeacherRouteMode = 'root' | 'group' | 'student';
type LessonWorkspaceTab = string;
type NoteType = 'Private' | 'Visible to Admin' | 'Important' | 'Follow-up';

interface LocalNote {
  id: string;
  target: 'Student' | 'Group' | 'Lesson' | 'Admin' | 'Teacher';
  targetId: string;
  type: NoteType;
  text: string;
  attachmentLabel: string;
  pinned?: boolean;
  createdAt: string;
}

interface LessonCompletionDraft {
  summary: string;
  teacherComment: string;
  homeworkBrief: string;
  carryOverToNextLesson: string;
  adminNote: string;
  grades: Record<string, number>;
}

const navItems: Array<{ id: TeacherSection; iconSrc: string; iconSize: string }> = [
  { id: 'dashboard', iconSrc: '/dashboard/menu-icons/overview.png', iconSize: 'h-7 w-7' },
  { id: 'schedule', iconSrc: '/dashboard/menu-icons/schedule.png', iconSize: 'h-7 w-7' },
  { id: 'onlineClass', iconSrc: '/dashboard/meet/camera.png', iconSize: 'h-8 w-8' },
  { id: 'groups', iconSrc: '/dashboard/teacher-nav-groups.png', iconSize: 'h-8 w-8' },
  { id: 'students', iconSrc: '/dashboard/teacher-nav-students.png', iconSize: 'h-8 w-8' },
  { id: 'live', iconSrc: '/dashboard/menu-icons/interactive.png', iconSize: 'h-9 w-9' },
  { id: 'lessons', iconSrc: '/dashboard/lessons-header-books.png', iconSize: 'h-7 w-7' },
  { id: 'homework', iconSrc: '/dashboard/menu-icons/homework.png', iconSize: 'h-7 w-7' },
  { id: 'notes', iconSrc: '/home/sticker-pencil.png', iconSize: 'h-7 w-7' },
  { id: 'notifications', iconSrc: '/dashboard/telegram-feature-bell.png', iconSize: 'h-7 w-7' },
  { id: 'profile', iconSrc: '/auth/register-profile-sticker.png', iconSize: 'h-6 w-6' },
];

const copyByLang = {
  ru: {
    lang: 'ru' as Lang,
    onlineClass: 'Онлайн-класс',
    dashboard: 'Главная',
    schedule: 'Расписание',
    groups: 'Мои группы',
    students: 'Ученики',
    live: 'Live-уроки',
    lessons: 'Уроки',
    homework: 'Проверка работ',
    notes: 'Заметки',
    notifications: 'Уведомления',
    profile: 'Профиль',
    logout: 'Выйти',
    today: 'Сегодня',
    openLesson: 'Открыть урок',
    startLesson: 'Начать урок',
    finishLesson: 'Завершить урок',
    requestChange: 'Запросить изменение',
    lessonsToday: 'Уроки сегодня',
    upcomingLessons: 'Ближайшие уроки',
    homeworkReview: 'Работы на проверке',
    activeStudents: 'Активные ученики',
    noLessons: 'Нет назначенных уроков',
    noLessonsText: 'Когда администратор создаст урок в расписании, он появится здесь. Материалы без расписания находятся в проверке работ.',
    noGroups: 'Нет назначенных групп',
    noGroupsText: 'Администратор пока не назначил вам группы.',
    noHomework: 'Нет работ для проверки',
    noHomeworkText: 'Домашние задания, практики, грамматика, аудирование и unit checkpoint появятся здесь.',
    noNotifications: 'Нет уведомлений',
    save: 'Сохранить',
    saved: 'Сохранено',
    failed: 'Не удалось сохранить изменения',
    attendanceRequired: 'Нужно отметить посещаемость.',
    finishLessonConfirm: 'Завершить урок и сохранить результат?',
    homeworkDueRequired: 'Для проверки у домашнего задания должна быть дата сдачи.',
    emptyNoteError: 'Пустые заметки нельзя сохранять.',
    requestPrepared: 'Запрос подготовлен для администратора',
    requestSent: 'Запрос отправлен администратору',
    teacherWorkspaceLoadFailed: 'Кабинет учителя не загрузился.',
    teacherWorkspaceMissing: 'Профиль учителя ещё не привязан',
    teacherWorkspaceMissingText: 'Попросите администратора привязать ваш аккаунт к профилю учителя.',
    localNoteWarning: 'Заметка сохранена локально. В базу данных сохранить не удалось.',
    scheduleChangeRequest: 'Запрос на изменение расписания',
    teacherWorkspace: 'Рабочее пространство учителя Vetoschool',
    teacherDashboardTitle: 'Панель учителя',
    teacherWorkspaceLine: 'уроки, группы и домашние задания в одном рабочем пространстве',
    groupsCount: 'Группы',
    studentsCount: 'Ученики',
    thisWeek: 'На неделе',
    nextLesson: 'Следующий урок',
    viewSchedule: 'К расписанию',
    openHomework: 'Открыть работы',
    importantNotifications: 'Важные уведомления',
    scheduleDescription: 'Расписание назначает администратор. Учитель может просматривать и открывать назначенные уроки.',
    day: 'День',
    week: 'Неделя',
    calendar: 'Календарь',
    scheduledLessons: 'Запланированные уроки',
    plannedLessons: 'Актуальные уроки',
    conductedLessons: 'Проведённые уроки',
    noConductedLessons: 'Проведённых уроков пока нет.',
    selectedDate: 'Выбранная дата',
    individualLesson: 'Индивидуальный урок',
    individualLessons: 'Индивидуальные',
    groupLesson: 'Групповой урок',
    trialLesson: 'Пробный урок',
    packageLabel: 'Тариф',
    studentsInGroup: 'Ученики группы',
    lessonsOnDate: 'уроков',
    previous: 'Назад',
    next: 'Вперёд',
    groupsDescription: 'Здесь видны только группы, назначенные администратором.',
    groupNotFound: 'Группа не найдена',
    groupNotFoundText: 'Эта группа не назначена вам.',
    openGroupProfile: 'Открыть профиль группы',
    groupSchedule: 'Расписание группы',
    lessonsDescription: 'Назначенные уроки учителя: статус, тема, ученик, курс и время в одном месте.',
    searchLessons: 'Поиск уроков',
    allLessons: 'Все уроки',
    noUpcomingGroupLesson: 'Ближайший урок ещё не запланирован.',
    lessonsFilterEmpty: 'В этой вкладке пока нет уроков.',
    resetLessonFilters: 'Показать все уроки',
    searchStudents: 'Поиск ученика',
    noStudentMatches: 'Ученики не найдены',
    myStudents: 'Ученики',
    studentSearchDescription: 'Быстрый список всех учеников из ваших групп и индивидуальных уроков.',
    allAssignedStudents: 'Все ученики',
    quickProfile: 'Быстрый профиль',
    openAnalytics: 'Открыть аналитику',
    liveLessons: 'Live-уроки',
    liveLessonsDescription: 'Здесь видно, что ребёнок делает в интерактивном уроке прямо сейчас.',
    activeSessions: 'Активные сессии',
    activityLog: 'Журнал действий',
    noLiveSessions: 'Пока никто не проходит интерактивный урок.',
    noLiveEvents: 'Событий пока нет.',
    childHint: 'Подсказка ребёнку',
    childHintPlaceholder: 'Например: попробуй соединить первую карточку с правильным словом',
    sendHint: 'Отправить',
    refresh: 'Обновить',
    liveNeedsDb: 'Live-режим ждёт доступ к таблицам Supabase.',
    materialAccess: 'Доступ к блокам',
    materialAccessDescription: 'Открывайте только нужные блоки на уроке: практика, грамматика, аудирование, домашнее задание и чекпоинты.',
    opened: 'Открыто',
    locked: 'Закрыто',
    openAccess: 'Открыть',
    closeAccess: 'Закрыть',
    close: 'Закрыть',
    openAssignedMaterial: 'Открыть назначенный материал',
    assignedContentPreview: 'Предпросмотр назначенного контента',
    assignedContentText: 'Здесь отображаются только материалы, назначенные администратором. Учитель проводит урок, отмечает посещаемость и фиксирует результат, но не меняет структуру курса.',
    presentation: 'Презентация',
    worksheet: 'Рабочий лист',
    interactiveTask: 'Интерактивное задание',
    interactiveTasks: 'Интерактивные задания',
    homeworkBrief: 'Инструкция к домашнему заданию',
    openContent: 'Открыть',
    theoryContent: 'Теория',
    lessonTaskContent: 'Задание урока',
    practiceContent: 'Практика',
    homeworkContent: 'Домашнее задание',
    grammarContent: 'Грамматика',
    listeningContent: 'Аудирование',
    lessonStructure: 'Структура урока',
    whatCovered: 'Что прошли',
    moveNextLesson: 'Перейти к следующему уроку',
    completeLessonTitle: 'Итог урока',
    completeLessonDescription: 'Сохраните посещаемость, краткий итог и данные для администратора.',
    teacherComment: 'Комментарий учителя',
    carryOver: 'Что перенести на следующий урок',
    readOnlyCompleted: 'Урок завершён. Данные доступны только для просмотра.',
    noAssignedSections: 'Администратор ещё не назначил структуру для этого урока.',
    assignedTasks: 'Назначенные задания',
    noTasksInSection: 'В этом разделе нет отдельных интерактивных заданий.',
    homeworkNote: 'Комментарий к домашнему заданию',
    homeworkInstructionPlaceholder: 'Короткая инструкция к домашнему заданию',
    shortComment: 'Короткий комментарий',
    homeworkDescription: 'Проверяйте домашние задания, практики, грамматику, аудирование и unit checkpoint в одном месте.',
    allGroups: 'Все группы',
    notesDescription: 'Личные рабочие заметки. Без родительского чата и общей ленты школы.',
    attachmentPlaceholder: 'Изображение, документ или ссылка',
    internalNotePlaceholder: 'Внутренняя заметка',
    saveNote: 'Сохранить заметку',
    noNotes: 'Заметок пока нет.',
    pinNote: 'Закрепить заметку',
    deleteNote: 'Удалить',
    deleteNoteConfirm: 'Удалить заметку?',
    pinned: 'Закреплена',
    pinnedNotes: 'Закреплённые',
    recentNotes: 'Последние заметки',
    noteType: 'Тип заметки',
    teacherLanguages: 'Языки преподавания',
    languageUkrainian: 'Украинский',
    languageRussian: 'Русский',
    languageEnglish: 'Английский',
    notificationsDescription: 'Системные уведомления от администраторов и по назначенным данным школы.',
    systemUpdatesEmpty: 'Системные обновления появятся здесь.',
    notificationFeed: 'Лента событий',
    rescheduledTo: 'Перенесено на',
    notificationStudent: 'Ученик',
    notificationGroup: 'Группа',
    notificationCourse: 'Направление',
    read: 'Прочитано',
    markRead: 'Отметить прочитанным',
    open: 'Открыть',
    saving: 'Сохраняем...',
    personalInformation: 'Личная информация',
    firstName: 'Имя',
    lastName: 'Фамилия',
    phone: 'Телефон',
    email: 'Email',
    languages: 'Языки',
    specialization: 'Специализация',
    shortDescription: 'Краткое описание',
    security: 'Безопасность',
    newPassword: 'Новый пароль',
    changePassword: 'Изменить пароль',
    newEmail: 'Новый email',
    changeEmail: 'Изменить email',
    interface: 'Интерфейс',
    theme: 'Тема',
    language: 'Язык',
    attendance: 'Посещаемость',
    course: 'Курс',
    unit: 'Юнит',
    lesson: 'Урок',
    materials: 'Материалы',
    duration: 'Длительность',
    topic: 'Тема',
    format: 'Формат',
    minutesShort: 'мин',
    online: 'Онлайн',
    classroom: 'Класс',
    assignedLessons: 'Назначенные уроки',
    level: 'Уровень',
    student: 'Ученик',
    groupLabel: 'Группа',
    studentAnalytics: 'Аналитика ученика',
    analyticsDescription: 'Данные только для просмотра: посещаемость, уроки, домашние задания и динамика.',
    completedLessonsMetric: 'Завершённые уроки',
    completedHomeworkMetric: 'Выполненные ДЗ',
    averageHomeworkRating: 'Средняя оценка ДЗ',
    averageLessonRating: 'Средняя оценка уроков',
    lastLessonDate: 'Последний урок',
    nextLessonDate: 'Следующий урок',
    lessonHistory: 'История уроков',
    homeworkHistory: 'История домашних заданий',
    homeworkCompletionChart: 'Выполнение ДЗ',
    lessonActivity: 'Активность уроков',
    noHistory: 'Истории пока нет',
    nextLessonTable: 'Следующий урок',
    openWork: 'Открыть работу',
    studentSubmission: 'Работа ученика',
    noStudentSubmission: 'Работа ученика не прикреплена',
    openStudentSubmission: 'Открыть работу ученика',
    attachments: 'Вложения',
    shortFeedback: 'Короткий отзыв',
    result: 'Результат',
    stars: 'Звёзды',
    markDone: 'Готово',
    returnRevision: 'Вернуть на доработку',
    administrator: 'Администратор',
    myself: 'Я',
    scheduleLabel: 'Расписание',
    studentsLabel: 'Ученики',
    currentUnit: 'Текущий юнит',
    currentLesson: 'Текущий урок',
    nextLessonLabel: 'Следующий урок',
    upcoming: 'Ближайшие',
    lessonCancelled: 'Урок отменён',
    lessonRescheduled: 'Урок перенесён',
    homeworkReceived: 'Домашнее задание получено',
    assignedGroup: 'Назначена группа',
    courseFallback: 'Курс',
    materialsList: 'Презентация, рабочий лист, задание, домашняя работа',
    groupTabs: { Overview: 'Обзор', Students: 'Ученики', Schedule: 'Расписание', Notes: 'Заметки' },
    lessonTabs: { Theory: 'Теория', 'Lesson Tasks': 'Задания урока', Practice: 'Практика', Homework: 'Домашнее задание', Grammar: 'Грамматика', Listening: 'Аудирование', 'Unit Checkpoint': 'Unit Checkpoint' },
    noteTypes: { Private: 'Личная', 'Visible to Admin': 'Для администратора', Important: 'Важная', 'Follow-up': 'Нужно вернуться' },
    noteTargets: { Student: 'Ученик', Group: 'Группа', Lesson: 'Урок', Admin: 'Администратор', Teacher: 'Учитель' },
    attendanceOptions: { present: 'Присутствует', absent_unexcused: 'Отсутствует', late: 'Опоздал(а)', technical_issue: 'Техническая проблема' },
    statusLabels: { Upcoming: 'Запланирован', Ready: 'Готов', 'In Progress': 'Идёт урок', Completed: 'Завершён', Cancelled: 'Отменён', Rescheduled: 'Перенесён', Late: 'Просрочено', Reviewed: 'Проверено', 'Revision Requested': 'Доработка', 'Needs Review': 'Нужно проверить', 'Not Submitted': 'Не сдано', Active: 'Активна', 'By Group': 'По группе' },
  },
  ua: {
    lang: 'ua' as Lang,
    onlineClass: 'Онлайн-клас',
    dashboard: 'Головна',
    schedule: 'Розклад',
    groups: 'Мої групи',
    students: 'Учні',
    live: 'Live-уроки',
    lessons: 'Уроки',
    homework: 'Перевірка робіт',
    notes: 'Нотатки',
    notifications: 'Сповіщення',
    profile: 'Профіль',
    logout: 'Вийти',
    today: 'Сьогодні',
    openLesson: 'Відкрити урок',
    startLesson: 'Почати урок',
    finishLesson: 'Завершити урок',
    requestChange: 'Запросити зміну',
    lessonsToday: 'Уроки сьогодні',
    upcomingLessons: 'Найближчі уроки',
    homeworkReview: 'Роботи на перевірці',
    activeStudents: 'Активні учні',
    noLessons: 'Немає призначених уроків',
    noLessonsText: 'Коли адміністратор створить урок у розкладі, він зʼявиться тут. Матеріали без розкладу знаходяться у перевірці робіт.',
    noGroups: 'Немає призначених груп',
    noGroupsText: 'Адміністратор поки не призначив вам групи.',
    noHomework: 'Немає робіт для перевірки',
    noHomeworkText: 'Домашні завдання, практики, граматика, аудіювання та unit checkpoint зʼявляться тут.',
    noNotifications: 'Немає сповіщень',
    save: 'Зберегти',
    saved: 'Збережено',
    failed: 'Не вдалося зберегти зміни',
    attendanceRequired: 'Потрібно відмітити відвідуваність.',
    finishLessonConfirm: 'Завершити урок і зберегти результат?',
    homeworkDueRequired: 'Для перевірки домашнє завдання повинно мати дату здачі.',
    emptyNoteError: 'Порожні нотатки не можна зберігати.',
    requestPrepared: 'Запит підготовлено для адміністратора',
    requestSent: 'Запит надіслано адміністратору',
    teacherWorkspaceLoadFailed: 'Кабінет учителя не завантажився.',
    teacherWorkspaceMissing: 'Профіль учителя ще не привʼязаний',
    teacherWorkspaceMissingText: 'Попросіть адміністратора привʼязати ваш акаунт до профілю вчителя.',
    localNoteWarning: 'Нотатку збережено локально. У базу даних зберегти не вдалося.',
    scheduleChangeRequest: 'Запит на зміну розкладу',
    teacherWorkspace: 'Робочий простір учителя Vetoschool',
    teacherDashboardTitle: 'Панель учителя',
    teacherWorkspaceLine: 'уроки, групи й домашні завдання в одному робочому просторі',
    groupsCount: 'Групи',
    studentsCount: 'Учні',
    thisWeek: 'За тиждень',
    nextLesson: 'Наступний урок',
    viewSchedule: 'До розкладу',
    openHomework: 'Відкрити роботи',
    importantNotifications: 'Важливі сповіщення',
    scheduleDescription: 'Розклад призначає адміністратор. Учитель може переглядати та відкривати призначені уроки.',
    day: 'День',
    week: 'Тиждень',
    calendar: 'Календар',
    scheduledLessons: 'Заплановані уроки',
    plannedLessons: 'Актуальні уроки',
    conductedLessons: 'Проведені уроки',
    noConductedLessons: 'Проведених уроків поки немає.',
    selectedDate: 'Обрана дата',
    individualLesson: 'Індивідуальний урок',
    individualLessons: 'Індивідуальні',
    groupLesson: 'Груповий урок',
    trialLesson: 'Пробний урок',
    packageLabel: 'Тариф',
    studentsInGroup: 'Учні групи',
    lessonsOnDate: 'уроків',
    previous: 'Назад',
    next: 'Вперед',
    groupsDescription: 'Тут видно лише групи, призначені адміністратором.',
    groupNotFound: 'Групу не знайдено',
    groupNotFoundText: 'Цю групу не призначено вам.',
    openGroupProfile: 'Відкрити профіль групи',
    groupSchedule: 'Розклад групи',
    lessonsDescription: 'Призначені уроки вчителя: статус, тема, учень, курс і час в одному місці.',
    searchLessons: 'Пошук уроків',
    allLessons: 'Усі уроки',
    noUpcomingGroupLesson: 'Найближчий урок ще не заплановано.',
    lessonsFilterEmpty: 'У цій вкладці поки немає уроків.',
    resetLessonFilters: 'Показати всі уроки',
    searchStudents: 'Пошук учня',
    noStudentMatches: 'Учнів не знайдено',
    myStudents: 'Учні',
    studentSearchDescription: 'Швидкий список усіх учнів із ваших груп та індивідуальних уроків.',
    allAssignedStudents: 'Усі учні',
    quickProfile: 'Швидкий профіль',
    openAnalytics: 'Відкрити аналітику',
    liveLessons: 'Live-уроки',
    liveLessonsDescription: 'Тут видно, що дитина робить в інтерактивному уроці просто зараз.',
    activeSessions: 'Активні сесії',
    activityLog: 'Журнал дій',
    noLiveSessions: 'Поки ніхто не проходить інтерактивний урок.',
    noLiveEvents: 'Подій поки немає.',
    childHint: 'Підказка дитині',
    childHintPlaceholder: 'Наприклад: спробуй зʼєднати першу картку з правильним словом',
    sendHint: 'Надіслати',
    refresh: 'Оновити',
    liveNeedsDb: 'Live-режим очікує доступ до таблиць Supabase.',
    materialAccess: 'Доступ до блоків',
    materialAccessDescription: 'Відкривайте тільки потрібні блоки на уроці: практика, граматика, аудіювання, домашнє завдання й чекпоінти.',
    opened: 'Відкрито',
    locked: 'Закрито',
    openAccess: 'Відкрити',
    closeAccess: 'Закрити',
    close: 'Закрити',
    openAssignedMaterial: 'Відкрити призначений матеріал',
    assignedContentPreview: 'Перегляд призначеного контенту',
    assignedContentText: 'Тут відображаються лише матеріали, призначені адміністратором. Учитель проводить урок, відмічає відвідуваність і фіксує результат, але не змінює структуру курсу.',
    presentation: 'Презентація',
    worksheet: 'Робочий аркуш',
    interactiveTask: 'Інтерактивне завдання',
    interactiveTasks: 'Інтерактивні завдання',
    homeworkBrief: 'Інструкція до домашнього завдання',
    openContent: 'Відкрити',
    theoryContent: 'Теорія',
    lessonTaskContent: 'Завдання уроку',
    practiceContent: 'Практика',
    homeworkContent: 'Домашнє завдання',
    grammarContent: 'Граматика',
    listeningContent: 'Аудіювання',
    lessonStructure: 'Структура уроку',
    whatCovered: 'Що пройшли',
    moveNextLesson: 'Перейти до наступного уроку',
    completeLessonTitle: 'Підсумок уроку',
    completeLessonDescription: 'Збережіть відвідуваність, короткий підсумок і дані для адміністратора.',
    teacherComment: 'Коментар учителя',
    carryOver: 'Що перенести на наступний урок',
    readOnlyCompleted: 'Урок завершено. Дані доступні лише для перегляду.',
    noAssignedSections: 'Адміністратор ще не призначив структуру для цього уроку.',
    assignedTasks: 'Призначені завдання',
    noTasksInSection: 'У цьому розділі немає окремих інтерактивних завдань.',
    homeworkNote: 'Коментар до домашнього завдання',
    homeworkInstructionPlaceholder: 'Коротка інструкція до домашнього завдання',
    shortComment: 'Короткий коментар',
    homeworkDescription: 'Перевіряйте домашні завдання, практики, граматику, аудіювання та unit checkpoint в одному місці.',
    allGroups: 'Усі групи',
    notesDescription: 'Особисті робочі нотатки. Без батьківського чату й загальної стрічки школи.',
    attachmentPlaceholder: 'Зображення, документ або посилання',
    internalNotePlaceholder: 'Внутрішня нотатка',
    saveNote: 'Зберегти нотатку',
    noNotes: 'Нотаток поки немає.',
    pinNote: 'Закріпити нотатку',
    deleteNote: 'Видалити',
    deleteNoteConfirm: 'Видалити нотатку?',
    pinned: 'Закріплена',
    pinnedNotes: 'Закріплені',
    recentNotes: 'Останні нотатки',
    noteType: 'Тип нотатки',
    teacherLanguages: 'Мови викладання',
    languageUkrainian: 'Українська',
    languageRussian: 'Російська',
    languageEnglish: 'Англійська',
    notificationsDescription: 'Системні сповіщення від адміністраторів і щодо призначених даних школи.',
    systemUpdatesEmpty: 'Системні оновлення зʼявляться тут.',
    notificationFeed: 'Стрічка подій',
    rescheduledTo: 'Перенесено на',
    notificationStudent: 'Учень',
    notificationGroup: 'Група',
    notificationCourse: 'Напрям',
    read: 'Прочитано',
    markRead: 'Позначити прочитаним',
    open: 'Відкрити',
    saving: 'Зберігаємо...',
    personalInformation: 'Особиста інформація',
    firstName: 'Імʼя',
    lastName: 'Прізвище',
    phone: 'Телефон',
    email: 'Email',
    languages: 'Мови',
    specialization: 'Спеціалізація',
    shortDescription: 'Короткий опис',
    security: 'Безпека',
    newPassword: 'Новий пароль',
    changePassword: 'Змінити пароль',
    newEmail: 'Новий email',
    changeEmail: 'Змінити email',
    interface: 'Інтерфейс',
    theme: 'Тема',
    language: 'Мова',
    attendance: 'Відвідуваність',
    course: 'Курс',
    unit: 'Юніт',
    lesson: 'Урок',
    materials: 'Матеріали',
    duration: 'Тривалість',
    topic: 'Тема',
    format: 'Формат',
    minutesShort: 'хв',
    online: 'Онлайн',
    classroom: 'Клас',
    assignedLessons: 'Призначені уроки',
    level: 'Рівень',
    student: 'Учень',
    groupLabel: 'Група',
    studentAnalytics: 'Аналітика учня',
    analyticsDescription: 'Дані лише для перегляду: відвідуваність, уроки, домашні завдання й динаміка.',
    completedLessonsMetric: 'Завершені уроки',
    completedHomeworkMetric: 'Виконані ДЗ',
    averageHomeworkRating: 'Середня оцінка ДЗ',
    averageLessonRating: 'Середня оцінка уроків',
    lastLessonDate: 'Останній урок',
    nextLessonDate: 'Наступний урок',
    lessonHistory: 'Історія уроків',
    homeworkHistory: 'Історія домашніх завдань',
    homeworkCompletionChart: 'Виконання ДЗ',
    lessonActivity: 'Активність уроків',
    noHistory: 'Історії поки немає',
    nextLessonTable: 'Наступний урок',
    openWork: 'Відкрити роботу',
    studentSubmission: 'Робота учня',
    noStudentSubmission: 'Робота учня не прикріплена',
    openStudentSubmission: 'Відкрити роботу учня',
    attachments: 'Вкладення',
    shortFeedback: 'Короткий відгук',
    result: 'Результат',
    stars: 'Зірки',
    markDone: 'Готово',
    returnRevision: 'Повернути на доопрацювання',
    administrator: 'Адміністратор',
    myself: 'Я',
    scheduleLabel: 'Розклад',
    studentsLabel: 'Учні',
    currentUnit: 'Поточний юніт',
    currentLesson: 'Поточний урок',
    nextLessonLabel: 'Наступний урок',
    upcoming: 'Найближчі',
    lessonCancelled: 'Урок скасовано',
    lessonRescheduled: 'Урок перенесено',
    homeworkReceived: 'Домашнє завдання отримано',
    assignedGroup: 'Призначено групу',
    courseFallback: 'Курс',
    materialsList: 'Презентація, робочий аркуш, завдання, домашня робота',
    groupTabs: { Overview: 'Огляд', Students: 'Учні', Schedule: 'Розклад', Notes: 'Нотатки' },
    lessonTabs: { Theory: 'Теорія', 'Lesson Tasks': 'Завдання уроку', Practice: 'Практика', Homework: 'Домашнє завдання', Grammar: 'Граматика', Listening: 'Аудіювання', 'Unit Checkpoint': 'Unit Checkpoint' },
    noteTypes: { Private: 'Особиста', 'Visible to Admin': 'Для адміністратора', Important: 'Важлива', 'Follow-up': 'Повернутися пізніше' },
    noteTargets: { Student: 'Учень', Group: 'Група', Lesson: 'Урок', Admin: 'Адміністратор', Teacher: 'Учитель' },
    attendanceOptions: { present: 'Присутній(я)', absent_unexcused: 'Відсутній(я)', late: 'Запізнився/лась', technical_issue: 'Технічна проблема' },
    statusLabels: { Upcoming: 'Заплановано', Ready: 'Готовий', 'In Progress': 'Урок триває', Completed: 'Завершено', Cancelled: 'Скасовано', Rescheduled: 'Перенесено', Late: 'Прострочено', Reviewed: 'Перевірено', 'Revision Requested': 'Доопрацювання', 'Needs Review': 'Потрібно перевірити', 'Not Submitted': 'Не здано', Active: 'Активна', 'By Group': 'За групою' },
  },
  en: {
    lang: 'en' as Lang,
    onlineClass: 'Online classroom',
    dashboard: 'Dashboard',
    schedule: 'Schedule',
    groups: 'My Groups',
    students: 'Students',
    live: 'Live lessons',
    lessons: 'Lessons',
    homework: 'Work Review',
    notes: 'Teacher Notes',
    notifications: 'Notifications',
    profile: 'Profile',
    logout: 'Logout',
    today: 'Today',
    openLesson: 'Open Lesson',
    startLesson: 'Start Lesson',
    finishLesson: 'Finish Lesson',
    requestChange: 'Request change',
    lessonsToday: 'Lessons Today',
    upcomingLessons: 'Upcoming Lessons',
    homeworkReview: 'Work to Review',
    activeStudents: 'Active Students',
    noLessons: 'No assigned lessons',
    noLessonsText: 'Scheduled lessons created by an administrator will appear here. Materials without schedule stay in Work Review.',
    noGroups: 'No assigned groups',
    noGroupsText: 'An administrator has not assigned groups to you yet.',
    noHomework: 'No work to review',
    noHomeworkText: 'Homework, practice, grammar, listening and unit checkpoint submissions will appear here.',
    noNotifications: 'No notifications',
    save: 'Save',
    saved: 'Saved',
    failed: 'Could not save changes',
    attendanceRequired: 'Attendance is required.',
    finishLessonConfirm: 'Finish lesson and save the short result?',
    homeworkDueRequired: 'Homework needs a due date before review.',
    emptyNoteError: 'Empty notes are not allowed.',
    requestPrepared: 'Request prepared for admin',
    requestSent: 'Request sent to admin',
    teacherWorkspaceLoadFailed: 'Teacher workspace did not load.',
    teacherWorkspaceMissing: 'Teacher profile is not linked yet',
    teacherWorkspaceMissingText: 'Ask an administrator to link your account to a teacher record.',
    localNoteWarning: 'Note saved locally. Database note could not be saved.',
    scheduleChangeRequest: 'Schedule change request',
    teacherWorkspace: 'Vetoschool teacher workspace',
    teacherDashboardTitle: 'Teacher Panel',
    teacherWorkspaceLine: 'lessons, groups and homework in one workspace',
    groupsCount: 'Groups',
    studentsCount: 'Students',
    thisWeek: 'This week',
    nextLesson: 'Next lesson',
    viewSchedule: 'View schedule',
    openHomework: 'Open work',
    importantNotifications: 'Important notifications',
    scheduleDescription: 'Schedule is assigned by administrators. Teachers can view and open their assigned lessons.',
    day: 'Day',
    week: 'Week',
    calendar: 'Calendar',
    scheduledLessons: 'Scheduled lessons',
    plannedLessons: 'Current lessons',
    conductedLessons: 'Completed lessons',
    noConductedLessons: 'No completed lessons yet.',
    selectedDate: 'Selected date',
    individualLesson: 'Individual lesson',
    individualLessons: 'Individual',
    groupLesson: 'Group lesson',
    trialLesson: 'Trial lesson',
    packageLabel: 'Tariff',
    studentsInGroup: 'Group students',
    lessonsOnDate: 'lessons',
    previous: 'Previous',
    next: 'Next',
    groupsDescription: 'Only groups assigned by the administrator are visible here.',
    groupNotFound: 'Group not found',
    groupNotFoundText: 'This group is not assigned to you.',
    openGroupProfile: 'Open group profile',
    groupSchedule: 'Group schedule',
    lessonsDescription: 'Assigned teacher lessons: status, topic, student, course and time in one place.',
    searchLessons: 'Search lessons',
    allLessons: 'All lessons',
    noUpcomingGroupLesson: 'The next lesson has not been scheduled yet.',
    lessonsFilterEmpty: 'There are no lessons in this tab yet.',
    resetLessonFilters: 'Show all lessons',
    searchStudents: 'Search student',
    noStudentMatches: 'No students found',
    myStudents: 'Students',
    studentSearchDescription: 'Fast list of all students from your groups and individual lessons.',
    allAssignedStudents: 'All students',
    quickProfile: 'Quick profile',
    openAnalytics: 'Open analytics',
    liveLessons: 'Live lessons',
    liveLessonsDescription: 'See what a child is doing in an interactive lesson right now.',
    activeSessions: 'Active sessions',
    activityLog: 'Activity log',
    noLiveSessions: 'No one is taking an interactive lesson yet.',
    noLiveEvents: 'No events yet.',
    childHint: 'Hint for the child',
    childHintPlaceholder: 'For example: try matching the first card with the correct word',
    sendHint: 'Send',
    refresh: 'Refresh',
    liveNeedsDb: 'Live mode is waiting for Supabase table access.',
    materialAccess: 'Block access',
    materialAccessDescription: 'Open only the needed lesson blocks: practice, grammar, listening, homework, and checkpoints.',
    opened: 'Opened',
    locked: 'Locked',
    openAccess: 'Open',
    closeAccess: 'Close',
    close: 'Close',
    openAssignedMaterial: 'Open assigned material',
    assignedContentPreview: 'Assigned content preview',
    assignedContentText: 'This workspace shows only materials assigned by the administrator. The teacher can conduct the lesson, mark attendance and record a short result, but cannot edit course structure.',
    presentation: 'Presentation',
    worksheet: 'Worksheet',
    interactiveTask: 'Interactive task',
    interactiveTasks: 'Interactive tasks',
    homeworkBrief: 'Homework brief',
    openContent: 'Open',
    theoryContent: 'Theory',
    lessonTaskContent: 'Lesson task',
    practiceContent: 'Practice',
    homeworkContent: 'Homework',
    grammarContent: 'Grammar',
    listeningContent: 'Listening',
    lessonStructure: 'Lesson structure',
    whatCovered: 'What was covered',
    moveNextLesson: 'Move to next lesson',
    completeLessonTitle: 'Lesson result',
    completeLessonDescription: 'Save attendance, a short result, and admin handoff details.',
    teacherComment: 'Teacher comment',
    carryOver: 'Move to next lesson',
    readOnlyCompleted: 'This lesson is completed. Data is read-only.',
    noAssignedSections: 'The administrator has not assigned a structure for this lesson yet.',
    assignedTasks: 'Assigned tasks',
    noTasksInSection: 'There are no separate interactive tasks in this section.',
    homeworkNote: 'Homework note',
    homeworkInstructionPlaceholder: 'Short homework instruction from assigned lesson',
    shortComment: 'Short comment',
    homeworkDescription: 'Review homework, practice, grammar, listening and unit checkpoint submissions in one place.',
    allGroups: 'All groups',
    notesDescription: 'Simple internal notes. No parent chat, no school-wide activity log.',
    attachmentPlaceholder: 'Image, document or link',
    internalNotePlaceholder: 'Internal note',
    saveNote: 'Save note',
    noNotes: 'No notes yet.',
    pinNote: 'Pin note',
    deleteNote: 'Delete',
    deleteNoteConfirm: 'Delete note?',
    pinned: 'Pinned',
    pinnedNotes: 'Pinned',
    recentNotes: 'Recent notes',
    noteType: 'Note type',
    teacherLanguages: 'Teaching languages',
    languageUkrainian: 'Ukrainian',
    languageRussian: 'Russian',
    languageEnglish: 'English',
    notificationsDescription: 'System notifications from administrators and assigned school data.',
    systemUpdatesEmpty: 'System updates will appear here.',
    notificationFeed: 'Event feed',
    rescheduledTo: 'Rescheduled to',
    notificationStudent: 'Student',
    notificationGroup: 'Group',
    notificationCourse: 'Track',
    read: 'Read',
    markRead: 'Mark read',
    open: 'Open',
    saving: 'Saving...',
    personalInformation: 'Personal information',
    firstName: 'First name',
    lastName: 'Last name',
    phone: 'Phone',
    email: 'Email',
    languages: 'Languages',
    specialization: 'Specialization',
    shortDescription: 'Short description',
    security: 'Security',
    newPassword: 'New password',
    changePassword: 'Change password',
    newEmail: 'New email',
    changeEmail: 'Change email',
    interface: 'Interface',
    theme: 'Theme',
    language: 'Language',
    attendance: 'Attendance',
    course: 'Course',
    unit: 'Unit',
    lesson: 'Lesson',
    materials: 'Materials',
    duration: 'Duration',
    topic: 'Topic',
    format: 'Format',
    minutesShort: 'min',
    online: 'Online',
    classroom: 'Classroom',
    assignedLessons: 'Assigned lessons',
    level: 'Level',
    student: 'Student',
    groupLabel: 'Group',
    studentAnalytics: 'Student analytics',
    analyticsDescription: 'View-only teacher data: attendance, lessons, homework, and progress over time.',
    completedLessonsMetric: 'Completed lessons',
    completedHomeworkMetric: 'Completed homework',
    averageHomeworkRating: 'Average homework rating',
    averageLessonRating: 'Average lesson rating',
    lastLessonDate: 'Last lesson',
    nextLessonDate: 'Next lesson',
    lessonHistory: 'Lesson history',
    homeworkHistory: 'Homework history',
    homeworkCompletionChart: 'Homework completion',
    lessonActivity: 'Lesson activity',
    noHistory: 'No history yet',
    nextLessonTable: 'Next lesson',
    openWork: 'Open work',
    studentSubmission: 'Student work',
    noStudentSubmission: 'Student work is not attached',
    openStudentSubmission: 'Open student work',
    attachments: 'Attachments',
    shortFeedback: 'Short feedback',
    result: 'Result',
    stars: 'Stars',
    markDone: 'Mark done',
    returnRevision: 'Return for revision',
    administrator: 'Administrator',
    myself: 'Myself',
    scheduleLabel: 'Schedule',
    studentsLabel: 'Students',
    currentUnit: 'Current unit',
    currentLesson: 'Current lesson',
    nextLessonLabel: 'Next lesson',
    upcoming: 'Upcoming',
    lessonCancelled: 'Lesson cancelled',
    lessonRescheduled: 'Lesson rescheduled',
    homeworkReceived: 'Homework received',
    assignedGroup: 'Assigned group',
    courseFallback: 'Course',
    materialsList: 'Presentation, worksheet, task, homework',
    groupTabs: { Overview: 'Overview', Students: 'Students', Schedule: 'Schedule', Notes: 'Notes' },
    lessonTabs: { Theory: 'Theory', 'Lesson Tasks': 'Lesson Tasks', Practice: 'Practice', Homework: 'Homework', Grammar: 'Grammar', Listening: 'Listening', 'Unit Checkpoint': 'Unit Checkpoint' },
    noteTypes: { Private: 'Private', 'Visible to Admin': 'For Admin', Important: 'Important', 'Follow-up': 'Follow-up' },
    noteTargets: { Student: 'Student', Group: 'Group', Lesson: 'Lesson', Admin: 'Admin', Teacher: 'Teacher' },
    attendanceOptions: { present: 'Present', absent_unexcused: 'Absent', late: 'Late', technical_issue: 'Technical Issue' },
    statusLabels: { Upcoming: 'Upcoming', Ready: 'Ready', 'In Progress': 'In Progress', Completed: 'Completed', Cancelled: 'Cancelled', Rescheduled: 'Rescheduled', Late: 'Late', Reviewed: 'Reviewed', 'Revision Requested': 'Revision Requested', 'Needs Review': 'Needs Review', 'Not Submitted': 'Not Submitted', Active: 'Active', 'By Group': 'By Group' },
  },
};

type TeacherCopy = (typeof copyByLang)['ru'];
type GroupProfileTab = 'Overview' | 'Students' | 'Schedule' | 'Notes';
type HomeworkFilter = 'Needs Review' | 'Reviewed' | 'Revision Requested' | 'Not Submitted' | 'Late';

function cardClass(extra = '') {
  return `rounded-[26px] border border-white/80 bg-white/75 shadow-[0_14px_40px_rgba(126,87,194,0.07)] backdrop-blur-xl dark-panel-soft ${extra}`;
}

function compactButton(tone: 'purple' | 'pink' | 'blue' | 'green' | 'yellow' | 'red' = 'purple') {
  const tones = {
    purple: 'border-purple-100 bg-white/80 text-purple-700 hover:border-purple-200 hover:bg-purple-50/80',
    pink: 'border-pink-100 bg-white/80 text-pink-600 hover:border-pink-200 hover:bg-pink-50/80',
    blue: 'border-blue-100 bg-white/80 text-blue-600 hover:border-blue-200 hover:bg-blue-50/80',
    green: 'border-emerald-100 bg-white/80 text-emerald-600 hover:border-emerald-200 hover:bg-emerald-50/80',
    yellow: 'border-amber-100 bg-white/80 text-amber-600 hover:border-amber-200 hover:bg-amber-50/80',
    red: 'border-red-100 bg-white/80 text-red-600 hover:border-red-200 hover:bg-red-50/80',
  };
  return `inline-flex items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 font-body text-xs font-900 shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${tones[tone]}`;
}

function dateValue(lesson: TeacherLesson) {
  return new Date(`${lesson.date || new Date().toISOString().slice(0, 10)}T${lesson.time || '00:00'}`).getTime();
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

const startedLessonStorageKey = (lessonId: string) => `vetoschool:teacher-started-at:${lessonId}`;

function saveLocalLessonStart(lessonId: string, startedAt: string) {
  try {
    window.localStorage.setItem(startedLessonStorageKey(lessonId), startedAt);
  } catch {
    // Timer still works in memory when storage is unavailable.
  }
}

function readLocalLessonStart(lessonId: string) {
  try {
    return window.localStorage.getItem(startedLessonStorageKey(lessonId));
  } catch {
    return null;
  }
}

function clearLocalLessonStart(lessonId: string) {
  try {
    window.localStorage.removeItem(startedLessonStorageKey(lessonId));
  } catch {
    // No-op.
  }
}

function withLocalLessonStarts(data: TeacherWorkspace): TeacherWorkspace {
  return {
    ...data,
    lessons: data.lessons.map(lesson => {
      if (lesson.status === 'completed' || lesson.isConducted || lesson.completedAt) return lesson;
      const localStartedAt = readLocalLessonStart(lesson.id);
      if (!localStartedAt) return lesson;
      return { ...lesson, status: 'in_progress', startedAt: lesson.startedAt || localStartedAt };
    }),
  };
}

function lessonStatus(lesson: TeacherLesson) {
  if (lesson.startedAt && lesson.status !== 'completed' && !lesson.isConducted) return 'In Progress';
  if (lesson.status === 'in_progress') return 'In Progress';
  if (lesson.status === 'completed') return 'Completed';
  if (lesson.status === 'cancelled') return 'Cancelled';
  if (lesson.status === 'rescheduled') return 'Rescheduled';
  const diff = dateValue(lesson) - Date.now();
  if (diff <= 15 * 60 * 1000 && diff > -70 * 60 * 1000) return 'Ready';
  return 'Upcoming';
}

function copyMissing(copy: TeacherCopy) {
  return missingValue[copy.lang];
}

function statusLabel(status: string, copy: TeacherCopy) {
  return (copy.statusLabels as Record<string, string>)[status] || status;
}

function groupTabLabel(tab: GroupProfileTab, copy: TeacherCopy) {
  return copy.groupTabs[tab];
}

function noteTypeLabel(type: NoteType, copy: TeacherCopy) {
  return copy.noteTypes[type];
}

function notificationTypeLabel(type: string, copy: TeacherCopy) {
  const map: Record<string, string> = {
    'Lesson cancelled': copy.lessonCancelled,
    'Lesson rescheduled': copy.lessonRescheduled,
    'Homework received': copy.homeworkReceived,
    'Assigned group': copy.assignedGroup,
    'Schedule change request': copy.scheduleChangeRequest,
    'Revision received': ({ ru: 'Работа отправлена повторно', ua: 'Роботу надіслано повторно', en: 'Work resubmitted' })[copy.lang],
    'Interactive test completed': ({ ru: 'Интерактивный тест пройден', ua: 'Інтерактивний тест пройдено', en: 'Interactive test completed' })[copy.lang],
    'Lesson reminder': ({ ru: 'Скоро урок', ua: 'Незабаром урок', en: 'Lesson starts soon' })[copy.lang],
    'Online lesson reminder': ({ ru: 'Скоро онлайн-урок', ua: 'Незабаром онлайн-урок', en: 'Online lesson starts soon' })[copy.lang],
    'Lesson is waiting to start': ({ ru: 'Время урока', ua: 'Час уроку', en: 'Lesson time' })[copy.lang],
    'Waiting for student to join': ({ ru: 'Ожидаем ученика', ua: 'Очікуємо на учня', en: 'Waiting for student' })[copy.lang],
    'Student joined online lesson': ({ ru: 'Ученик подключился', ua: 'Учень підключився', en: 'Student joined' })[copy.lang],
    'Student missed online lesson': ({ ru: 'Ученик не подключился', ua: 'Учень не підключився', en: 'Student did not join' })[copy.lang],
    'Student lesson attendance': ({ ru: 'Посещаемость урока', ua: 'Відвідування уроку', en: 'Lesson attendance' })[copy.lang],
  };
  return map[type] || type;
}

function statusBadge(status: string, copy: TeacherCopy) {
  const tones: Record<string, string> = {
    Upcoming: 'bg-blue-100 text-blue-700',
    Ready: 'bg-pink-100 text-pink-700',
    'In Progress': 'bg-purple-100 text-purple-700',
    Completed: 'bg-green-100 text-green-700',
    Cancelled: 'bg-red-100 text-red-600',
    Rescheduled: 'bg-yellow-100 text-yellow-700',
    Late: 'bg-yellow-100 text-yellow-700',
    Reviewed: 'bg-green-100 text-green-700',
    'Needs Review': 'bg-pink-100 text-pink-700',
    'Not Submitted': 'bg-purple-100 text-purple-700',
    Active: 'bg-green-100 text-green-700',
  };
  return <span className={`rounded-full px-3 py-1 font-body text-xs font-900 ${tones[status] || 'bg-purple-100 text-purple-700'}`}>{statusLabel(status, copy)}</span>;
}

function groupForLesson(workspace: TeacherWorkspace, lesson: TeacherLesson) {
  return workspace.groups.find(group => group.id === lesson.groupId);
}

function studentsForLesson(workspace: TeacherWorkspace, lesson: TeacherLesson) {
  const group = groupForLesson(workspace, lesson);
  if (group) return workspace.students.filter(student => group.studentIds.includes(student.id));
  return workspace.students.filter(student => student.id === lesson.studentId);
}

function lessonTarget(workspace: TeacherWorkspace, lesson: TeacherLesson) {
  const group = groupForLesson(workspace, lesson);
  if (group) return group.name;
  return workspace.students.find(student => student.id === lesson.studentId)?.name || missingValue.en;
}

function homeworkState(item: TeacherHomework): HomeworkFilter {
  if (item.reviewStatus === 'revision_requested') return 'Revision Requested';
  if (item.reviewStatus === 'reviewed') return 'Reviewed';
  if (item.interactiveCompletedAt || item.studentResult === 'Interactive completed' || item.interactiveScorePercent != null) return 'Reviewed';
  if (item.reviewStatus === 'submitted') return 'Needs Review';
  if (item.checkedAt) return 'Reviewed';
  if (item.submittedAt) return 'Needs Review';
  if (item.dueDate && item.dueDate < todayIso()) return 'Late';
  return 'Not Submitted';
}

function courseForStudent(workspace: TeacherWorkspace, studentId: string) {
  const student = workspace.students.find(item => item.id === studentId);
  return student?.course || workspace.groups.find(group => group.studentIds.includes(studentId))?.course || missingValue.en;
}

function groupForStudent(workspace: TeacherWorkspace, studentId: string) {
  return workspace.groups.find(group => group.studentIds.includes(studentId));
}

function langLocale(lang: Lang) {
  return lang === 'ua' ? 'uk-UA' : lang === 'ru' ? 'ru-RU' : 'en-US';
}

function dateFromIso(value: string) {
  return new Date(`${value}T00:00:00`);
}

function isoFromDate(value: Date) {
  const month = `${value.getMonth() + 1}`.padStart(2, '0');
  const day = `${value.getDate()}`.padStart(2, '0');
  return `${value.getFullYear()}-${month}-${day}`;
}

function lessonTypeLabel(lesson: TeacherLesson, copy: TeacherCopy) {
  if (lesson.type === 'group') return copy.groupLesson;
  if (lesson.type === 'trial') return copy.trialLesson;
  return copy.individualLesson;
}

function lessonCourse(workspace: TeacherWorkspace, lesson: TeacherLesson) {
  const group = groupForLesson(workspace, lesson);
  return group?.course || courseForStudent(workspace, lesson.studentId);
}

function lessonUnit(workspace: TeacherWorkspace, lesson: TeacherLesson, copy: TeacherCopy) {
  const group = groupForLesson(workspace, lesson);
  return group?.currentUnit || lesson.lessonNumber || copyMissing(copy);
}

function lessonTopic(lesson: TeacherLesson, copy: TeacherCopy) {
  return lesson.topic || lesson.title || copyMissing(copy);
}

function lessonNumberValue(workspace: TeacherWorkspace, lesson: TeacherLesson, copy: TeacherCopy) {
  const group = groupForLesson(workspace, lesson);
  return lesson.lessonNumber || group?.currentLesson || copyMissing(copy);
}

function lessonDateLabel(lesson: TeacherLesson, copy: TeacherCopy) {
  const date = lesson.date ? dateFromIso(lesson.date) : new Date();
  const weekday = date.toLocaleDateString(langLocale(copy.lang), { weekday: 'long' });
  return `${formatTeacherDate(lesson.date, copy.lang, false)} · ${weekday} · ${lesson.time}`;
}

function studentPlan(student: TeacherStudent, copy: TeacherCopy) {
  return student.level || student.course || copyMissing(copy);
}

const conductedLessonGroups = ['Mini Kids', 'Kids A1', 'Kids Beginners', 'Junior Beginners', 'Junior A1 10–12'];

function conductedLessonGroupLabel(workspace: TeacherWorkspace, lesson: TeacherLesson, copy: TeacherCopy) {
  const group = groupForLesson(workspace, lesson);
  if (!group || lesson.type === 'individual') return copy.individualLessons;
  const source = `${group.name} ${group.course || ''} ${group.level || ''}`.toLowerCase();
  return conductedLessonGroups.find(label => source.includes(label.toLowerCase())) || group.name || group.course || copy.groupLesson;
}

function isActionableLesson(lesson: TeacherLesson) {
  return !['completed', 'cancelled', 'rescheduled'].includes(lesson.status) && dateValue(lesson) >= Date.now();
}

// Display the cabinet immediately, as the student dashboard does. This initial
// view is never used by effects or mutations that require the teacher record.
function initialTeacherView(user: User | null): TeacherWorkspace {
  return {
    teacher: {
      id: '', teacherUserId: user?.id || null, firstName: user?.name || '', lastName: '', email: user?.email || '',
      phone: null, avatarUrl: null, teachingLanguages: [], levels: [], description: null, adminNote: null,
      status: 'active', lastLoginAt: null, inviteEmailSentAt: null, createdAt: user?.createdAt || '', updatedAt: '',
    },
    students: [], groups: [], lessons: [], homeworks: [], grades: [], dictionary: [], notes: [], attendance: [],
    stats: { todayLessons: 0, studentsCount: 0, groupsCount: 0, homeworkToReview: 0, notifications: 0,
      missedLessons: 0, nextLesson: null, lessonsThisWeek: 0, completedLessons: 0, upcomingLessons: 0 },
  };
}

export default function TeacherDashboard({
  lang,
  setLang,
  mode = 'root',
}: {
  lang: Lang;
  setLang?: (lang: Lang) => void;
  mode?: TeacherRouteMode;
}) {
  const copy = copyByLang[lang] || copyByLang.ru;
  const navigate = useNavigate();
  const params = useParams();
  const user = getCurrentUser();
  const [workspace, setWorkspace] = useState<TeacherWorkspace | null>(null);
  const initialView = useMemo(() => initialTeacherView(user), [user]);
  const view = workspace?.teacher ? workspace : initialView;
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [active, setActive] = useState<TeacherSection>('dashboard');
  const [toast, setToast] = useState('');
  const [openLessonId, setOpenLessonId] = useState<string | null>(null);
  const [attendanceDraft, setAttendanceDraft] = useState<Record<string, AttendanceStatus>>({});
  const [lessonTab, setLessonTab] = useState<LessonWorkspaceTab>('Theory');
  const [localNotes, setLocalNotes] = useState<LocalNote[]>([]);
  const [notifications, setNotifications] = useState<TeacherNotification[]>([]);
  const [schoolNotifications, setSchoolNotifications] = useState<TeacherNotification[]>([]);
  const [notificationLoadError, setNotificationLoadError] = useState(false);
  const [focusedHomeworkId, setFocusedHomeworkId] = useState<string | null>(null);
  const [notificationStates, setNotificationStates] = useState<Record<string, { read: boolean; opened: boolean; date?: string }>>({});
  const [conferenceAttendance, setConferenceAttendance] = useState<TeacherConferenceAttendance[]>([]);
  const [notificationNow, setNotificationNow] = useState(Date.now);
  const conferenceData = useConferences({ enabled: !!workspace?.teacher });
  const refreshInFlightRef = useRef<Promise<void> | null>(null);
  const visibleStudentKey = useMemo(
    () => workspace?.students.map(student => student.id).sort().join(',') || '',
    [workspace?.students],
  );

  const refresh = useCallback(() => {
    if (refreshInFlightRef.current) return refreshInFlightRef.current;
    const request = (async () => {
      setLoadError('');
      const data = withLocalLessonStarts(await loadTeacherWorkspace(user?.id));
      setWorkspace(data);
      setLocalNotes(data.notes.map(teacherNoteToLocal));
      if (!data.teacher) {
        setNotifications([]);
        return;
      }
    })().finally(() => {
      refreshInFlightRef.current = null;
    });
    refreshInFlightRef.current = request;
    return request;
  }, [user?.id]);

  useEffect(() => {
    refresh()
      .catch(error => {
        setLoadError(error instanceof Error ? error.message : copy.teacherWorkspaceLoadFailed);
        setWorkspace(null);
      })
      .finally(() => setLoading(false));
  }, [copy.teacherWorkspaceLoadFailed, refresh]);

  useEffect(() => {
    const teacherId = workspace?.teacher?.id;
    setNotificationStates({});
    setSchoolNotifications([]);
    setNotificationLoadError(false);
    if (!teacherId) return;
    let active = true;
    const loadInbox = async () => {
      try {
        const inbox = await loadTeacherNotificationInbox(teacherId);
        if (!active) return;
        setNotificationStates(previous => {
          const next = { ...previous, ...inbox.states };
          for (const [id, state] of Object.entries(previous)) {
            if (next[id]) next[id] = { ...next[id], read: state.read || next[id].read, opened: state.opened || next[id].opened };
          }
          return next;
        });
        setSchoolNotifications(inbox.messages);
        setNotificationLoadError(false);
      } catch {
        if (active) setNotificationLoadError(true);
      }
    };
    void loadInbox();
    const interval = window.setInterval(() => void loadInbox(), 30_000);
    window.addEventListener('focus', loadInbox);
    return () => { active = false; window.clearInterval(interval); window.removeEventListener('focus', loadInbox); };
  }, [workspace?.teacher?.id]);

  useEffect(() => {
    const teacherId = workspace?.teacher?.id;
    if (!teacherId) { setConferenceAttendance([]); return; }
    let active = true;
    const loadAttendance = async () => {
      try {
        const rows = await listTeacherConferenceAttendance();
        if (active) setConferenceAttendance(rows);
      } catch {
        // The attendance RPC is introduced alongside this notification UI; other alerts still work before migration rollout.
      }
    };
    void loadAttendance();
    const interval = window.setInterval(() => void loadAttendance(), 15_000);
    const refreshWhenVisible = () => { if (document.visibilityState === 'visible') void loadAttendance(); };
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [workspace?.teacher?.id]);

  useEffect(() => {
    const update = () => setNotificationNow(Date.now());
    const interval = window.setInterval(update, 15_000);
    window.addEventListener('focus', update);
    return () => { window.clearInterval(interval); window.removeEventListener('focus', update); };
  }, []);

  useEffect(() => {
    if (!workspace) { setNotifications([]); return; }
    const generated = makeNotifications(workspace, notificationStates, conferenceData.rows, conferenceAttendance, notificationNow);
    setNotifications(mergeTeacherNotifications(generated, schoolNotifications, notificationStates));
  }, [workspace, notificationStates, schoolNotifications, conferenceData.rows, conferenceAttendance, notificationNow]);

  useEffect(() => {
    if (!visibleStudentKey) return;
    const visibleStudentList = visibleStudentKey.split(',').filter(Boolean);
    const visibleStudentIds = new Set(visibleStudentList);
    const visibleStudentFilter = `user_id=in.(${visibleStudentList.slice(0, 100).join(',')})`;
    const liveStudentFilter = `student_id=in.(${visibleStudentList.slice(0, 100).join(',')})`;
    const teacherId = workspace?.teacher?.id;
    if (!teacherId) return;
    let refreshTimer = 0;
    const scheduleRefresh = () => {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => void refresh(), 350);
    };
    const channel = supabase
      .channel(`teacher-workspace-${teacherId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'content_items', filter: visibleStudentFilter }, payload => {
        const row = (payload.new || payload.old) as { user_id?: string } | null;
        if (row?.user_id && visibleStudentIds.has(row.user_id)) scheduleRefresh();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lesson_live_sessions', filter: liveStudentFilter }, payload => {
        const row = (payload.new || payload.old) as { student_id?: string; status?: string } | null;
        if (row?.student_id && visibleStudentIds.has(row.student_id) && row.status === 'completed') scheduleRefresh();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'schedules', filter: `teacher_id=eq.${teacherId}` }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'grades', filter: `teacher_id=eq.${teacherId}` }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lesson_attendance', filter: `teacher_id=eq.${teacherId}` }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lesson_results', filter: `teacher_id=eq.${teacherId}` }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'teacher_student_notes', filter: `teacher_id=eq.${teacherId}` }, scheduleRefresh)
      .subscribe();
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearTimeout(refreshTimer);
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      void supabase.removeChannel(channel);
    };
  }, [refresh, visibleStudentKey, workspace?.teacher?.id]);

  useEffect(() => {
    if (mode === 'group') setActive('groups');
    if (mode === 'student') setActive('groups');
  }, [mode, params.groupId, params.studentId]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 2400);
  };

  const visibleGroup = useMemo(() => workspace?.groups.find(group => group.id === params.groupId) || null, [params.groupId, workspace]);
  const visibleStudent = useMemo(() => workspace?.students.find(student => student.id === params.studentId) || null, [params.studentId, workspace]);
  const selectedLesson = useMemo(() => workspace?.lessons.find(lesson => lesson.id === openLessonId) || null, [openLessonId, workspace]);

  const updateLocalLesson = (lessonId: string, patch: Partial<TeacherLesson>) => {
    setWorkspace(prev => prev ? { ...prev, lessons: prev.lessons.map(lesson => lesson.id === lessonId ? { ...lesson, ...patch } : lesson) } : prev);
  };

  const openLesson = (lesson: TeacherLesson) => {
    const students = workspace ? studentsForLesson(workspace, lesson) : [];
    setOpenLessonId(lesson.id);
    setLessonTab(lesson.structure[0]?.id || 'assigned');
    setAttendanceDraft(Object.fromEntries(students.map(student => {
      const existing = workspace?.attendance.find(row => row.lessonId === lesson.id && row.studentId === student.id);
      return [student.id, existing?.status || 'present'];
    })));
  };

  const startLesson = async (lesson: TeacherLesson) => {
    const startedAt = lesson.startedAt || new Date().toISOString();
    saveLocalLessonStart(lesson.id, startedAt);
    updateLocalLesson(lesson.id, { status: 'in_progress', startedAt, completedAt: null });
    openLesson({ ...lesson, status: 'in_progress', startedAt, completedAt: null });
    try {
      await updateTeacherLesson(lesson.id, { status: 'in_progress' });
    } catch (error) {
      console.warn('Could not persist lesson start immediately; it will be saved with the lesson result.', error);
    }
  };

  const finishLesson = async (draft: LessonCompletionDraft) => {
    if (!workspace?.teacher || !selectedLesson) return false;
    if (!Object.keys(attendanceDraft).length) {
      showToast(copy.attendanceRequired);
      return false;
    }
    try {
      const result = await completeTeacherLesson({
        lessonId: selectedLesson.id,
        teacherId: workspace.teacher.id,
        groupId: selectedLesson.groupId,
        attendance: Object.entries(attendanceDraft).map(([studentId, status]) => ({ studentId, status })),
        summary: draft.summary,
        teacherComment: draft.teacherComment,
        homeworkBrief: draft.homeworkBrief,
        carryOverToNextLesson: draft.carryOverToNextLesson,
        adminNote: draft.adminNote,
        startedAt: selectedLesson.startedAt,
        grades: Object.entries(draft.grades).map(([studentId, score]) => ({ studentId, score, category: 'Participation' })),
      });
      clearLocalLessonStart(selectedLesson.id);
      setWorkspace(prev => prev ? {
        ...prev,
        lessons: prev.lessons.map(lesson => lesson.id === selectedLesson.id ? {
          ...lesson,
          status: 'completed',
          isConducted: true,
          startedAt: selectedLesson.startedAt,
          completedAt: new Date().toISOString(),
          comment: draft.teacherComment || null,
          homeworkBrief: draft.homeworkBrief || null,
          carryOverToNextLesson: draft.carryOverToNextLesson || null,
          result,
        } : lesson),
        attendance: mergeAttendance(prev.attendance, selectedLesson.id, workspace.teacher!.id, attendanceDraft, ''),
        stats: { ...prev.stats, completedLessons: prev.stats.completedLessons + (selectedLesson.status === 'completed' ? 0 : 1), upcomingLessons: Math.max(0, prev.stats.upcomingLessons - 1) },
      } : prev);
      showToast(copy.saved);
      return true;
    } catch (error) {
      showToast(error instanceof Error ? error.message : copy.failed);
      return false;
    }
  };

  const saveHomeworkReview = async (homework: TeacherHomework, patch: { teacherComment?: string; resultPercent?: number | null; starRating?: number | null; status?: 'reviewed' | 'revision_requested' }) => {
    try {
      await saveHomeworkComment(homework.id, {
        teacherId: workspace?.teacher?.id,
        teacherComment: patch.teacherComment ?? homework.teacherComment ?? '',
        resultPercent: patch.resultPercent ?? homework.resultPercent,
        starRating: patch.starRating ?? homework.starRating,
        status: patch.status || 'reviewed',
      });
      setWorkspace(prev => prev ? {
        ...prev,
        homeworks: prev.homeworks.map(item => item.id === homework.id ? {
          ...item,
          teacherComment: patch.teacherComment ?? item.teacherComment,
          resultPercent: patch.resultPercent ?? item.resultPercent,
          starRating: patch.starRating ?? item.starRating,
          checkedAt: new Date().toISOString(),
          reviewStatus: patch.status || 'reviewed',
          reviewedByTeacherId: workspace?.teacher?.id || item.reviewedByTeacherId,
          reviewComment: patch.teacherComment ?? item.reviewComment,
          studentResult: patch.status === 'revision_requested' ? 'Revision Requested' : item.studentResult,
        } : item),
      } : prev);
      if (patch.status === 'revision_requested' && workspace?.teacher) {
        const requestedAt = new Date().toISOString();
        const eventKey = `revision-request:${homework.id}:${requestedAt}`;
        const state = { read: true, opened: true, date: requestedAt };
        setNotificationStates(prev => ({ ...prev, [eventKey]: state }));
        await saveTeacherNotificationState({
          teacherId: workspace.teacher.id,
          eventKey,
          type: 'Revision requested',
          title: homework.title,
          body: patch.teacherComment || '',
          date: requestedAt,
          relatedSection: 'homework',
          homeworkId: homework.id,
          studentId: homework.studentId,
          opened: true,
        });
      }
      showToast(copy.saved);
    } catch (error) {
      showToast(error instanceof Error ? error.message : copy.failed);
    }
  };

  const saveHomeworkDueDate = async (homework: TeacherHomework, dueDate: string | null) => {
    try {
      await updateTeacherContentDueDate(homework.id, dueDate);
      setWorkspace(prev => prev ? {
        ...prev,
        homeworks: prev.homeworks.map(item => item.id === homework.id ? { ...item, dueDate } : item),
      } : prev);
      showToast(copy.saved);
    } catch (error) {
      showToast(error instanceof Error ? error.message : copy.failed);
    }
  };

  const toggleContentAccess = async (item: TeacherHomework) => {
    const nextUnlocked = !item.unlocked;
    setWorkspace(prev => prev ? {
      ...prev,
      homeworks: prev.homeworks.map(homework => homework.id === item.id ? { ...homework, unlocked: nextUnlocked } : homework),
    } : prev);
    try {
      await updateTeacherContentAccess(item.id, nextUnlocked);
      showToast(nextUnlocked ? copy.opened : copy.locked);
    } catch (error) {
      setWorkspace(prev => prev ? {
        ...prev,
        homeworks: prev.homeworks.map(homework => homework.id === item.id ? { ...homework, unlocked: item.unlocked } : homework),
      } : prev);
      showToast(error instanceof Error ? error.message : copy.failed);
    }
  };

  const saveNote = async (note: Omit<LocalNote, 'id' | 'createdAt'>) => {
    if (!note.text.trim()) {
      showToast(copy.emptyNoteError);
      return false;
    }
    const fallbackNote = { ...note, id: `note-${Date.now()}`, createdAt: new Date().toISOString() };
    if (workspace?.teacher) {
      try {
        const savedNote = await addTeacherNote({
          teacherId: workspace.teacher.id,
          target: note.target,
          targetId: note.targetId,
          authorId: workspace.teacher.teacherUserId || user?.id || workspace.teacher.id,
          text: note.text,
          noteType: note.type,
          attachmentLabel: note.attachmentLabel,
          pinned: note.pinned,
        });
        setLocalNotes(prev => [teacherNoteToLocal(savedNote), ...prev]);
      } catch {
        setLocalNotes(prev => [fallbackNote, ...prev]);
        showToast(copy.localNoteWarning);
        return true;
      }
    } else {
      setLocalNotes(prev => [fallbackNote, ...prev]);
    }
    showToast(copy.saved);
    return true;
  };

  const toggleNotePin = async (id: string) => {
    const note = localNotes.find(item => item.id === id);
    if (!note) return;
    const nextPinned = !note.pinned;
    setLocalNotes(prev => prev.map(item => item.id === id ? { ...item, pinned: nextPinned } : item));
    if (id.startsWith('note-')) return;
    try {
      await updateTeacherNotePinned(id, nextPinned);
    } catch {
      setLocalNotes(prev => prev.map(item => item.id === id ? { ...item, pinned: note.pinned } : item));
      showToast(copy.localNoteWarning);
    }
  };

  const removeNote = async (id: string) => {
    const note = localNotes.find(item => item.id === id);
    setLocalNotes(prev => prev.filter(item => item.id !== id));
    if (!note || id.startsWith('note-')) return;
    try {
      await deleteTeacherNote(id);
    } catch {
      setLocalNotes(prev => [note, ...prev].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      showToast(copy.localNoteWarning);
    }
  };

  const navigateSection = (section: TeacherSection) => {
    setActive(section);
    if (section !== 'homework') setFocusedHomeworkId(null);
    navigate('/teacher');
  };

  const markNotificationRead = async (notification: TeacherNotification, opened = false) => {
    setNotifications(prev => prev.map(item => item.id === notification.id ? { ...item, read: true } : item));
    setNotificationStates(prev => ({ ...prev, [notification.id]: { ...prev[notification.id], read: true, opened: opened || !!prev[notification.id]?.opened, date: prev[notification.id]?.date || notification.date } }));
    if (!workspace?.teacher) return;
    try {
      await saveTeacherNotificationState({
        teacherId: workspace.teacher.id,
        eventKey: notification.id,
        databaseId: notification.databaseId,
        type: notification.type,
        title: notification.topic || notification.text,
        body: notification.text,
        date: notification.date,
        relatedSection: notification.relatedSection,
        lessonId: notification.lessonId || null,
        homeworkId: notification.homeworkId || null,
        studentId: notification.studentId || null,
        groupId: notification.groupId || null,
        opened,
      });
    } catch (error) {
      showToast(({ ru: 'Не удалось сохранить прочтение. Попробуйте ещё раз.', ua: 'Не вдалося зберегти прочитання. Спробуйте ще раз.', en: 'Could not save read status. Please try again.' })[lang]);
      setNotificationStates(prev => ({ ...prev, [notification.id]: { read: notification.read, opened: false, date: notification.date } }));
    }
  };

  const openTeacherNotification = async (notification: TeacherNotification) => {
    if (notification.homeworkId) { setFocusedHomeworkId(notification.homeworkId); navigateSection('homework'); return; }
    if (notification.groupId && notification.relatedSection === 'groups') { navigate(`/teacher/groups/${notification.groupId}`); return; }
    if (notification.studentId && notification.relatedSection === 'students') { navigate(`/teacher/students/${notification.studentId}`); return; }
    if (notification.conferenceId) {
      const conference = conferenceData.rows.find(row => row.id === notification.conferenceId);
      if (!conference) { navigateSection('onlineClass'); return; }
      if (notification.kind === 'reminder' || conference.status === 'completed') { navigateSection('onlineClass'); return; }
      try {
        if (conference.status === 'scheduled') await transitionConferenceRemote(conference, 'active');
        window.location.assign(conferenceLink(conference));
      } catch (error) {
        showToast(error instanceof Error ? error.message : copy.failed);
        void conferenceData.refresh();
      }
      return;
    }
    if (notification.lessonId) {
      const lesson = workspace?.lessons.find(item => item.id === notification.lessonId);
      if (!lesson) { navigateSection('schedule'); return; }
      const shouldStart = notification.type !== 'Student lesson attendance' && (notification.kind === 'waiting' || notification.kind === 'started' || notification.kind === 'live');
      if (shouldStart && lesson.onlineUrl) {
        window.open(lesson.onlineUrl, '_blank', 'noopener,noreferrer');
        await startLesson(lesson);
        return;
      }
      if (shouldStart) await startLesson(lesson);
      else openLesson(lesson);
      return;
    }
    navigateSection(notification.relatedSection);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  if (!loading && !workspace?.teacher) {
    return (
      <div className="page-bg-admin min-h-screen p-4">
        <div className="mx-auto max-w-2xl pt-16">
          <CompactEmpty icon={GraduationCap} title={loadError ? copy.teacherWorkspaceLoadFailed : copy.teacherWorkspaceMissing} description={loadError || copy.teacherWorkspaceMissingText} />
        </div>
      </div>
    );
  }

  const content = (() => {
    if (!workspace?.teacher) return <DashboardPage workspace={view} copy={copy} onOpenLesson={openLesson} />;
    if (mode === 'group' && visibleGroup) return <GroupProfile groupId={visibleGroup.id} workspace={workspace} localNotes={localNotes} onOpenLesson={openLesson} onSaveNote={saveNote} onBack={() => navigateSection('groups')} copy={copy} />;
    if (mode === 'student' && visibleStudent) return <StudentProfile student={visibleStudent} workspace={workspace} copy={copy} onOpenLesson={openLesson} />;
    if (active === 'onlineClass') return <ConferenceManager lang={lang} role="teacher" />;
    if (active === 'dashboard') return <DashboardPage workspace={workspace} copy={copy} onOpenLesson={openLesson} />;
    if (active === 'schedule') return <SchedulePage workspace={workspace} copy={copy} onOpenLesson={openLesson} onStartLesson={startLesson} />;
    if (active === 'groups') return <GroupsPage workspace={workspace} copy={copy} onOpenGroup={id => navigate(`/teacher/groups/${id}`)} />;
    if (active === 'students') return <StudentSearchDashboard workspace={workspace} copy={copy} onOpenStudent={id => navigate(`/teacher/students/${id}`)} onToggleContentAccess={toggleContentAccess} />;
    if (active === 'live') return <LiveLessonMonitor users={workspace.students} lang={copy.lang} restrictToUsers />;
    if (active === 'lessons') return <LessonsPage workspace={workspace} copy={copy} onOpenLesson={openLesson} onStartLesson={startLesson} />;
    if (active === 'homework') return <HomeworkPage key={focusedHomeworkId || 'all'} focusedHomeworkId={focusedHomeworkId} workspace={workspace} copy={copy} onSaveReview={saveHomeworkReview} onUpdateDueDate={saveHomeworkDueDate} />;
    if (active === 'notes') return <NotesPage workspace={workspace} localNotes={localNotes} copy={copy} onSaveNote={saveNote} onTogglePin={toggleNotePin} onDeleteNote={removeNote} />;
    if (active === 'notifications') return <TeacherNotificationFeed notifications={notifications} lang={lang} loadError={notificationLoadError} onRead={markNotificationRead} onOpen={notification => { void markNotificationRead(notification, true); void openTeacherNotification(notification); }} />;
    if (active === 'profile') return <ProfilePage workspace={workspace} lang={lang} copy={copy} onRefresh={refresh} showToast={showToast} />;
    return null;
  })();

  return (
    <div className="page-bg-admin min-h-screen">
      {toast && <div className="fixed left-1/2 top-4 z-[70] -translate-x-1/2 rounded-full border border-purple-100 bg-white/95 px-5 py-3 font-body text-sm font-900 text-purple-700 shadow-xl backdrop-blur">{toast}</div>}
      <TeacherTopNav
        teacher={view.teacher!}
        lang={lang}
        copy={copy}
        notifications={notifications}
        onLangChange={next => { localStorage.setItem('vetoschool_lang', next); setLang?.(next); }}
        onNotificationRead={markNotificationRead}
        onNotificationOpen={openTeacherNotification}
        onLogout={handleLogout}
      />
      <main className="mx-auto max-w-7xl space-y-4 px-4 py-5">
        <div className="space-y-8">
          {active === 'onlineClass' ? <OnlineClassBanner lang={lang} pageHeading title={managerCopy[lang].teacherTitle} subtitle={managerCopy[lang].teacherSubtitle} /> : <TeacherHero workspace={view} copy={copy} />}
          <TeacherSectionTabs active={active} copy={copy} onNavigate={navigateSection} />
        </div>
        {mode === 'root' && active === 'dashboard' && <TeacherOverviewStats workspace={view} lang={lang} notifications={notifications} onNavigate={navigateSection} onOpenGroup={id => navigate(`/teacher/groups/${id}`)} onOpenStudent={id => navigate(`/teacher/students/${id}`)} />}
        <AnimatePresence mode="wait">
          <motion.div key={`${mode}-${active}-${params.groupId || ''}-${params.studentId || ''}`} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            {content}
          </motion.div>
        </AnimatePresence>
      </main>
      {selectedLesson && workspace && (
        <LessonWorkspace
          workspace={workspace}
          lesson={selectedLesson}
          tab={lessonTab}
          setTab={setLessonTab}
          attendanceDraft={attendanceDraft}
          setAttendanceDraft={setAttendanceDraft}
          onClose={() => setOpenLessonId(null)}
          onFinish={finishLesson}
          copy={copy}
        />
      )}
    </div>
  );
}

function mergeAttendance(existing: TeacherLessonAttendance[], lessonId: string, teacherId: string, attendance: Record<string, AttendanceStatus>, note: string) {
  const rows = [...existing];
  Object.entries(attendance).forEach(([studentId, status]) => {
    const index = rows.findIndex(item => item.lessonId === lessonId && item.studentId === studentId);
    const row: TeacherLessonAttendance = {
      id: index >= 0 ? rows[index].id : `local-${lessonId}-${studentId}`,
      lessonId,
      teacherId,
      studentId,
      status,
      note: note || null,
      createdAt: index >= 0 ? rows[index].createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (index >= 0) rows[index] = row;
    else rows.push(row);
  });
  return rows;
}

function teacherNoteToLocal(note: TeacherNote): LocalNote {
  return {
    id: note.id,
    target: note.targetType,
    targetId: note.targetId || note.studentId || note.teacherId,
    type: note.noteType,
    text: note.text,
    attachmentLabel: note.attachmentLabel,
    pinned: note.pinned,
    createdAt: note.createdAt,
  };
}

function makeNotifications(
  workspace: TeacherWorkspace,
  persisted: Record<string, { read: boolean; opened: boolean; date?: string }>,
  conferences: ReturnType<typeof useConferences>['rows'],
  conferenceAttendance: TeacherConferenceAttendance[],
  now: number,
): TeacherNotification[] {
  const result: TeacherNotification[] = [];
  const studentFor = (studentId?: string | null) => workspace.students.find(student => student.id === studentId);
  const conferenceScheduleIds = new Set(conferences.map(conference => conference.scheduleId).filter((id): id is string => !!id));
  const revisionRequests = new Map<string, number>();
  Object.entries(persisted).forEach(([id, state]) => {
    const match = id.match(/^revision-request:([^:]+):(.+)$/);
    const time = new Date(state.date || match?.[2] || '').getTime();
    if (match && Number.isFinite(time)) revisionRequests.set(match[1], Math.max(revisionRequests.get(match[1]) || 0, time));
  });

  for (const homework of workspace.homeworks) {
    const student = studentFor(homework.studentId);
    const submittedAt = homework.submittedAt ? new Date(homework.submittedAt).getTime() : 0;
    const completedAt = homework.interactiveCompletedAt ? new Date(homework.interactiveCompletedAt).getTime() : 0;
    if (completedAt || homework.studentResult === 'Interactive completed' || homework.interactiveScorePercent != null) {
      const date = completedAt || submittedAt || new Date(homework.dueDate || now).getTime();
      const score = homework.interactiveScorePercent ?? homework.resultPercent;
      result.push({
        id: `interactive-result:${homework.id}:${date}:${score ?? 'done'}`,
        type: 'Interactive test completed', kind: 'grade', text: homework.title,
        date: new Date(date).toISOString(), read: false, relatedSection: 'homework',
        homeworkId: homework.id, studentId: homework.studentId, studentName: student?.name,
        scorePercent: score ?? undefined, rating: homework.starRating ?? undefined,
      });
      continue;
    }
    if (!homework.submittedAt || homework.reviewStatus !== 'submitted') continue;
    const isRevision = isHomeworkResubmission(submittedAt, revisionRequests.get(homework.id));
    result.push({
      id: `work-submitted:${homework.id}:${homework.submittedAt}`,
      type: isRevision ? 'Revision received' : 'Homework received', kind: isRevision ? 'revision' : 'homework',
      text: homework.title, date: homework.submittedAt, read: false, relatedSection: 'homework',
      homeworkId: homework.id, studentId: homework.studentId, studentName: student?.name,
      detail: homework.submittedAttachmentName || undefined,
    });
  }

  for (const lesson of workspace.lessons) {
    const group = groupForLesson(workspace, lesson);
    const students = studentsForLesson(workspace, lesson);
    const studentNames = group ? students.map(student => student.name).join(', ') : students[0]?.name;
    const topic = lesson.topic || lesson.title;
    const base = {
      relatedSection: 'schedule' as TeacherSection,
      lessonId: lesson.id,
      studentId: students[0]?.id,
      groupId: group?.id || lesson.groupId || undefined,
      lessonKind: lesson.type,
      studentName: studentNames,
      groupName: group?.name,
      groupCategory: group ? conductedLessonGroupLabel(workspace, lesson, copyByLang.ru) : undefined,
      topic,
      onlineUrl: lesson.onlineUrl || undefined,
    };
    if (lesson.status === 'cancelled' || lesson.status === 'rescheduled') {
      result.push({ ...base, id: `lesson-${lesson.id}`, type: lesson.status === 'cancelled' ? 'Lesson cancelled' : 'Lesson rescheduled', kind: 'reminder', text: topic, date: lesson.date || new Date(now).toISOString(), read: false });
      continue;
    }
    if (!lesson.date || conferenceScheduleIds.has(lesson.id)) continue;
    const startsAt = new Date(`${lesson.date}T${lesson.time || '00:00'}`).getTime();
    if (!Number.isFinite(startsAt)) continue;
    const endsAt = startsAt + (lesson.durationMinutes || 60) * 60_000;
    if (['completed', 'student_absent', 'teacher_absent'].includes(lesson.status) || lesson.isConducted || now > endsAt) continue;
    if (startsAt - now > 30 * 60_000) continue;
    const kind: TeacherNotification['kind'] = now >= startsAt ? 'waiting' : 'reminder';
    result.push({
      ...base,
      id: `${kind}:schedule:${lesson.id}:${startsAt}`,
      type: kind === 'reminder' ? 'Lesson reminder' : 'Lesson is waiting to start',
      kind, text: topic, date: new Date(kind === 'reminder' ? startsAt - 30 * 60_000 : startsAt).toISOString(),
      startsAt, read: false, detail: kind === 'waiting' ? undefined : lesson.room || undefined,
    });
  }

  for (const attendance of workspace.attendance) {
    const lesson = workspace.lessons.find(item => item.id === attendance.lessonId);
    if (!lesson || conferenceScheduleIds.has(lesson.id)) continue;
    const student = studentFor(attendance.studentId);
    const kind: TeacherNotification['kind'] = attendance.status === 'present' || attendance.status === 'late' ? 'completed' : attendance.status === 'technical_issue' ? 'waiting' : 'missed';
    const detail = attendance.status === 'present' ? 'present' : attendance.status === 'late' ? 'late' : attendance.status === 'technical_issue' ? 'connection issue' : 'absent';
    result.push({
      id: `lesson-attendance:${attendance.id}:${attendance.updatedAt}`,
      type: 'Student lesson attendance', kind,
      text: lesson.topic || lesson.title, date: attendance.updatedAt, read: false, relatedSection: 'schedule',
      lessonId: lesson.id, studentId: attendance.studentId, studentName: student?.name, detail,
    });
  }

  for (const conference of conferences) {
    if (conference.status === 'cancelled') continue;
    const startsAt = new Date(`${conference.date}T${conference.time}`).getTime();
    if (!Number.isFinite(startsAt)) continue;
    const conferenceStudents = conferenceAttendance.filter(item => item.conference_id === conference.id);
    if (conference.status === 'scheduled' && startsAt <= now + 30 * 60_000 && startsAt + conference.duration * 60_000 >= now) {
      const kind: TeacherNotification['kind'] = now >= startsAt ? 'waiting' : 'reminder';
      result.push({
        id: `${kind}:conference:${conference.id}:${startsAt}`, type: 'Online lesson reminder', kind,
        text: conference.title, date: new Date(kind === 'reminder' ? startsAt - 30 * 60_000 : startsAt).toISOString(),
        startsAt, read: false, relatedSection: 'onlineClass', conferenceId: conference.id, roomId: conference.roomId,
        studentName: conferenceStudents.map(item => item.student_name).filter(Boolean).join(', ') || undefined,
      });
    }
    if (conference.status === 'active') {
      const liveStudents = conferenceStudents.filter(item => item.connected_now);
      if (liveStudents.length) {
        liveStudents.forEach(student => result.push({
          id: `student-joined:${conference.id}:${student.student_id}:${student.joined_at || startsAt}`,
          type: 'Student joined online lesson', kind: 'live', text: conference.title,
          date: student.joined_at || conference.startedAt || new Date(startsAt).toISOString(), read: false,
          relatedSection: 'onlineClass', conferenceId: conference.id, roomId: conference.roomId,
          studentId: student.student_id, studentName: student.student_name,
        }));
      } else if (startsAt <= now) {
        result.push({
          id: `student-waiting:${conference.id}:${conference.startedAt || startsAt}`, type: 'Waiting for student to join', kind: 'waiting', text: conference.title,
          date: conference.startedAt || new Date(startsAt).toISOString(), read: false,
          relatedSection: 'onlineClass', conferenceId: conference.id, roomId: conference.roomId,
          studentName: conferenceStudents.map(item => item.student_name).filter(Boolean).join(', ') || undefined,
        });
      }
    }
    if (conference.status === 'completed') {
      const endedAt = conference.endedAt || new Date(startsAt + conference.duration * 60_000).toISOString();
      conferenceStudents.forEach(student => {
        const joined = !!student.joined_at && new Date(student.joined_at).getTime() <= new Date(endedAt).getTime();
        result.push({
          id: `student-${joined ? 'attended' : 'missed'}:${conference.id}:${student.student_id}:${endedAt}`,
          type: joined ? 'Student joined online lesson' : 'Student missed online lesson', kind: joined ? 'completed' : 'missed',
          text: conference.title, date: endedAt, read: false, relatedSection: 'onlineClass',
          conferenceId: conference.id, roomId: conference.roomId, studentId: student.student_id,
          studentName: student.student_name, detail: joined ? 'present' : 'absent',
        });
      });
    }
  }

  return result.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

function TeacherTopNav({ teacher, lang, copy, notifications, onLangChange, onNotificationRead, onNotificationOpen, onLogout }: { teacher: TeacherRecord; lang: Lang; copy: TeacherCopy; notifications: TeacherNotification[]; onLangChange: (lang: Lang) => void; onNotificationRead: (notification: TeacherNotification, opened?: boolean) => void | Promise<void>; onNotificationOpen: (notification: TeacherNotification) => void | Promise<void>; onLogout: () => void }) {
  const name = teacherLocalizedDisplayName(teacher, lang);
  return (
    <DashboardHeader
      lang={lang}
      name={name}
      avatar={<TeacherAvatar src={teacher.avatarUrl} name={name} size="sm" />}
      notifications={<TeacherNotifications teacherId={teacher.id} lang={lang} notifications={notifications} onRead={onNotificationRead} onOpen={onNotificationOpen} />}
      onLangChange={onLangChange}
      onLogout={onLogout}
    />
  );
}

function TeacherHero({ workspace, copy }: { workspace: TeacherWorkspace; copy: TeacherCopy }) {
  const { theme } = useTheme();
  const teacher = workspace.teacher!;
  const name = teacherLocalizedDisplayName(teacher, copy.lang);
  return (
    <motion.section initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-3xl bg-[linear-gradient(115deg,#bd8beb_0%,#ae7bdf_46%,#aa79da_100%)] px-6 py-6 text-white dark:bg-[linear-gradient(115deg,#24155c_0%,#1b174f_46%,#21185b_100%)] md:aspect-[4.8/1] md:px-0 md:py-8">
      <img
        src={theme === 'dark' ? '/dashboard/teacher-welcome-banner-dark.png' : '/dashboard/teacher-welcome-banner.png'}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-right md:left-auto md:w-auto md:max-w-none md:object-contain md:[mask-image:linear-gradient(to_right,transparent_0%,black_38%)] md:[-webkit-mask-image:linear-gradient(to_right,transparent_0%,black_38%)]"
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(174,123,223,0.92)_0%,rgba(174,123,223,0.65)_36%,transparent_80%)] dark:bg-[linear-gradient(90deg,rgba(29,21,80,0.94)_0%,rgba(29,21,80,0.7)_36%,transparent_80%)] md:hidden" />
      <div className="relative z-10 flex min-h-[118px] items-center md:absolute md:inset-0 md:min-h-0">
        <div className="w-[65%] min-w-0 md:ml-[4.4%] md:w-[43%]">
          <h1 className="font-display text-3xl font-black leading-tight drop-shadow-[0_2px_5px_rgba(77,35,130,0.25)] md:text-4xl">{copy.teacherDashboardTitle}</h1>
          <p className="mt-2 break-words font-display text-xl font-black leading-snug text-white/95 drop-shadow-[0_2px_5px_rgba(77,35,130,0.25)] md:text-2xl">{name}</p>
        </div>
      </div>
    </motion.section>
  );
}

function TeacherSectionTabs({ active, copy, onNavigate }: { active: TeacherSection; copy: typeof copyByLang.ru; onNavigate: (section: TeacherSection) => void }) {
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = navRef.current;
    const selected = nav?.querySelector<HTMLButtonElement>('[aria-current="page"]');
    if (!nav || !selected) return;
    const navBounds = nav.getBoundingClientRect();
    const selectedBounds = selected.getBoundingClientRect();
    if (selectedBounds.left < navBounds.left) nav.scrollLeft -= navBounds.left - selectedBounds.left;
    else if (selectedBounds.right > navBounds.right) nav.scrollLeft += selectedBounds.right - navBounds.right;
  }, [active, copy]);

  return (
    <nav ref={navRef} aria-label={copy.teacherDashboardTitle} className="teacher-section-tabs mb-2 flex gap-2 overflow-x-auto pb-2" style={{ scrollbarWidth: 'none' }}>
      {navItems.map(item => (
        <button
          key={item.id}
          type="button"
          aria-current={active === item.id ? 'page' : undefined}
          onClick={() => onNavigate(item.id)}
          className={`teacher-section-tab flex flex-shrink-0 items-center ${item.id === 'lessons' ? 'gap-1.5' : ['notes', 'notifications', 'profile'].includes(item.id) ? 'gap-1' : 'gap-2'} whitespace-nowrap rounded-full px-4 py-2.5 font-body text-sm font-600 transition-all duration-300 ${
            active === item.id
              ? 'bg-[#a56be0] text-white shadow-lg shadow-purple-200'
              : 'glass student-dashboard-tab--idle'
          }`}
        >
          <span className="relative h-6 w-6 flex-shrink-0">
            <img src={item.iconSrc} alt="" aria-hidden="true" draggable={false}
              className={`absolute left-1/2 top-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 object-contain drop-shadow-sm ${item.iconSize}`} />
          </span>
          <span>{copy[item.id]}</span>
        </button>
      ))}
    </nav>
  );
}

function DashboardPage({ workspace, copy, onOpenLesson }: { workspace: TeacherWorkspace; copy: typeof copyByLang.ru; onOpenLesson: (lesson: TeacherLesson) => void }) {
  const nextLesson = workspace.stats.nextLesson || workspace.lessons.filter(isActionableLesson).sort((a, b) => dateValue(a) - dateValue(b))[0];
  const lessonDate = scheduleDate(nextLesson?.date);
  const timeLabel = { ru: 'Начало урока', ua: 'Початок уроку', en: 'Lesson starts' }[copy.lang];
  const status = nextLesson ? lessonStatus(nextLesson) : '';
  return (
    <div className="space-y-5">
      {nextLesson ? (
        <section className="student-schedule teacher-next-lesson" aria-labelledby="teacher-next-lesson-title">
          <div className="student-schedule-card" data-next="true" data-state={status === 'In Progress' ? 'live' : 'scheduled'}>
            <div className="student-schedule-date" aria-label={lessonDate ? lessonDate.toLocaleDateString(scheduleLocale(copy.lang), { day: 'numeric', month: 'long', year: 'numeric' }) : formatLessonMoment(nextLesson, copy.lang)}>
              {lessonDate ? <><span>{lessonDate.toLocaleDateString(scheduleLocale(copy.lang), { month: 'short' }).replace(/\.$/, '')}</span><strong>{lessonDate.getDate()}</strong><small>{lessonDate.getFullYear()}</small></> : <CalendarDays size={32} aria-hidden="true" />}
            </div>
            <div className="student-schedule-lesson">
              <span className="student-schedule-next">{copy.nextLesson}</span>
              <h2 id="teacher-next-lesson-title">{lessonTarget(workspace, nextLesson)}</h2>
              <p className="teacher-next-lesson__topic">{nextLesson.topic || nextLesson.title}</p>
              <p className="student-schedule-weekday">{scheduleWeekday(nextLesson, copy.lang)}</p>
              <p className="student-schedule-format">{nextLesson.onlineUrl ? copy.online : nextLesson.room || copy.classroom}{nextLesson.durationMinutes ? <><span aria-hidden="true">·</span>{nextLesson.durationMinutes} {copy.minutesShort}</> : null}</p>
            </div>
            <div className="student-schedule-time"><span><Clock3 size={14} aria-hidden="true" />{timeLabel}</span><time dateTime={lessonDate && scheduleTime(nextLesson.time) !== '—' ? `${nextLesson.date}T${nextLesson.time}` : undefined}>{scheduleTime(nextLesson.time)}</time></div>
            <div className="student-schedule-actions">
              <span className="student-schedule-status"><i aria-hidden="true" />{statusLabel(status, copy)}</span>
              <button type="button" onClick={() => onOpenLesson(nextLesson)} className="student-schedule-join">{copy.openLesson}<ChevronRight size={16} aria-hidden="true" /></button>
            </div>
          </div>
        </section>
      ) : <CompactEmpty icon={CalendarDays} hideIcon title={copy.noLessons} description={copy.noLessonsText} />}
    </div>
  );
}

function StudentSearchDashboard({ workspace, copy, onOpenStudent, onToggleContentAccess }: { workspace: TeacherWorkspace; copy: TeacherCopy; onOpenStudent: (studentId: string) => void; onToggleContentAccess: (item: TeacherHomework) => void }) {
  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(workspace.students[0]?.id || '');
  const normalized = query.trim().toLocaleLowerCase();
  const students = useMemo(() => {
    return workspace.students
      .filter(student => student.name.toLocaleLowerCase().includes(normalized))
      .filter(student => groupFilter === 'all' || (groupFilter === 'individual'
        ? !workspace.groups.some(group => group.studentIds.includes(student.id))
        : workspace.groups.some(group => `group:${group.id}` === groupFilter && group.studentIds.includes(student.id))))
      .slice().sort((a, b) => a.name.localeCompare(b.name));
  }, [groupFilter, normalized, workspace.groups, workspace.students]);
  const selected = students.find(student => student.id === selectedId) || students[0] || null;
  const groupOptions = [
    { value: 'all', label: copy.allAssignedStudents },
    { value: 'individual', label: copy.individualLessons },
    ...workspace.groups.map(group => ({ value: `group:${group.id}`, label: group.name })),
  ];
  useEffect(() => {
    if (students.some(student => student.id === selectedId)) return;
    setSelectedId(students[0]?.id || '');
  }, [selectedId, students]);

  return (
    <section className="teacher-students" aria-label={copy.myStudents}>
      <aside className="teacher-students__directory">
        <div className="teacher-students__section-heading"><h2>{copy.myStudents}</h2><span>{workspace.students.length}</span></div>
        <div className="teacher-students__search"><Search size={17} aria-hidden="true" /><input type="search" aria-label={copy.searchStudents} placeholder={copy.searchStudents} value={query} onChange={event => setQuery(event.target.value)} /></div>
        <div className="teacher-students__group-filter">
          <StudentGroupSelect.Root value={groupFilter} onValueChange={setGroupFilter}>
            <StudentGroupSelect.Trigger aria-label={copy.groupLabel}><StudentGroupSelect.Value /><StudentGroupSelect.Icon><ChevronRight size={16} aria-hidden="true" /></StudentGroupSelect.Icon></StudentGroupSelect.Trigger>
            <StudentGroupSelect.Portal>
              <StudentGroupSelect.Content position="popper" align="start" sideOffset={7} collisionPadding={16} className="teacher-students-group-menu">
                <StudentGroupSelect.Viewport className="teacher-students-group-menu__viewport">
                  {groupOptions.map(option => <StudentGroupSelect.Item key={option.value} value={option.value} className="teacher-students-group-menu__option"><StudentGroupSelect.ItemText>{option.label}</StudentGroupSelect.ItemText><StudentGroupSelect.ItemIndicator><CheckCircle2 size={16} aria-hidden="true" /></StudentGroupSelect.ItemIndicator></StudentGroupSelect.Item>)}
                </StudentGroupSelect.Viewport>
              </StudentGroupSelect.Content>
            </StudentGroupSelect.Portal>
          </StudentGroupSelect.Root>
        </div>
        <div className="teacher-students__list" role="group" aria-label={copy.allAssignedStudents}>
          {students.map(student => <StudentPickerButton key={student.id} student={student} active={selected?.id === student.id} copy={copy} onClick={() => setSelectedId(student.id)} />)}
          {!students.length && <p className="teacher-students__empty">{copy.noStudentMatches}</p>}
        </div>
      </aside>
      {selected ? <div className="teacher-students__main">
        <QuickStudentProfile student={selected} workspace={workspace} copy={copy} onOpenAnalytics={() => onOpenStudent(selected.id)} />
        <MaterialAccessPanel student={selected} workspace={workspace} copy={copy} onToggle={onToggleContentAccess} />
      </div> : <div className="teacher-students__empty-panel" role="status"><h3>{copy.noStudentMatches}</h3><p>{copy.studentSearchDescription}</p></div>}
    </section>
  );
}

function StudentPickerButton({ student, active, copy, onClick }: { student: TeacherStudent; active: boolean; copy: TeacherCopy; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className="teacher-students__picker">
      <TeacherAvatar avatarId={student.avatarId} name={student.name} size="sm" />
      <span className="teacher-students__picker-copy"><strong>{student.name}</strong><small>{student.groupNames.join(', ') || student.course || copy.individualLessons}</small></span>
      <span className="teacher-students__attendance-badge" aria-label={`${copy.attendance}: ${student.attendance}%`}>{student.attendance}%</span>
    </button>
  );
}

function QuickStudentProfile({ student, workspace, copy, onOpenAnalytics }: { student: TeacherStudent; workspace: TeacherWorkspace; copy: TeacherCopy; onOpenAnalytics: () => void }) {
  const group = groupForStudent(workspace, student.id);
  const lastHomework = workspace.homeworks.filter(item => item.studentId === student.id).sort((a, b) => (b.dueDate || '').localeCompare(a.dueDate || ''))[0];
  const details = [
    { label: copy.currentUnit, value: group?.currentUnit || copyMissing(copy) },
    { label: copy.currentLesson, value: group?.currentLesson || copyMissing(copy) },
    { label: copy.homework, value: lastHomework?.title || copyMissing(copy) },
    { label: copy.nextLessonDate, value: formatLessonMoment(student.nextLesson, copy.lang) },
  ];
  return (
    <article className="teacher-students__profile">
      <header className="teacher-students__profile-header">
        <div className="teacher-students__identity"><TeacherAvatar avatarId={student.avatarId} name={student.name} size="lg" /><div><span>{copy.student}</span><h3>{student.name}</h3><p>{student.age || copyMissing(copy)} · {group?.name || copy.individualLessons}</p></div></div>
        <button type="button" onClick={onOpenAnalytics} className="teacher-students__analytics">{copy.openAnalytics}<ChevronRight size={17} aria-hidden="true" /></button>
      </header>
      <dl className="teacher-students__profile-details">{details.map(detail => <div key={detail.label}><dt>{detail.label}</dt><dd>{detail.value}</dd></div>)}</dl>
      <div className="teacher-students__attendance"><span>{copy.attendance}</span><div aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, student.attendance))}%` }} /></div><strong>{student.attendance}%</strong></div>
    </article>
  );
}

function MaterialAccessPanel({ student, workspace, copy, onToggle }: { student: TeacherStudent; workspace: TeacherWorkspace; copy: TeacherCopy; onToggle: (item: TeacherHomework) => void }) {
  const [selectedType, setSelectedType] = useState('homework');
  const items = workspace.homeworks.filter(item => item.studentId === student.id);
  const typeMeta = [
    { type: 'homework', label: copy.homeworkContent },
    { type: 'practice', label: copy.practiceContent },
    { type: 'grammar', label: copy.grammarContent },
    { type: 'listening', label: copy.listeningContent },
    { type: 'checkpoint', label: copy.lessonTabs['Unit Checkpoint'] },
  ];
  const groups = typeMeta.map(meta => ({ ...meta, items: items.filter(item => item.type === meta.type) })).filter(group => group.items.length);
  const activeGroup = groups.find(group => group.type === selectedType) || groups[0];
  return (
    <section className="teacher-students__access">
      <div className="teacher-students__section-heading"><h3>{copy.materialAccess}</h3><span>{items.length}</span></div>
      <p className="teacher-students__access-description">{copy.materialAccessDescription}</p>
      {activeGroup ? <>
        <div className="teacher-students__material-tabs" role="group" aria-label={copy.materialAccess}>
          {groups.map(group => <button key={group.type} type="button" aria-pressed={group.type === activeGroup.type} onClick={() => setSelectedType(group.type)}><span>{group.label}</span><b>{group.items.filter(item => item.unlocked).length}/{group.items.length}</b></button>)}
        </div>
        <div className="teacher-students__material-list" role="group" aria-label={activeGroup.label}>
          {activeGroup.items.map((item, index) => <div key={item.id} className="teacher-students__material" data-unlocked={item.unlocked}>
            <span className="teacher-students__material-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <div className="teacher-students__material-copy"><h4>{item.title}</h4><span>{activeGroup.label}</span></div>
            <ContentAccessSwitch
              checked={item.unlocked}
              label={`${item.title}: ${item.unlocked ? copy.closeAccess : copy.openAccess}`}
              status={item.unlocked ? copy.opened : copy.locked}
              onToggle={() => onToggle(item)}
            />
          </div>)}
        </div>
      </> : <p className="teacher-students__empty">{copy.noHomeworkText}</p>}
    </section>
  );
}

function SchedulePage({ workspace, copy, onOpenLesson, onStartLesson }: { workspace: TeacherWorkspace; copy: typeof copyByLang.ru; onOpenLesson: (lesson: TeacherLesson) => void; onStartLesson: (lesson: TeacherLesson) => void }) {
  return <TeacherSchedule workspace={workspace} lang={copy.lang} onOpenLesson={onOpenLesson} onStartLesson={onStartLesson} />;
}

function GroupsPage({ workspace, copy, onOpenGroup }: { workspace: TeacherWorkspace; copy: typeof copyByLang.ru; onOpenGroup: (id: string) => void }) {
  return (
    <div className="teacher-groups">
      {workspace.groups.length ? <section className="teacher-groups__grid" aria-label={copy.groups}>
        {workspace.groups.map(group => {
          const nextLesson = workspace.lessons.filter(lesson => lesson.groupId === group.id && isActionableLesson(lesson)).sort((a, b) => dateValue(a) - dateValue(b))[0];
          const groupStatus = !group.status || group.status.toLowerCase() === 'active' ? 'Active' : group.status;
          return <article key={group.id} className="teacher-groups__card">
            <div className="teacher-groups__card-heading"><div><span className="teacher-groups__eyebrow">{copy.groupLabel}</span><h3>{group.name}</h3></div><span className="teacher-groups__status" data-status={(group.status || 'Active').toLowerCase()}><i aria-hidden="true" />{statusLabel(groupStatus, copy)}</span></div>
            <p className="teacher-groups__course">{group.course || copyMissing(copy)}<span> · </span>{group.level || copyMissing(copy)}</p>
            <div className="teacher-groups__card-summary"><div><span>{copy.studentsLabel}</span><strong>{group.studentIds.length}<small> / {group.maxSeats || '∞'}</small></strong></div><div><span>{copy.scheduleLabel}</span><strong>{group.weeklyFrequency || 1}<small> / {copy.week.toLowerCase()}</small></strong></div></div>
            <dl className="teacher-groups__card-details"><div><dt>{copy.currentUnit}</dt><dd>{group.currentUnit || copyMissing(copy)}</dd></div><div><dt>{copy.currentLesson}</dt><dd>{group.currentLesson || copyMissing(copy)}</dd></div></dl>
            <div className="teacher-groups__card-next"><span>{copy.nextLessonLabel}</span><strong>{nextLesson ? formatLessonMoment(nextLesson, copy.lang) : copyMissing(copy)}</strong></div>
            <button type="button" onClick={() => onOpenGroup(group.id)} className="teacher-groups__button teacher-groups__button--primary">{copy.openGroupProfile}<ChevronRight size={17} aria-hidden="true" /></button>
          </article>;
        })}
      </section> : <div className="teacher-groups__empty"><h3>{copy.noGroups}</h3><p>{copy.noGroupsText}</p></div>}
    </div>
  );
}

function GroupProfile({ groupId, workspace, localNotes, onOpenLesson, onSaveNote, onBack, copy }: { onBack: () => void; groupId: string; workspace: TeacherWorkspace; localNotes: LocalNote[]; onOpenLesson: (lesson: TeacherLesson) => void; onSaveNote: (note: Omit<LocalNote, 'id' | 'createdAt'>) => Promise<boolean>; copy: TeacherCopy }) {
  const group = workspace.groups.find(item => item.id === groupId);
  const [tab, setTab] = useState<GroupProfileTab>('Overview');
  if (!group) return <CompactEmpty icon={Users} title={copy.groupNotFound} description={copy.groupNotFoundText} />;
  const students = workspace.students.filter(student => group.studentIds.includes(student.id));
  const lessons = workspace.lessons.filter(lesson => lesson.groupId === group.id || group.studentIds.includes(lesson.studentId)).sort((a, b) => dateValue(a) - dateValue(b));
  const nextLesson = lessons.find(isActionableLesson);
  const stats = [
    { label: copy.studentsLabel, value: students.length },
    { label: copy.scheduledLessons, value: lessons.filter(lesson => lesson.status === 'scheduled').length },
    { label: copy.unit, value: group.currentUnit || copyMissing(copy) },
    { label: copy.lesson, value: group.currentLesson || copyMissing(copy) },
  ];
  return (
    <div className="teacher-groups">
      <header className="teacher-groups__profile-header">
        <div><span className="teacher-groups__eyebrow">{copy.groupLabel}</span><h1>{group.name}</h1><div className="teacher-groups__tags"><span>{group.course || copyMissing(copy)}</span><span>{group.level || copyMissing(copy)}</span></div></div>
        <button type="button" onClick={onBack} className="teacher-groups__back"><ChevronLeft size={16} aria-hidden="true" />{copy.groups}</button>
      </header>
      <div className="teacher-groups__tabs" role="group" aria-label={group.name}>{(['Overview', 'Students', 'Schedule', 'Notes'] as GroupProfileTab[]).map(item => <button type="button" key={item} aria-pressed={tab === item} onClick={() => setTab(item)}>{groupTabLabel(item, copy)}</button>)}</div>
      {tab === 'Overview' && <>
        <section className="teacher-groups__stats" aria-label={copy.groupTabs.Overview}>{stats.map(stat => <div key={stat.label}><span>{stat.label}</span><strong data-empty={typeof stat.value === 'string' && stat.value === copyMissing(copy)}>{stat.value}</strong></div>)}</section>
        <div className="teacher-groups__overview">
          <section className="teacher-groups__next-lesson">
            <div className="teacher-groups__section-heading"><h2>{copy.nextLessonLabel}</h2></div>
            {nextLesson ? <><h3>{lessonTopic(nextLesson, copy)}</h3><p><CalendarDays size={16} aria-hidden="true" />{formatLessonMoment(nextLesson, copy.lang)}</p><span className="teacher-groups__next-type">{lessonTypeLabel(nextLesson, copy)}</span><button type="button" className="teacher-groups__button teacher-groups__button--soft" onClick={() => onOpenLesson(nextLesson)}>{copy.openLesson}<ChevronRight size={17} aria-hidden="true" /></button></> : <p className="teacher-groups__no-next">{copy.noUpcomingGroupLesson}</p>}
          </section>
          <GroupLessonUrlCard group={group} lang={copy.lang} />
        </div>
      </>}
      {tab === 'Students' && <StudentsList students={students} workspace={workspace} copy={copy} />}
      {tab === 'Schedule' && <section className="teacher-lessons"><div className="teacher-groups__section-heading"><h2>{copy.groupSchedule}</h2><span>{lessons.length}</span></div>{lessons.length ? <div className="teacher-lessons__grid">{lessons.map(lesson => <LessonCard key={lesson.id} workspace={workspace} lesson={lesson} copy={copy} onOpen={() => onOpenLesson(lesson)} />)}</div> : <div className="teacher-groups__empty"><h3>{copy.noLessons}</h3><p>{copy.noLessonsText}</p></div>}</section>}
      {tab === 'Notes' && <NotesComposer target="Group" targetId={group.id} localNotes={localNotes.filter(note => note.target === 'Group' && note.targetId === group.id)} onSaveNote={onSaveNote} copy={copy} />}
    </div>
  );
}

const groupLessonUrlCopy = {
  ru: { title: 'Постоянная ссылка на урок', hint: 'Автоматически подставляется во все уроки группы.', save: 'Сохранить', saved: 'Ссылка сохранена', invalid: 'Укажите корректную https:// ссылку' },
  en: { title: 'Permanent lesson link', hint: 'Automatically applied to all lessons of this group.', save: 'Save', saved: 'Link saved', invalid: 'Enter a valid https:// link' },
  ua: { title: 'Постійне посилання на урок', hint: 'Автоматично додається до всіх уроків групи.', save: 'Зберегти', saved: 'Посилання збережено', invalid: 'Вкажіть коректне https:// посилання' },
} as const;

function GroupLessonUrlCard({ group, lang }: { group: StudentGroup; lang: Lang }) {
  const text = groupLessonUrlCopy[lang] || groupLessonUrlCopy.ru;
  const [value, setValue] = useState(group.lessonUrl || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => { setValue(group.lessonUrl || ''); }, [group.id, group.lessonUrl]);

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      await setStudentGroupLessonUrl(group.id, value);
      setMessage({ kind: 'ok', text: text.saved });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error || text.invalid);
      setMessage({ kind: 'error', text: message.includes('https') ? text.invalid : message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="teacher-groups__url">
      <h3 className="teacher-groups__url-title">{text.title}</h3>
      <p className="teacher-groups__url-hint">{text.hint}</p>
      <div className="teacher-groups__url-controls">
        <input
          type="url"
          aria-label={text.title}
          disabled={saving}
          value={value}
          onChange={event => setValue(event.target.value)}
          placeholder="https://meet.google.com/xxx-xxxx-xxx"
          className="teacher-groups__url-input"
        />
        <button type="button" onClick={save} disabled={saving}
          className="teacher-groups__button teacher-groups__button--primary" aria-busy={saving}>
          {saving && <LoaderCircle size={16} className="teacher-groups__spinner" aria-hidden="true" />}{text.save}
        </button>
      </div>
      {message && <p className="teacher-groups__url-message" data-kind={message.kind} role={message.kind === 'error' ? 'alert' : 'status'}>{message.text}</p>}
    </section>
  );
}

function LessonsPage({ workspace, copy, onOpenLesson, onStartLesson }: { workspace: TeacherWorkspace; copy: typeof copyByLang.ru; onOpenLesson: (lesson: TeacherLesson) => void; onStartLesson: (lesson: TeacherLesson) => void }) {
  const [filter, setFilter] = useState<'all' | 'planned' | 'completed'>('all');
  const matchesFilter = (lesson: TeacherLesson, value: typeof filter) => {
    const status = lessonStatus(lesson);
    return value === 'all' || (value === 'completed' ? status === 'Completed' : status !== 'Completed' && status !== 'Cancelled');
  };
  const tabs = [
    { id: 'all' as const, label: copy.allLessons },
    { id: 'planned' as const, label: copy.plannedLessons },
    { id: 'completed' as const, label: copy.conductedLessons },
  ];
  const lessons = workspace.lessons
    .filter(lesson => matchesFilter(lesson, filter))
    .sort((a, b) => dateValue(a) - dateValue(b));
  return (
    <div className="teacher-lessons">
      <div className="teacher-lessons__toolbar">
        <div className="teacher-lessons__tabs" role="group" aria-label={copy.lessons}>
          {tabs.map(({ id, label }) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}><span>{label}</span><b>{workspace.lessons.filter(lesson => matchesFilter(lesson, id)).length}</b></button>)}
        </div>
      </div>
      {lessons.length ? <section className="teacher-lessons__grid" aria-label={copy.lessons}>
        {lessons.map(lesson => <LessonCard key={lesson.id} workspace={workspace} lesson={lesson} copy={copy} onOpen={() => onOpenLesson(lesson)} onStart={() => onStartLesson(lesson)} />)}
      </section> : <div className="teacher-lessons__empty" role="status">
        <div><BookOpen size={30} aria-hidden="true" /></div>
        <h3>{copy.noLessons}</h3>
        <p>{filter !== 'all' ? copy.lessonsFilterEmpty : copy.noLessonsText}</p>
        {filter !== 'all' && <button type="button" onClick={() => setFilter('all')}>{copy.resetLessonFilters}<ChevronRight size={16} aria-hidden="true" /></button>}
      </div>}
    </div>
  );
}

function LessonWorkspace({ workspace, lesson, tab, setTab, attendanceDraft, setAttendanceDraft, onClose, onFinish, copy }: { workspace: TeacherWorkspace; lesson: TeacherLesson; tab: LessonWorkspaceTab; setTab: (tab: LessonWorkspaceTab) => void; attendanceDraft: Record<string, AttendanceStatus>; setAttendanceDraft: (value: Record<string, AttendanceStatus>) => void; onClose: () => void; onFinish: (draft: LessonCompletionDraft) => Promise<boolean>; copy: TeacherCopy }) {
  useEffect(() => {
    const previousBodyOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
    };
  }, []);
  const students = useMemo(() => studentsForLesson(workspace, lesson), [lesson, workspace]);
  const status = lessonStatus(lesson);
  const completed = status === 'Completed';
  const readOnly = completed;
  const canFinish = !completed && status !== 'Cancelled';
  const [nowMs, setNowMs] = useState(Date.now());
  const [resultOpen, setResultOpen] = useState(false);
  const [activeMaterialLesson, setActiveMaterialLesson] = useState<WorkbookLesson | null>(null);
  const [draft, setDraft] = useState<LessonCompletionDraft>(() => ({
    summary: lesson.result?.summary || '',
    teacherComment: lesson.result?.teacherComment || lesson.comment || '',
    homeworkBrief: lesson.result?.homeworkBrief || lesson.homeworkBrief || '',
    carryOverToNextLesson: lesson.result?.carryOverToNextLesson || lesson.carryOverToNextLesson || '',
    adminNote: lesson.result?.adminNote || '',
    grades: Object.fromEntries(students.map(student => {
      const existing = workspace.grades.find(grade => grade.lessonId === lesson.id && grade.studentId === student.id && grade.category === 'Participation');
      return [student.id, existing?.score || 5];
    })),
  }));
  useEffect(() => {
    setDraft({
      summary: lesson.result?.summary || '',
      teacherComment: lesson.result?.teacherComment || lesson.comment || '',
      homeworkBrief: lesson.result?.homeworkBrief || lesson.homeworkBrief || '',
      carryOverToNextLesson: lesson.result?.carryOverToNextLesson || lesson.carryOverToNextLesson || '',
      adminNote: lesson.result?.adminNote || '',
      grades: Object.fromEntries(students.map(student => {
        const existing = workspace.grades.find(grade => grade.lessonId === lesson.id && grade.studentId === student.id && grade.category === 'Participation');
        return [student.id, existing?.score || 5];
      })),
    });
  }, [lesson.id, lesson.result, lesson.comment, lesson.homeworkBrief, lesson.carryOverToNextLesson, students, workspace.grades]);

  const sections = useMemo(() => lessonWorkspaceSections(lesson, copy), [copy, lesson]);
  const selectedSection = sections.find(section => section.id === tab) || sections[0] || null;
  useEffect(() => {
    if (sections.length && !sections.some(section => section.id === tab)) setTab(sections[0].id);
  }, [sections, setTab, tab]);
  useEffect(() => {
    if (completed || !lesson.startedAt) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [completed, lesson.startedAt]);
  const startedAtMs = lesson.startedAt ? new Date(lesson.startedAt).getTime() : null;
  const completedAtMs = lesson.completedAt ? new Date(lesson.completedAt).getTime() : null;
  const elapsedSeconds = startedAtMs ? Math.max(0, Math.round(((completedAtMs || nowMs) - startedAtMs) / 1000)) : 0;
  const course = lessonCourse(workspace, lesson);
  const lessonDetails = [
    { label: copy.course, value: course === missingValue.en ? copyMissing(copy) : course },
    { label: copy.unit, value: lessonUnit(workspace, lesson, copy) },
    { label: copy.lesson, value: lessonNumberValue(workspace, lesson, copy) },
    { label: copy.duration, value: lesson.startedAt ? formatElapsedLessonTime(elapsedSeconds) : `${lesson.durationMinutes || 50} ${copy.minutesShort}` },
  ];
  const submitResult = async () => {
    const saved = await onFinish(draft);
    if (saved) setResultOpen(false);
  };
  const openAssignedMaterial = async (section: LessonStructureSection | null) => {
    if (!section) return;
    if (section.materialUrl) {
      window.open(section.materialUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (!section.sourceLessonId) return;
    const sourceLesson = await getLessonById(section.sourceLessonId);
    setActiveMaterialLesson(sourceLesson || {
      id: section.sourceLessonId,
      unit_id: '',
      title: section.materialTitle || section.label || sectionDisplayLabel(section, copy),
      lesson_number: Number(section.order || 1),
      order: Number(section.order || 0),
      type: (section.kind === 'class_task' ? 'practice' : section.kind === 'checkpoint' ? 'checkpoint' : section.kind) as WorkbookLesson['type'],
      stars_reward: 0,
    });
  };
  const resultDialog = (
    <AnimatePresence>
      {resultOpen && (
        <motion.div
          className="app-modal-backdrop teacher-lesson-workspace teacher-lesson-workspace__result-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label={copy.completeLessonTitle}
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            className="teacher-lesson-workspace__result-dialog"
          >
            <header className="teacher-lesson-workspace__result-heading">
              <div><h3>{copy.completeLessonTitle}</h3><p>{completed ? copy.readOnlyCompleted : copy.completeLessonDescription}</p></div>
              <button type="button" className="teacher-lesson-workspace__result-close" aria-label={copy.close} onClick={() => setResultOpen(false)}><X size={20} aria-hidden="true" /></button>
            </header>
            <div className="teacher-lesson-workspace__result-scroll">
              <LessonResultForm draft={draft} setDraft={setDraft} readOnly={completed} copy={copy} result={lesson.result} students={students} elapsedSeconds={elapsedSeconds} />
            </div>
            <div className="teacher-lesson-workspace__result-actions">
              <button type="button" onClick={() => setResultOpen(false)} className="teacher-lesson-workspace__button teacher-lesson-workspace__button--soft">{copy.close}</button>
              {!completed && <button type="button" onClick={submitResult} className="teacher-lesson-workspace__button teacher-lesson-workspace__button--primary">{copy.save}</button>}
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
  return (
    <div className="app-modal-backdrop teacher-lesson-workspace teacher-lesson-workspace__overlay">
      <motion.section role="dialog" aria-modal="true" aria-label={`${copy.lesson}: ${lessonTopic(lesson, copy)}`} initial={{ opacity: 0, y: 20, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.99 }} className="teacher-lesson-workspace__dialog">
        <header className="teacher-lesson-workspace__header">
          <div className="teacher-lesson-workspace__header-top">
            <div className="teacher-lesson-workspace__identity">
              <span className="teacher-lesson-workspace__eyebrow">{lessonTypeLabel(lesson, copy)}</span>
              <h1>{lessonTarget(workspace, lesson)}</h1>
              <p>{lessonTopic(lesson, copy)}<span aria-hidden="true"> · </span>{lessonDateLabel(lesson, copy)}</p>
            </div>
            <div className="teacher-lesson-workspace__header-actions">
              <span className="teacher-lesson-workspace__status" data-status={status}><i aria-hidden="true" />{statusLabel(status, copy)}</span>
              {canFinish && <button type="button" onClick={() => setResultOpen(true)} className="teacher-lesson-workspace__button teacher-lesson-workspace__button--primary">{copy.finishLesson}</button>}
              <button type="button" onClick={onClose} className="teacher-lesson-workspace__button teacher-lesson-workspace__button--close" aria-label={copy.close}><X size={19} aria-hidden="true" /><span>{copy.close}</span></button>
            </div>
          </div>
          <dl className="teacher-lesson-workspace__meta">{lessonDetails.map(detail => <div key={detail.label}><dt>{detail.label}</dt><dd>{detail.value}</dd></div>)}</dl>
        </header>
        <div className="teacher-lesson-workspace__body">
          <main className="teacher-lesson-workspace__materials">
            <div className="teacher-lesson-workspace__panel-heading"><h2>{copy.materials}</h2><span>{sections.length}</span></div>
            {sections.length > 0 && <div className="teacher-lesson-workspace__tabs" role="group" aria-label={copy.lessonStructure}>
              {sections.map((section, index) => <button key={section.id} type="button" aria-pressed={selectedSection?.id === section.id} onClick={() => setTab(section.id)}><span>{String(index + 1).padStart(2, '0')}</span>{sectionDisplayLabel(section, copy)}</button>)}
            </div>}
            <LessonContentPanel section={selectedSection} lesson={lesson} copy={copy} onOpenMaterial={openAssignedMaterial} />
          </main>
          <aside className="teacher-lesson-workspace__students">
            <div className="teacher-lesson-workspace__panel-heading"><h2>{copy.studentsLabel}</h2><span>{students.length}</span></div>
            <p className="teacher-lesson-workspace__attendance-label">{copy.attendance}</p>
            {readOnly && <div className="teacher-lesson-workspace__readonly"><CheckCircle2 size={17} aria-hidden="true" /><p>{copy.readOnlyCompleted}</p></div>}
            <div className="teacher-lesson-workspace__student-list">
              {students.map(student => <AttendanceStudentCard key={student.id} student={student} value={attendanceDraft[student.id] || 'present'} copy={copy} readOnly={readOnly} onChange={status => setAttendanceDraft({ ...attendanceDraft, [student.id]: status })} />)}
              {!students.length && <p className="teacher-lesson-workspace__empty">{copyMissing(copy)}</p>}
            </div>
          </aside>
        </div>
      </motion.section>
      {activeMaterialLesson && (
        <InteractiveLessonRoom
          lesson={activeMaterialLesson}
          userId={lesson.studentId}
          lang={copy.lang}
          onExit={() => setActiveMaterialLesson(null)}
          onCompleted={() => {}}
        />
      )}
      {typeof document !== 'undefined' ? createPortal(resultDialog, document.body) : resultDialog}
    </div>
  );
}

function sectionDisplayLabel(section: LessonStructureSection, copy: TeacherCopy) {
  if (section.id === 'teacher-comment') return copy.teacherComment;
  if (section.id === 'interactive-tasks') return copy.interactiveTasks;
  if (section.kind === 'theory') return copy.theoryContent;
  if (section.kind === 'class_task') return copy.lessonTabs['Lesson Tasks'];
  if (section.kind === 'practice') return copy.practiceContent;
  if (section.kind === 'homework') return copy.homeworkContent;
  if (section.kind === 'grammar') return copy.grammarContent;
  if (section.kind === 'listening') return copy.listeningContent;
  if (section.kind === 'checkpoint') return copy.lessonTabs['Unit Checkpoint'];
  return section.label || copy.assignedContentPreview;
}

function lessonWorkspaceSections(lesson: TeacherLesson, copy: TeacherCopy): LessonStructureSection[] {
  return lesson.structure
    .slice()
    .sort((a, b) => a.order - b.order)
    .map(section => ({
      ...section,
      label: section.materialTitle || section.label || sectionDisplayLabel(section, copy),
    }));
}

function LessonContentPanel({ section, lesson, copy, onOpenMaterial }: { section: LessonStructureSection | null; lesson: TeacherLesson; copy: TeacherCopy; onOpenMaterial: (section: LessonStructureSection | null) => Promise<void> }) {
  const cards = section ? lessonSectionCards(section, copy) : [];
  const canOpen = Boolean(section?.materialUrl || section?.sourceLessonId);
  return (
    <div className="teacher-lesson-workspace__content">
      {section ? <>
        <div className="teacher-lesson-workspace__content-heading">
          <div><span className="teacher-lesson-workspace__eyebrow">{sectionDisplayLabel(section, copy)}</span><h3>{lessonTopic(lesson, copy)}</h3></div>
          <button type="button" disabled={!canOpen} onClick={() => void onOpenMaterial(section)} className="teacher-lesson-workspace__button teacher-lesson-workspace__button--soft">{copy.openAssignedMaterial}<ExternalLink size={16} aria-hidden="true" /></button>
        </div>
        {section.adminNote && <p className="teacher-lesson-workspace__note">{section.adminNote}</p>}
        <div className="teacher-lesson-workspace__resources">
          {cards.map((card, index) => <button key={card.id} type="button" onClick={() => void onOpenMaterial(section)} disabled={!canOpen} className="teacher-lesson-workspace__resource">
            <span className="teacher-lesson-workspace__resource-number">{String(index + 1).padStart(2, '0')}</span>
            <span className="teacher-lesson-workspace__resource-copy"><strong>{card.title}</strong>{card.description && <small>{card.description}</small>}</span>
            <span className="teacher-lesson-workspace__resource-open">{copy.openContent}<ChevronRight size={17} aria-hidden="true" /></span>
          </button>)}
          {!section.tasks.length && section.kind === 'custom' && section.id !== 'teacher-comment' && <p className="teacher-lesson-workspace__empty">{copy.noTasksInSection}</p>}
        </div>
      </> : <p className="teacher-lesson-workspace__empty">{copy.noAssignedSections}</p>}
    </div>
  );
}

function lessonSectionCards(section: LessonStructureSection, copy: TeacherCopy) {
  if (section.id === 'interactive-tasks') {
    const taskCards = section.tasks.map(task => ({
      id: task.id,
      title: task.title || copy.interactiveTask,
      description: task.mechanicType.replace(/_/g, ' '),
    }));
    return taskCards.length ? taskCards : [{ id: `${section.id}-interactive-empty`, title: copy.interactiveTasks, description: copy.noTasksInSection }];
  }
  if (section.kind === 'theory') {
    return [{ id: `${section.id}-theory`, title: copy.theoryContent, description: section.label }];
  }
  if (section.kind === 'class_task') {
    return [{ id: `${section.id}-lesson-task`, title: copy.lessonTaskContent, description: section.label }];
  }
  if (section.kind === 'practice') {
    return [{ id: `${section.id}-practice`, title: copy.practiceContent, description: section.label }];
  }
  if (section.kind === 'homework') {
    return [{ id: `${section.id}-homework`, title: copy.homeworkContent, description: section.label }];
  }
  if (section.kind === 'grammar') {
    return [{ id: `${section.id}-grammar`, title: copy.grammarContent, description: section.label }];
  }
  if (section.kind === 'listening') {
    return [{ id: `${section.id}-listening`, title: copy.listeningContent, description: section.label }];
  }
  if (section.kind === 'checkpoint') {
    return [{ id: `${section.id}-checkpoint`, title: copy.lessonTabs['Unit Checkpoint'], description: section.label }];
  }
  const taskCards = section.tasks.map(task => ({
    id: task.id,
    title: task.title || copy.interactiveTask,
    description: task.mechanicType.replace(/_/g, ' '),
  }));
  return taskCards.length ? taskCards : [{ id: `${section.id}-custom`, title: section.label || copy.assignedContentPreview, description: '' }];
}

function formatElapsedLessonTime(totalSeconds: number) {
  const safe = Math.max(0, Math.round(totalSeconds || 0));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function LessonResultForm({ draft, setDraft, readOnly, copy, result, students, elapsedSeconds }: { draft: LessonCompletionDraft; setDraft: (draft: LessonCompletionDraft) => void; readOnly: boolean; copy: TeacherCopy; result: TeacherLessonResult | null; students: TeacherStudent[]; elapsedSeconds: number }) {
  const update = (key: Exclude<keyof LessonCompletionDraft, 'grades'>, value: string) => setDraft({ ...draft, [key]: value });
  const updateGrade = (studentId: string, score: number) => setDraft({ ...draft, grades: { ...draft.grades, [studentId]: score } });
  const savedDurationSeconds = Number(result?.payload?.actual_duration_seconds || 0);
  const visibleDuration = savedDurationSeconds || elapsedSeconds;
  return (
    <section className="teacher-lesson-workspace__result-form">
      <div className="teacher-lesson-workspace__fields">
        {visibleDuration > 0 && (
          <div className="teacher-lesson-workspace__duration">
            {copy.duration}: {formatElapsedLessonTime(visibleDuration)}
          </div>
        )}
        <ResultField label={copy.whatCovered} value={draft.summary} readOnly={readOnly} onChange={value => update('summary', value)} />
        <div className="teacher-lesson-workspace__grade-section">
          <span className="teacher-lesson-workspace__field-label">{copy.result}</span>
          <div className="teacher-lesson-workspace__grades">
            {students.map(student => {
              const score = draft.grades[student.id] ?? 5;
              const scoreLabel = score.toLocaleString(langLocale(copy.lang));
              return <div key={student.id} className="teacher-lesson-workspace__grade">
                <span className="teacher-lesson-workspace__grade-student"><TeacherAvatar avatarId={student.avatarId} name={student.name} size="sm" /><span>{student.name}</span></span>
                <div className="teacher-lesson-workspace__grade-picker">
                  <div className="teacher-lesson-workspace__grade-scale">
                    <input type="range" min={0} max={5} step={0.5} value={score} disabled={readOnly} aria-label={`${copy.result}: ${student.name}`} aria-valuetext={`${scoreLabel} / 5`} style={{ '--grade-fill': `${score * 20}%` } as React.CSSProperties} onChange={event => updateGrade(student.id, Number(event.target.value))} />
                    <div className="teacher-lesson-workspace__grade-ticks" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map(mark => <span key={mark} data-filled={mark <= score}>{mark}</span>)}</div>
                  </div>
                  <span className="teacher-lesson-workspace__grade-value" aria-hidden="true"><strong>{scoreLabel}</strong><small>/ 5</small></span>
                </div>
              </div>;
            })}
          </div>
        </div>
        <ResultField label={copy.teacherComment} value={draft.teacherComment} readOnly={readOnly} onChange={value => update('teacherComment', value)} />
        <ResultField label={copy.homeworkContent} value={draft.homeworkBrief} readOnly={readOnly} onChange={value => update('homeworkBrief', value)} />
        <ResultField label={copy.carryOver} value={draft.carryOverToNextLesson} readOnly={readOnly} onChange={value => update('carryOverToNextLesson', value)} />
        <ResultField label={`${copy.noteTargets.Admin}: ${copy.notes}`} value={draft.adminNote} readOnly={readOnly} onChange={value => update('adminNote', value)} />
      </div>
      {result?.updatedAt && <div className="teacher-lesson-workspace__saved-at">{formatTeacherDate(result.updatedAt, copy.lang, true)}</div>}
    </section>
  );
}

function ResultField({ label, value, readOnly, onChange }: { label: string; value: string; readOnly: boolean; onChange: (value: string) => void }) {
  return (
    <label className="teacher-lesson-workspace__field">
      <span className="teacher-lesson-workspace__field-label">{label}</span>
      <textarea
        value={value}
        readOnly={readOnly}
        onChange={event => onChange(event.target.value)}
      />
    </label>
  );
}

function AttendanceStudentCard({ student, value, copy, readOnly = false, onChange }: { student: TeacherStudent; value: AttendanceStatus; copy: TeacherCopy; readOnly?: boolean; onChange: (status: AttendanceStatus) => void }) {
  const options: AttendanceStatus[] = ['present', 'absent_unexcused', 'late', 'technical_issue'];
  return (
    <div className="teacher-lesson-workspace__student-card">
      <div className="teacher-lesson-workspace__student-heading">
        <TeacherAvatar avatarId={student.avatarId} name={student.name} size="sm" />
        <div><h3>{student.name}</h3><p>{student.level || copyMissing(copy)}</p></div>
      </div>
      {readOnly ? <div className="teacher-lesson-workspace__attendance-result" data-value={value}><i aria-hidden="true" />{copy.attendanceOptions[value]}</div> : <div className="teacher-lesson-workspace__attendance-options" role="group" aria-label={`${copy.attendance}: ${student.name}`}>
        {options.map(option => <button key={option} type="button" aria-pressed={value === option} data-value={option} onClick={() => onChange(option)}><i aria-hidden="true">{value === option && <CheckCircle2 size={16} />}</i><span>{copy.attendanceOptions[option]}</span></button>)}
      </div>}
    </div>
  );
}

function HomeworkPage({ workspace, copy, onSaveReview, onUpdateDueDate, focusedHomeworkId }: { focusedHomeworkId?: string | null; workspace: TeacherWorkspace; copy: typeof copyByLang.ru; onSaveReview: (homework: TeacherHomework, patch: { teacherComment?: string; resultPercent?: number | null; starRating?: number | null; status?: 'reviewed' | 'revision_requested' }) => Promise<void>; onUpdateDueDate: (homework: TeacherHomework, dueDate: string | null) => Promise<void> }) {
  const focusedWork = workspace.homeworks.find(item => item.id === focusedHomeworkId);
  const [focusOnly, setFocusOnly] = useState(!!focusedWork);
  const [filter, setFilter] = useState<HomeworkFilter>(focusedWork ? homeworkState(focusedWork) : 'Needs Review');
  const [groupId, setGroupId] = useState(() => focusedWork && homeworkMatchesGroup(focusedWork, workspace.groups, 'individual') ? 'individual' : 'all');
  const filters: HomeworkFilter[] = ['Needs Review', 'Reviewed', 'Revision Requested', 'Not Submitted', 'Late'];
  const groupChips = [
    { id: 'all', label: copy.allGroups },
    ...workspace.groups.map(group => ({ id: group.id, label: group.name })),
    { id: 'individual', label: copy.individualLessons },
  ];
  const groupItems = workspace.homeworks.filter(item => homeworkMatchesGroup(item, workspace.groups, groupId));
  const visibleItems = groupItems.filter(item => homeworkState(item) === filter && (!focusOnly || item.id === focusedHomeworkId));
  const sections = (groupId === 'all'
    ? groupChips.filter(group => group.id !== 'all' && group.id !== 'individual').map(group => ({ ...group, items: visibleItems.filter(item => homeworkMatchesGroup(item, workspace.groups, group.id)) }))
    : groupChips.filter(group => group.id === groupId).map(group => ({ ...group, items: visibleItems })))
    .filter(group => group.items.length);
  const noAssignedGroups = groupId === 'all' && workspace.groups.length === 0;
  return (
    <div className="teacher-review">
      {focusOnly && <div className="teacher-review__focus"><span>{focusedWork?.title}</span><button type="button" className="teacher-review__secondary" onClick={() => setFocusOnly(false)}>{({ ru: 'Показать все работы', ua: 'Показати всі роботи', en: 'Show all work' })[copy.lang]}</button></div>}
      <section className="teacher-review__filters" aria-label={copy.homework}>
          <div className="teacher-review__statuses">
            {filters.map(item => (
              <button
                key={item}
                type="button"
                aria-pressed={filter === item}
                onClick={() => { setFocusOnly(false); setFilter(item); }}
                className={`teacher-review__status ${filter === item ? 'trial-booking-start-button shop-button-static-gradient' : ''}`}
              >
                <span>{statusLabel(item, copy)}</span>
                <b>{groupItems.filter(work => homeworkState(work) === item).length}</b>
              </button>
            ))}
          </div>
        <div className="teacher-review__groups">
          {groupChips.map(group => (
            <button
              key={group.id}
              type="button"
              aria-pressed={groupId === group.id}
              onClick={() => { setFocusOnly(false); setGroupId(group.id); }}
              className="teacher-review__group-chip"
            >
              {group.label}
            </button>
          ))}
        </div>
      </section>
      {sections.length ? (
        <div className="teacher-review__sections">
          {sections.map(section => <HomeworkGroupSection key={section.id} title={section.label} items={section.items} workspace={workspace} copy={copy} onSaveReview={onSaveReview} onUpdateDueDate={onUpdateDueDate} />)}
        </div>
      ) : <div className="teacher-review__empty"><h3>{noAssignedGroups ? copy.noGroups : copy.noHomework}</h3><p>{noAssignedGroups ? copy.noGroupsText : copy.noHomeworkText}</p></div>}
    </div>
  );
}

function HomeworkGroupSection({ title, items, workspace, copy, onSaveReview, onUpdateDueDate }: { title: string; items: TeacherHomework[]; workspace: TeacherWorkspace; copy: TeacherCopy; onSaveReview: (homework: TeacherHomework, patch: { teacherComment?: string; resultPercent?: number | null; starRating?: number | null; status?: 'reviewed' | 'revision_requested' }) => Promise<void>; onUpdateDueDate: (homework: TeacherHomework, dueDate: string | null) => Promise<void> }) {
  return (
    <section className="teacher-review__section">
      <div className="teacher-review__section-heading">
        <h2>{title}</h2>
        <span>{items.length}</span>
      </div>
      <div className="teacher-review__grid">
        {items.map(item => <HomeworkReviewCard key={item.id} workspace={workspace} homework={item} copy={copy} onSaveReview={onSaveReview} onUpdateDueDate={onUpdateDueDate} />)}
      </div>
    </section>
  );
}

function NotesPage({ workspace, localNotes, copy, onSaveNote, onTogglePin, onDeleteNote }: { workspace: TeacherWorkspace; localNotes: LocalNote[]; copy: TeacherCopy; onSaveNote: (note: Omit<LocalNote, 'id' | 'createdAt'>) => Promise<boolean>; onTogglePin: (id: string) => void; onDeleteNote: (id: string) => void }) {
  return <NotesComposer targetId={workspace.teacher?.id || 'teacher'} localNotes={localNotes} onSaveNote={onSaveNote} onTogglePin={onTogglePin} onDeleteNote={onDeleteNote} copy={copy} />;
}

function NotesComposer({ target = 'Teacher', targetId, localNotes, onSaveNote, onTogglePin, onDeleteNote, copy }: { target?: LocalNote['target']; targetId: string; localNotes: LocalNote[]; onSaveNote: (note: Omit<LocalNote, 'id' | 'createdAt'>) => Promise<boolean>; onTogglePin?: (id: string) => void; onDeleteNote?: (id: string) => void; copy: TeacherCopy }) {
  const [category, setCategory] = useState<'Private' | 'Visible to Admin'>('Private');
  const [drafts, setDrafts] = useState({ Private: { text: '', pinned: false }, 'Visible to Admin': { text: '', pinned: false } });
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [deleteCandidate, setDeleteCandidate] = useState<LocalNote | null>(null);
  const ui = {
    ru: { private: 'Личные', admin: 'Для администратора', newNote: 'Новая заметка', privateHint: 'Идеи, планы и всё, что важно не забыть.', adminHint: 'Вопросы и важные детали для администратора.', placeholder: 'О чём хотите сделать заметку?', adminPlaceholder: 'Что нужно передать администратору?', empty: 'Здесь место для ваших идей', emptyAdmin: 'Пока нет заметок для администратора', emptyHint: 'Создайте первую заметку — она появится здесь.', characters: 'симв.', unpin: 'Открепить', cancel: 'Отмена', order: 'Сначала закреплённые' },
    ua: { private: 'Особисті', admin: 'Для адміністратора', newNote: 'Нова нотатка', privateHint: 'Ідеї, плани й усе, що важливо не забути.', adminHint: 'Запитання та важливі деталі для адміністратора.', placeholder: 'Про що хочете зробити нотатку?', adminPlaceholder: 'Що потрібно передати адміністратору?', empty: 'Тут місце для ваших ідей', emptyAdmin: 'Поки немає нотаток для адміністратора', emptyHint: 'Створіть першу нотатку — вона з’явиться тут.', characters: 'симв.', unpin: 'Відкріпити', cancel: 'Скасувати', order: 'Спочатку закріплені' },
    en: { private: 'Personal', admin: 'For administrator', newNote: 'New note', privateHint: 'Ideas, plans and everything worth remembering.', adminHint: 'Questions and important details for the administrator.', placeholder: 'What would you like to remember?', adminPlaceholder: 'What should the administrator know?', empty: 'A little space for your ideas', emptyAdmin: 'No notes for the administrator yet', emptyHint: 'Create your first note — it will appear here.', characters: 'chars', unpin: 'Unpin', cancel: 'Cancel', order: 'Pinned first' },
  }[copy.lang];
  // Older Important / Follow-up notes belong to the personal category.
  const inCategory = (note: LocalNote, value: typeof category) => (note.type === 'Visible to Admin' ? 'Visible to Admin' : 'Private') === value;
  const visibleNotes = localNotes.filter(note => inCategory(note, category)).sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const form = drafts[category];
  const updateDraft = (patch: Partial<typeof form>) => setDrafts(prev => ({ ...prev, [category]: { ...prev[category], ...patch } }));
  const textLength = form.text.trim().length;
  const submit = async () => {
    if (!textLength || savingRef.current) return;
    const savedCategory = category;
    savingRef.current = true;
    setSaving(true);
    try {
      const ok = await onSaveNote({ target, targetId, type: savedCategory, text: form.text.trim(), attachmentLabel: '', pinned: form.pinned });
      if (ok) setDrafts(prev => ({ ...prev, [savedCategory]: { text: '', pinned: false } }));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };
  return (
    <section className="teacher-notes" aria-label={copy.notes}>
      <div className="teacher-notes__categories" role="group" aria-label={copy.noteType}>
        {(['Private', 'Visible to Admin'] as const).map(value => (
          <button key={value} type="button" aria-pressed={category === value} onClick={() => setCategory(value)}>
            <span>{value === 'Private' ? ui.private : ui.admin}</span>
            <b>{localNotes.filter(note => inCategory(note, value)).length}</b>
          </button>
        ))}
      </div>
      <div className="teacher-notes__layout">
        <form className="teacher-notes__composer" onSubmit={event => { event.preventDefault(); void submit(); }}>
          <div className="teacher-notes__composer-heading">
            <span className="teacher-notes__pencil"><img src="/home/sticker-pencil.png" alt="" /></span>
            <label htmlFor={`note-draft-${targetId}`}>{ui.newNote}</label>
          </div>
          <p className="teacher-notes__hint">{category === 'Private' ? ui.privateHint : ui.adminHint}</p>
          <textarea id={`note-draft-${targetId}`} value={form.text} disabled={saving} onChange={event => updateDraft({ text: event.target.value })} placeholder={category === 'Private' ? ui.placeholder : ui.adminPlaceholder} />
          <div className="teacher-notes__draft-tools">
            <button type="button" className="teacher-notes__pin-draft" aria-pressed={form.pinned} disabled={saving} onClick={() => updateDraft({ pinned: !form.pinned })}>
              <Pin size={15} aria-hidden="true" />{form.pinned ? copy.pinned : copy.pinNote}
            </button>
            <span className="teacher-notes__counter">{textLength} {ui.characters}</span>
          </div>
          <button type="submit" className="teacher-notes__save" disabled={!textLength || saving} aria-busy={saving}>
            {saving ? <LoaderCircle size={18} className="teacher-notes__spinner" aria-hidden="true" /> : <Plus size={19} aria-hidden="true" />}
            {saving ? copy.saving : copy.saveNote}
          </button>
        </form>
        <div className="teacher-notes__collection">
          <div className="teacher-notes__list-heading">
            <span>{copy.recentNotes} <b>{visibleNotes.length}</b></span>
            <span className="teacher-notes__order"><Pin size={13} aria-hidden="true" />{ui.order}</span>
          </div>
          {visibleNotes.length ? (
            <div className="teacher-notes__list">
              {visibleNotes.map(note => <NoteRow key={note.id} note={note} copy={copy} unpinLabel={ui.unpin} onTogglePin={onTogglePin} onRequestDelete={onDeleteNote ? setDeleteCandidate : undefined} />)}
            </div>
          ) : (
            <div className="teacher-notes__empty">
              <h3>{category === 'Private' ? ui.empty : ui.emptyAdmin}</h3>
              <p>{ui.emptyHint}</p>
            </div>
          )}
        </div>
      </div>
      <NoteAlertDialog.Root open={Boolean(deleteCandidate)} onOpenChange={open => { if (!open) setDeleteCandidate(null); }}>
        <NoteAlertDialog.Portal>
          <NoteAlertDialog.Overlay className="app-modal-backdrop teacher-notes__overlay" />
          <NoteAlertDialog.Content className="app-modal-surface teacher-notes teacher-notes__dialog glass">
            <span className="teacher-notes__delete-icon"><Trash2 size={24} aria-hidden="true" /></span>
            <NoteAlertDialog.Title>{copy.deleteNoteConfirm}</NoteAlertDialog.Title>
            <NoteAlertDialog.Description className="teacher-notes__delete-preview">{deleteCandidate?.text}</NoteAlertDialog.Description>
            <div className="teacher-notes__dialog-actions">
              <NoteAlertDialog.Cancel className="teacher-notes__cancel">{ui.cancel}</NoteAlertDialog.Cancel>
              <NoteAlertDialog.Action className="app-delete-confirm" onClick={() => { if (deleteCandidate) onDeleteNote?.(deleteCandidate.id); }}>{copy.deleteNote}</NoteAlertDialog.Action>
            </div>
          </NoteAlertDialog.Content>
        </NoteAlertDialog.Portal>
      </NoteAlertDialog.Root>
    </section>
  );
}

function ProfilePage({ workspace, lang, copy, onRefresh, showToast }: { workspace: TeacherWorkspace; lang: Lang; copy: typeof copyByLang.ru; onRefresh: () => Promise<void>; showToast: (message: string) => void }) {
  const teacher = workspace.teacher!;
  const languageOptions = [
    { value: 'Ukrainian', label: copy.languageUkrainian },
    { value: 'Russian', label: copy.languageRussian },
    { value: 'English', label: copy.languageEnglish },
  ];
  const normalizeLanguages = (values: string[]) => languageOptions
    .filter(option => values.some(value => {
      const normalized = value.toLowerCase();
      return [option.value.toLowerCase(), option.label.toLowerCase()].includes(normalized);
    }))
    .map(option => option.value);
  const [form, setForm] = useState({ firstName: teacher.firstName, lastName: teacher.lastName, phone: teacher.phone || '' });
  const [languageDraft, setLanguageDraft] = useState<string[]>(() => normalizeLanguages(teacher.teachingLanguages));
  const [busy, setBusy] = useState(false);
  const toggleLanguage = (value: string) => {
    setLanguageDraft(prev => prev.includes(value) ? prev.filter(item => item !== value) : [...prev, value]);
  };
  const save = async () => {
    setBusy(true);
    try {
      await updateOwnTeacherProfile(teacher.id, { firstName: form.firstName, lastName: form.lastName, phone: form.phone, teachingLanguages: languageDraft });
      await onRefresh();
      showToast(copy.saved);
    } catch (error) {
      showToast(error instanceof Error ? error.message : copy.failed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="teacher-profile">
      <div className="teacher-profile__layout">
        <TeacherAvatarUploader teacher={teacher} lang={lang} onSaved={async message => { await onRefresh(); showToast(message); }} />
        <form className="teacher-profile__panel teacher-profile__form" onSubmit={event => { event.preventDefault(); if (!busy) void save(); }}>
          <div className="teacher-profile__section-heading">
            <h3>{copy.personalInformation}</h3>
            <span className="teacher-profile__role">{copy.noteTargets.Teacher}</span>
          </div>
          <div className="teacher-profile__fields">
            <label className="teacher-profile__field">
              <span>{copy.firstName}</span>
              <input name="firstName" autoComplete="given-name" required value={form.firstName} disabled={busy} onChange={event => setForm(prev => ({ ...prev, firstName: event.target.value }))} />
            </label>
            <label className="teacher-profile__field">
              <span>{copy.lastName}</span>
              <input name="lastName" autoComplete="family-name" required value={form.lastName} disabled={busy} onChange={event => setForm(prev => ({ ...prev, lastName: event.target.value }))} />
            </label>
            <label className="teacher-profile__field">
              <span>{copy.phone}</span>
              <input name="phone" type="tel" autoComplete="tel" value={form.phone} disabled={busy} onChange={event => setForm(prev => ({ ...prev, phone: event.target.value }))} />
            </label>
            <div className="teacher-profile__field">
              <span>{copy.email}</span>
              <div className="teacher-profile__email"><Lock size={16} aria-hidden="true" /><span>{teacher.email}</span></div>
            </div>
          </div>
          <fieldset className="teacher-profile__languages" disabled={busy}>
            <legend>{copy.teacherLanguages}</legend>
            <div className="teacher-profile__language-options">
              {languageOptions.map(option => {
                const selected = languageDraft.includes(option.value);
                return (
                  <button key={option.value} type="button" aria-pressed={selected} onClick={() => toggleLanguage(option.value)} className="teacher-profile__language">
                    <span>{option.label}</span>
                    <span className="teacher-profile__language-check" aria-hidden="true">{selected && <CheckCircle2 size={17} />}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="teacher-profile__footer">
            <button type="submit" disabled={busy} aria-busy={busy} className="teacher-profile__button teacher-profile__button--primary">
              {busy && <RefreshCw size={18} className="teacher-profile__spinner" aria-hidden="true" />}
              {busy ? copy.saving : copy.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function lessonsForStudentAnalytics(workspace: TeacherWorkspace, student: TeacherStudent) {
  return workspace.lessons
    .filter(lesson => {
      if (lesson.studentId === student.id) return true;
      const group = groupForLesson(workspace, lesson);
      return Boolean(group?.studentIds.includes(student.id));
    })
    .sort((a, b) => dateValue(a) - dateValue(b));
}

function averageValue(values: Array<number | null | undefined>) {
  const clean = values.filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
  if (!clean.length) return null;
  return Math.round((clean.reduce((sum, value) => sum + value, 0) / clean.length) * 10) / 10;
}

function ratingLabel(value: number | null, copy: TeacherCopy) {
  if (value === null) return copyMissing(copy);
  return `${value}/5`;
}

function percentFromCount(done: number, total: number) {
  if (!total) return 0;
  return Math.round((done / total) * 100);
}

function compactDate(value: string | null | undefined, copy: TeacherCopy) {
  return value ? formatTeacherDate(value, copy.lang, false) : copyMissing(copy);
}

function HomeworkHistoryIcon({ status }: { status: HomeworkFilter }) {
  const Icon = {
    Reviewed: Check,
    'Not Submitted': X,
    'Needs Review': Search,
    'Revision Requested': FilePenLine,
    Late: Clock3,
  }[status];
  return <span className="teacher-student-history__icon" aria-hidden="true"><Icon size={22} /></span>;
}

function StudentProfile({ student, workspace, copy, onOpenLesson }: { student: TeacherStudent; workspace: TeacherWorkspace; copy: TeacherCopy; onOpenLesson: (lesson: TeacherLesson) => void }) {
  const group = groupForStudent(workspace, student.id);
  const lessons = lessonsForStudentAnalytics(workspace, student);
  const homework = workspace.homeworks.filter(item => item.studentId === student.id).sort((a, b) => (b.dueDate || '').localeCompare(a.dueDate || ''));
  const completedLessons = lessons.filter(lesson => lesson.status === 'completed' || lesson.isConducted).length;
  const submittedHomework = homework.filter(item => ['reviewed', 'submitted', 'revision_requested'].includes(item.reviewStatus) || Boolean(item.submittedAt || item.checkedAt)).length;
  const reviewedHomework = homework.filter(item => item.reviewStatus === 'reviewed' || Boolean(item.checkedAt));
  const averageHomeworkRating = averageValue(reviewedHomework.map(item => item.starRating));
  const averageLessonRating = averageValue(workspace.grades.filter(grade => grade.studentId === student.id).map(grade => grade.score));
  const lessonHistory = lessons.slice().sort((a, b) => dateValue(b) - dateValue(a)).slice(0, 8);
  const homeworkHistory = homework.slice(0, 8);
  const lastLesson = lessons.filter(lesson => dateValue(lesson) <= Date.now()).sort((a, b) => dateValue(b) - dateValue(a))[0] || student.lastLesson;
  const nextLesson = lessons.filter(lesson => dateValue(lesson) >= Date.now() && !['completed', 'cancelled'].includes(lesson.status)).sort((a, b) => dateValue(a) - dateValue(b))[0] || student.nextLesson;
  const homeworkCompletion = student.homeworkCompletion || percentFromCount(submittedHomework, homework.length);
  const activityDates = lessonHistory.slice().reverse().map(lesson => ({
    label: lesson.date ? formatTeacherDate(lesson.date, copy.lang, false).split(' ').slice(0, 2).join(' ') : lesson.day || copy.lesson,
    value: lesson.status === 'completed' || lesson.isConducted ? 100 : lesson.status === 'cancelled' ? 18 : 52,
  }));
  return (
    <div className="teacher-student-analytics">
      <section className="teacher-student-analytics__profile">
        <div className="teacher-student-analytics__profile-top">
          <p className="teacher-student-analytics__eyebrow">{copy.studentAnalytics}</p>
        </div>
        <div className="teacher-student-analytics__identity-row">
          <div className="teacher-student-analytics__identity">
            <div className="teacher-student-analytics__avatar">
              <TeacherAvatar avatarId={student.avatarId} name={student.name} size="lg" />
            </div>
            <div className="teacher-student-analytics__name">
              <h1>{student.name}</h1>
              <p>{student.email}</p>
            </div>
          </div>
          <div className="teacher-student-analytics__tags">
            <span className="teacher-student-analytics__tag teacher-student-analytics__tag--level">{student.level || copyMissing(copy)}</span>
            <span className="teacher-student-analytics__tag">{copy.groupLabel}: <b>{group?.name || copy.individualLessons}</b></span>
            <span className="teacher-student-analytics__tag">{copy.course}: <b>{student.course || group?.course || copyMissing(copy)}</b></span>
          </div>
        </div>
        <p className="teacher-student-analytics__notice">{copy.analyticsDescription}</p>
      </section>
      <section className="teacher-student-metrics">
        <MetricCard label={copy.attendance} value={`${student.attendance}%`} />
        <MetricCard label={copy.completedLessonsMetric} value={completedLessons} />
        <MetricCard label={copy.completedHomeworkMetric} value={submittedHomework} />
        <MetricCard label={copy.averageHomeworkRating} value={ratingLabel(averageHomeworkRating, copy)} />
      </section>
      <section className="teacher-student-details">
        <InfoPill icon={Star} iconSrc="/dashboard/rating-user-star.png?v=20260815" label={copy.averageLessonRating} value={ratingLabel(averageLessonRating, copy)} prominent={averageLessonRating !== null} />
        <InfoPill icon={BookOpen} label={copy.currentUnit} value={group?.currentUnit || (nextLesson || lastLesson || lessons[0] ? lessonUnit(workspace, nextLesson || lastLesson || lessons[0], copy) : copyMissing(copy))} />
        <InfoPill icon={PlayCircle} label={copy.currentLesson} value={group?.currentLesson || (nextLesson || lastLesson || lessons[0] ? lessonNumberValue(workspace, nextLesson || lastLesson || lessons[0], copy) : copyMissing(copy))} />
        <InfoPill icon={Clock3} label={copy.lastLessonDate} value={lastLesson?.date ? formatTeacherDate(lastLesson.date, copy.lang, false) : formatLessonMoment(lastLesson, copy.lang)} detail={lastLesson?.date ? lastLesson.time : undefined} />
        <InfoPill icon={CalendarDays} label={copy.nextLessonDate} value={nextLesson?.date ? formatTeacherDate(nextLesson.date, copy.lang, false) : formatLessonMoment(nextLesson, copy.lang)} detail={nextLesson?.date ? nextLesson.time : undefined} />
      </section>
      <section className="grid gap-4 lg:grid-cols-3">
        <AnalyticsProgressCard title={copy.attendance} value={student.attendance} tone="green" />
        <AnalyticsProgressCard title={copy.homeworkCompletionChart} value={homeworkCompletion} />
        <LessonActivityCard title={copy.lessonActivity} points={activityDates} copy={copy} />
      </section>
      <section className="student-schedule teacher-student-history">
        <section className="student-schedule-surface" aria-label={copy.lessonHistory}>
          <h2 className="teacher-schedule-section-title">{copy.lessonHistory}</h2>
          <ul className="teacher-student-history__list">
            {lessonHistory.length ? lessonHistory.map(lesson => (
              <li key={lesson.id}>
                <button type="button" onClick={() => onOpenLesson(lesson)} className="student-schedule-card teacher-student-history__card teacher-student-history__lesson" data-status={lessonStatus(lesson)}>
                  <span className="teacher-student-history__icon" aria-hidden="true">
                    {lessonStatus(lesson) === 'Completed' ? <Check size={22} /> : lessonStatus(lesson) === 'Upcoming' ? <CalendarDays size={22} /> : <BookOpen size={22} />}
                  </span>
                  <span className="teacher-student-history__copy">
                    <span className="teacher-student-history__title">{lessonTopic(lesson, copy)}</span>
                    <span className="teacher-student-history__meta"><CalendarDays size={13} aria-hidden="true" />{formatLessonMoment(lesson, copy.lang)}</span>
                    <span className="teacher-student-history__meta"><Users size={13} aria-hidden="true" />{lessonTarget(workspace, lesson)}</span>
                  </span>
                  <span className="student-schedule-status teacher-student-history__status" data-status={lessonStatus(lesson)}>{statusLabel(lessonStatus(lesson), copy)}</span>
                  <ChevronRight className="teacher-student-history__arrow" size={17} aria-hidden="true" />
                </button>
              </li>
            )) : <li className="teacher-student-history__empty">{copy.noHistory}</li>}
          </ul>
        </section>
        <section className="student-schedule-surface" aria-label={copy.homeworkHistory}>
          <h2 className="teacher-schedule-section-title">{copy.homeworkHistory}</h2>
          <ul className="teacher-student-history__list">
            {homeworkHistory.length ? homeworkHistory.map(item => (
              <li key={item.id}>
                <article className="student-schedule-card teacher-student-history__card" data-status={homeworkState(item)}>
                  <HomeworkHistoryIcon status={homeworkState(item)} />
                  <div className="teacher-student-history__copy">
                    <h3 className="teacher-student-history__title">{item.title}</h3>
                    <span className="teacher-student-history__meta"><CalendarDays size={13} aria-hidden="true" />{compactDate(item.dueDate || item.scheduledDate, copy)}</span>
                    <span className="teacher-student-history__meta teacher-student-history__rating"><img className="teacher-student-history__rating-star" src="/dashboard/rating-user-star.png?v=20260815" alt="" aria-hidden="true" draggable={false} />{item.starRating ? <strong>{item.starRating}/5</strong> : copyMissing(copy)}</span>
                  </div>
                  <span className="student-schedule-status teacher-student-history__status" data-status={homeworkState(item)}>{statusLabel(homeworkState(item), copy)}</span>
                </article>
              </li>
            )) : <li className="teacher-student-history__empty">{copy.noHistory}</li>}
          </ul>
        </section>
      </section>
      <section className="student-schedule teacher-schedule" aria-label={copy.assignedLessons}>
        <div className="student-schedule-surface">
          <h2 className="teacher-schedule-section-title">{copy.assignedLessons}</h2>
          {lessons.length ? (
            <ul className="student-schedule-list">
              {lessons.map(lesson => <li key={lesson.id}><TeacherScheduleLessonCard workspace={workspace} lesson={lesson} lang={copy.lang} onOpenLesson={onOpenLesson} showOpen /></li>)}
            </ul>
          ) : <SmallMessage text={copy.noHistory} />}
        </div>
      </section>
    </div>
  );
}

function AnalyticsProgressCard({ title, value, tone = 'purple' }: { title: string; value: number; tone?: 'purple' | 'green' }) {
  const percent = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  return (
    <motion.section data-tone={tone} whileHover={{ y: -4, transition: { duration: 0.12 } }} className={cardClass('teacher-analytics-progress p-4 transition-shadow hover:shadow-[0_20px_55px_rgba(126,87,194,0.13)]')}>
      <div className="teacher-analytics-progress__header">
        <h3 className="font-display text-lg font-black text-purple-700">{title}</h3>
        <span className={`font-display text-2xl font-black ${tone === 'green' ? 'text-emerald-700' : 'text-purple-700'}`}>{percent}%</span>
      </div>
      <div className="teacher-analytics-progress__chart" role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
        <div className="teacher-analytics-progress__plot" aria-hidden="true">
          <div className="teacher-analytics-progress__track"><div className="teacher-analytics-progress__fill" style={{ width: `${percent}%` }} /></div>
        </div>
        <div className="teacher-analytics-progress__axis" aria-hidden="true">{[0, 25, 50, 75, 100].map(tick => <span key={tick}>{tick}%</span>)}</div>
      </div>
    </motion.section>
  );
}

function LessonActivityCard({ title, points, copy }: { title: string; points: Array<{ label: string; value: number }>; copy: TeacherCopy }) {
  const values = points.length ? points : [{ label: copyMissing(copy), value: 0 }];
  return (
    <motion.section whileHover={{ y: -4, transition: { duration: 0.12 } }} className={cardClass('p-4 transition-shadow hover:shadow-[0_20px_55px_rgba(126,87,194,0.13)]')}>
      <h3 className="mb-3 font-display text-lg font-black text-purple-700">{title}</h3>
      <div className="flex h-24 items-end gap-2 rounded-3xl border border-purple-100 bg-gradient-to-br from-white via-blue-50/50 to-pink-50/50 p-3">
        {values.map((point, index) => (
          <div key={`${point.label}-${index}`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <motion.div
              initial={{ height: 8 }}
              animate={{ height: `${Math.max(8, Math.min(100, point.value))}%` }}
              transition={{ duration: 0.35, delay: index * 0.03 }}
              className="teacher-lesson-activity__bar w-full rounded-t-2xl"
            />
          </div>
        ))}
      </div>
      <div className="mt-2 grid gap-1" style={{ gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` }}>
        {values.map((point, index) => <span key={`${point.label}-label-${index}`} className="teacher-lesson-activity__date truncate text-center font-body text-[10px] font-700">{point.label}</span>)}
      </div>
    </motion.section>
  );
}

function LessonCard({ workspace, lesson, copy, onOpen, onStart }: { workspace: TeacherWorkspace; lesson: TeacherLesson; copy: typeof copyByLang.ru; onOpen: () => void; onStart?: () => void }) {
  const group = groupForLesson(workspace, lesson);
  const status = lessonStatus(lesson);
  const students = studentsForLesson(workspace, lesson);
  const date = lesson.date ? dateFromIso(lesson.date) : null;
  const validDate = date && !Number.isNaN(date.getTime()) ? date : null;
  const target = group?.name || students.map(student => student.name).join(', ') || copyMissing(copy);
  const course = lessonCourse(workspace, lesson);
  const details = [
    { label: copy.course, value: course === missingValue.en ? copyMissing(copy) : course },
    { label: copy.unit, value: lessonUnit(workspace, lesson, copy) },
    { label: copy.lesson, value: lessonNumberValue(workspace, lesson, copy) },
  ];
  return (
    <article className="teacher-lessons__card" data-status={status}>
      <div className="teacher-lessons__card-top">
        <span className="teacher-lessons__type">{lessonTypeLabel(lesson, copy)}</span>
        <span className="teacher-lessons__status">{status === 'Completed' ? <CheckCircle2 size={13} aria-hidden="true" /> : <span aria-hidden="true" />}{statusLabel(status, copy)}</span>
      </div>
      <div className="teacher-lessons__card-main">
        <div className="teacher-lessons__date" aria-label={validDate ? formatTeacherDate(lesson.date, copy.lang, false) : copyMissing(copy)}>
          {validDate ? <><span>{validDate.toLocaleDateString(langLocale(copy.lang), { month: 'short' }).replace(/\.$/, '')}</span><strong>{validDate.getDate()}</strong><small>{validDate.getFullYear()}</small></> : <CalendarDays size={30} aria-hidden="true" />}
        </div>
        <div className="teacher-lessons__topic">
          <p className="teacher-lessons__weekday">{validDate ? validDate.toLocaleDateString(langLocale(copy.lang), { weekday: 'long' }) : copyMissing(copy)}</p>
          <h3>{lessonTopic(lesson, copy)}</h3>
          <div className="teacher-lessons__student"><Users size={15} aria-hidden="true" /><span>{target}</span></div>
        </div>
      </div>
      {group && students.length > 0 && <p className="teacher-lessons__roster"><span>{copy.students}:</span> {students.map(student => student.name).join(', ')}</p>}
      <dl className="teacher-lessons__details">{details.map(detail => <div key={detail.label}><dt>{detail.label}</dt><dd>{detail.value}</dd></div>)}</dl>
      <footer className="teacher-lessons__card-footer">
        <div className="teacher-lessons__time"><span><Clock3 size={18} aria-hidden="true" />{lesson.time || copyMissing(copy)}</span>{Boolean(lesson.durationMinutes || group?.lessonDurationMinutes) && <small>{lesson.durationMinutes || group?.lessonDurationMinutes} {copy.minutesShort}</small>}</div>
        <div className="teacher-lessons__actions">
          <button type="button" onClick={onOpen} className="teacher-lessons__open">{copy.openLesson}<ChevronRight size={17} aria-hidden="true" /></button>
          {status === 'Ready' && onStart && <button type="button" onClick={onStart} className="teacher-lessons__start"><PlayCircle size={17} aria-hidden="true" />{copy.startLesson}</button>}
        </div>
      </footer>
    </article>
  );
}

function HomeworkReviewCard({ workspace, homework, copy, onSaveReview, onUpdateDueDate }: { workspace: TeacherWorkspace; homework: TeacherHomework; copy: TeacherCopy; onSaveReview: (homework: TeacherHomework, patch: { teacherComment?: string; resultPercent?: number | null; starRating?: number | null; status?: 'reviewed' | 'revision_requested' }) => Promise<void>; onUpdateDueDate: (homework: TeacherHomework, dueDate: string | null) => Promise<void> }) {
  const [comment, setComment] = useState(homework.teacherComment || '');
  const [stars, setStars] = useState(homework.starRating || 0);
  const [dueDate, setDueDate] = useState(homework.dueDate || '');
  const [openWork, setOpenWork] = useState(false);
  const [openingSubmission, setOpeningSubmission] = useState(false);
  const [workError, setWorkError] = useState('');
  const student = workspace.students.find(item => item.id === homework.studentId);
  const group = groupForStudent(workspace, homework.studentId);
  const studentSubmissionUrl = homework.submittedAttachmentUrl?.trim() || '';
  const studentSubmissionName = homework.submittedAttachmentName?.trim() || '';
  const hasInteractiveResult = !!homework.interactiveCompletedAt || homework.studentResult === 'Interactive completed' || homework.interactiveScorePercent != null;
  const hasStudentSubmission = !!studentSubmissionUrl || hasInteractiveResult;
  const attachments = [
    studentSubmissionName || studentSubmissionUrl,
    hasInteractiveResult ? `${copy.interactiveTask}: ${homework.interactiveScorePercent ?? homework.resultPercent ?? 100}%` : '',
  ].filter(Boolean);
  const meta = homeworkTypeMeta(homework.type, copy);
  useEffect(() => setDueDate(homework.dueDate || ''), [homework.dueDate]);
  const openStudentSubmission = async () => {
    setWorkError('');
    if (!studentSubmissionUrl) {
      setOpenWork(true);
      return;
    }
    setOpeningSubmission(true);
    const targetWindow = window.open('about:blank', '_blank');
    try {
      const url = await resolveFileUrl(studentSubmissionUrl);
      if (targetWindow) {
        targetWindow.opener = null;
        targetWindow.location.href = url;
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } catch (error) {
      console.error('open submitted homework failed', error);
      if (targetWindow) targetWindow.close();
      setWorkError(copy.failed);
      setOpenWork(true);
    } finally {
      setOpeningSubmission(false);
    }
  };
  const saveDraft = (status: 'reviewed' | 'revision_requested') => {
    void onSaveReview(homework, {
      teacherComment: comment,
      starRating: stars || null,
      status,
    });
  };
  const art: Record<string, string> = {
    homework: 'grades-homework-books.png', practice: 'grades-practice-target.png',
    grammar: 'grammar-book.png', listening: 'listening-headphones.png', checkpoint: 'grades-checkpoint-flag.png',
  };
  return (
    <article className="teacher-review__card">
      <div className="teacher-review__card-heading">
        <span className="teacher-review__art"><img src={`/dashboard/${art[homework.type] || 'grades-homework-books.png'}`} alt="" /></span>
        <div className="teacher-review__work-title">
          <span className="teacher-review__type">{meta.label}</span>
          <h3>{homework.title}</h3>
        </div>
      </div>
      <div className="teacher-review__student-row">
        <div className="teacher-review__student">
          <TeacherAvatar avatarId={student?.avatarId} name={student?.name || copy.student} size="sm" />
          <div><strong>{student?.name || copy.student}</strong><span>{group?.name || copy.individualLessons}</span></div>
        </div>
        <span className="teacher-review__badge" data-status={homeworkState(homework)}>{statusLabel(homeworkState(homework), copy)}</span>
      </div>
      <div className="teacher-review__resources">
        <button type="button" onClick={() => void openStudentSubmission()} disabled={openingSubmission || !hasStudentSubmission} className="teacher-review__open">
          {openingSubmission ? <LoaderCircle size={18} className="animate-spin" /> : <Eye size={18} aria-hidden="true" />}
          <span>{openingSubmission ? '...' : copy.openStudentSubmission}</span><ExternalLink size={15} aria-hidden="true" />
        </button>
        <div className="teacher-review__resource-links">
          {homework.externalLink && <button type="button" onClick={() => window.open(homework.externalLink!, '_blank', 'noopener,noreferrer')}>{copy.openAssignedMaterial}</button>}
          <button type="button" aria-expanded={openWork} onClick={() => setOpenWork(prev => !prev)}>{openWork ? copy.close : copy.attachments}{attachments.length > 0 && <b>{attachments.length}</b>}</button>
        </div>
      </div>
      {homework.type === 'checkpoint' ? (
        <div className="teacher-review__due-editor">
          <label htmlFor={`review-due-${homework.id}`}><CalendarDays size={15} aria-hidden="true" />{copy.lang === 'en' ? 'Due date' : copy.lang === 'ua' ? 'Здати до' : 'Сдать до'}</label>
          <div><HomeworkDueDate id={`review-due-${homework.id}`} value={dueDate} lang={copy.lang} onChange={setDueDate} />
            <button type="button" className="teacher-review__secondary" disabled={dueDate === (homework.dueDate || '')} onClick={() => void onUpdateDueDate(homework, dueDate || null)}>{copy.save}</button>
          </div>
        </div>
      ) : homework.dueDate && <div className="teacher-review__due"><CalendarDays size={15} aria-hidden="true" />{formatTeacherDate(homework.dueDate, copy.lang, false)}</div>}
      {openWork && <div className="teacher-review__details">
        <strong>{copy.studentSubmission}</strong>
        <p>{attachments.length ? attachments.join(' · ') : copy.noStudentSubmission}</p>
        {hasInteractiveResult && <div className="teacher-review__result"><span>{copy.interactiveTask}</span><b>{homework.interactiveScorePercent ?? homework.resultPercent ?? 100}%</b></div>}
        {workError && <p role="alert">{workError}</p>}
      </div>}
      <div className="teacher-review__feedback">
        <label htmlFor={`review-comment-${homework.id}`}>{copy.teacherComment}</label>
        <textarea id={`review-comment-${homework.id}`} value={comment} onChange={event => setComment(event.target.value)} placeholder={copy.shortFeedback} />
        <StarRating value={stars} onChange={setStars} copy={copy} />
      </div>
      <div className="teacher-review__actions">
        <button type="button" onClick={() => saveDraft('revision_requested')} className="teacher-review__secondary"><RefreshCw size={15} aria-hidden="true" />{copy.returnRevision}</button>
        <button type="button" onClick={() => saveDraft('reviewed')} className="teacher-review__done trial-booking-start-button shop-button-static-gradient">{copy.markDone}</button>
      </div>
    </article>
  );
}

function homeworkTypeMeta(type: string, copy: TeacherCopy) {
  const map: Record<string, { label: string; emoji: string; tone: string }> = {
    homework: { label: copy.homeworkContent, emoji: '📚', tone: 'border-purple-100 bg-purple-50 text-purple-700' },
    practice: { label: copy.practiceContent, emoji: '🎯', tone: 'border-emerald-100 bg-emerald-50 text-emerald-700' },
    grammar: { label: copy.grammarContent, emoji: '📝', tone: 'border-yellow-100 bg-yellow-50 text-yellow-700' },
    listening: { label: copy.listeningContent, emoji: '🎧', tone: 'border-cyan-100 bg-cyan-50 text-cyan-700' },
    checkpoint: { label: copy.lessonTabs['Unit Checkpoint'], emoji: '🏁', tone: 'border-amber-100 bg-amber-50 text-amber-700' },
  };
  return map[type] || { label: copy.homework, emoji: '📚', tone: 'border-purple-100 bg-purple-50 text-purple-700' };
}

function StarRating({ value, onChange, copy }: { value: number; onChange: (value: number) => void; copy: TeacherCopy }) {
  return (
    <div className="teacher-review__rating">
      <div className="teacher-review__rating-label"><span>{copy.stars}</span><b>{value}<span>/5</span></b></div>
      <div className="teacher-review__stars" role="group" aria-label={copy.stars}>
        {[1, 2, 3, 4, 5].map(star => (
          <button key={star} type="button" aria-label={`${star}/5`} aria-pressed={star <= value} onClick={() => onChange(star)}>
            <img src="/dashboard/rating-user-star.png?v=20260815" alt="" aria-hidden="true" draggable={false} />
          </button>
        ))}
      </div>
    </div>
  );
}

function StudentsList({ students, workspace, copy }: { students: TeacherStudent[]; workspace: TeacherWorkspace; copy: TeacherCopy }) {
  return (
    <section className="teacher-groups__students">
      <div className="teacher-groups__section-heading"><h2>{copy.studentsLabel}</h2><span>{students.length}</span></div>
      <div className="teacher-groups__student-grid">{students.map(student => <article key={student.id} className="teacher-groups__student-card">
        <div className="teacher-groups__student-header"><TeacherAvatar avatarId={student.avatarId} name={student.name} size="md" /><div><Link to={`/teacher/students/${student.id}`}>{student.name}</Link><p>{student.email}</p></div><span>{student.level || copyMissing(copy)}</span></div>
        <dl><div><dt>{copy.attendance}</dt><dd>{student.attendance}%</dd></div><div><dt>{copy.homework}</dt><dd>{workspace.homeworks.filter(item => item.studentId === student.id).length}</dd></div><div><dt>{copy.nextLessonTable}</dt><dd>{formatLessonMoment(student.nextLesson, copy.lang)}</dd></div></dl>
      </article>)}</div>
      {!students.length && <div className="teacher-groups__empty"><h3>{copy.noStudentMatches}</h3></div>}
    </section>
  );
}

function PageTitle({ title, description }: { title: string; description: string }) {
  return (
    <section>
      <h1 className="font-display text-3xl font-black text-purple-700 md:text-4xl">{title}</h1>
      {description && <p className="mt-1 font-body text-sm text-purple-400">{description}</p>}
    </section>
  );
}

function Panel({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={cardClass('p-5')}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-black text-purple-700">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function MetricCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="teacher-student-metric">
      <h3 className="teacher-student-metric__label">{label}</h3>
      <strong className="teacher-student-metric__value">{value}</strong>
    </div>
  );
}

function CompactEmpty({ icon: Icon, emoji, hideIcon = false, title, description }: { icon: typeof Users; emoji?: string; hideIcon?: boolean; title: string; description: string }) {
  return (
    <div className={`rounded-3xl border border-purple-100 bg-white/70 text-center shadow-sm ${hideIcon ? 'flex flex-col items-center justify-center px-6 py-12' : 'p-6'}`}>
      {!hideIcon && (emoji ? <div className="mb-3 text-4xl leading-none">{emoji}</div> : <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-100 text-purple-500"><Icon className="h-6 w-6" /></div>)}
      <h2 className="font-display text-xl font-black text-purple-700">{title}</h2>
      <p className="mt-1 font-body text-sm text-purple-400">{description}</p>
    </div>
  );
}

function SmallMessage({ text }: { text: string }) {
  return <div className="rounded-2xl border border-purple-100 bg-white/65 p-4 font-body text-sm text-purple-400 shadow-sm">{text}</div>;
}

function LessonRow({ workspace, lesson, copy, onOpen }: { workspace: TeacherWorkspace; lesson: TeacherLesson; copy: TeacherCopy; onOpen: () => void }) {
  const status = lessonStatus(lesson);
  const tone = dashboardLessonTone(status);
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      whileHover={{ y: -2, scale: 1.006, transition: { duration: 0.1 } }}
      whileTap={{ scale: 0.985, transition: { duration: 0.05 } }}
      className={`group relative grid w-full overflow-hidden rounded-3xl border bg-white/75 p-3 text-left shadow-sm transition-colors hover:bg-white md:grid-cols-[88px_1fr_auto] md:items-center ${tone.border}`}
    >
      <span className={`absolute bottom-0 left-0 top-0 w-1.5 ${tone.bar}`} />
      <div className={`ml-2 rounded-2xl px-3 py-2 text-center ${tone.time}`}>
        <div className="font-display text-lg font-black">{lesson.time || '--:--'}</div>
        <div className="font-body text-[10px] font-900 uppercase opacity-70">{formatTeacherDate(lesson.date, copy.lang, false).split(' ')[0]}</div>
      </div>
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-lg leading-none">{tone.emoji}</span>
          <div className="truncate font-body text-sm font-900 text-purple-700">{lessonTarget(workspace, lesson)}</div>
        </div>
        <div className="mt-1 truncate font-body text-xs text-purple-400">{lesson.topic || lesson.title}</div>
      </div>
      <div className="flex justify-start md:justify-end">{statusBadge(status, copy)}</div>
    </motion.button>
  );
}

function dashboardLessonTone(status: string) {
  if (status === 'Cancelled') return { emoji: '⛔', border: 'border-red-200', bar: 'bg-red-400', time: 'bg-red-50 text-red-600' };
  if (status === 'Rescheduled') return { emoji: '🟡', border: 'border-yellow-200', bar: 'bg-yellow-400', time: 'bg-yellow-50 text-yellow-700' };
  if (status === 'Completed') return { emoji: '✅', border: 'border-emerald-200', bar: 'bg-emerald-400', time: 'bg-emerald-50 text-emerald-700' };
  return { emoji: '🗓️', border: 'border-purple-100', bar: 'bg-purple-300', time: 'bg-purple-50 text-purple-700' };
}

function FilterSearch({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <section className={cardClass('p-4')}>
      <div className="relative">
        <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-purple-300" />
        <input value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} className="h-12 w-full rounded-2xl border-2 border-pink-100 bg-white/80 pl-10 pr-4 font-body text-sm text-purple-700 outline-none" />
      </div>
    </section>
  );
}

function Tabs<T extends string>({ tabs, active, setActive, getLabel }: { tabs: readonly T[]; active: T; setActive: (value: T) => void; getLabel?: (value: T) => string }) {
  return (
    <div className="flex gap-2 overflow-x-auto rounded-3xl border border-white/70 bg-white/65 p-2 shadow-sm">
      {tabs.map(tab => <button key={tab} type="button" onClick={() => setActive(tab)} className={`min-w-max rounded-2xl px-4 py-2.5 font-body text-sm font-900 ${active === tab ? 'bg-gradient-to-r from-pink-400 to-purple-400 text-white shadow-md' : 'text-purple-600 hover:bg-white/80'}`}>{getLabel ? getLabel(tab) : tab}</button>)}
    </div>
  );
}

function InfoLine({ label, value }: { label: string; value: string | number }) {
  return <div className="flex justify-between gap-3"><span>{label}</span><b className="text-right text-purple-700">{value}</b></div>;
}

function InfoPill({ icon: Icon, iconSrc, label, value, detail, prominent = false }: { icon: typeof Star; iconSrc?: string; label: string; value: string | number; detail?: string; prominent?: boolean }) {
  return (
    <article className="teacher-student-detail" data-prominent={prominent}>
      <div className="teacher-student-detail__heading">{iconSrc ? <img className="teacher-student-detail__star" src={iconSrc} alt="" aria-hidden="true" draggable={false} /> : <Icon size={16} aria-hidden="true" />}<h3>{label}</h3></div>
      <div className="teacher-student-detail__content">
        <div className="teacher-student-detail__value">{value}</div>
        {detail && <span className="teacher-student-detail__time"><Clock3 size={12} aria-hidden="true" />{detail.slice(0, 5)}</span>}
      </div>
    </article>
  );
}

function Field({ label, value, onChange, type = 'text' }: { label: string; value: string; onChange: (value: string) => void; type?: string }) {
  return (
    <label className="block">
      <span className="mb-2 block font-body text-sm font-900 text-purple-600">{label}</span>
      <input type={type} value={value} onChange={event => onChange(event.target.value)} className="h-12 w-full rounded-2xl border-2 border-pink-100 bg-white/80 px-4 font-body text-sm text-purple-700 outline-none" />
    </label>
  );
}

function NoteRow({ note, copy, unpinLabel, onTogglePin, onRequestDelete }: { note: LocalNote; copy: TeacherCopy; unpinLabel: string; onTogglePin?: (id: string) => void; onRequestDelete?: (note: LocalNote) => void }) {
  return (
    <article className="teacher-notes__card" data-pinned={Boolean(note.pinned)} data-admin={note.type === 'Visible to Admin'}>
      <div className="teacher-notes__card-top">
        <span className="teacher-notes__badge">{noteTypeLabel(note.type, copy)}</span>
        <div className="teacher-notes__card-actions">
          {onTogglePin && <button type="button" className="teacher-notes__icon-button" aria-pressed={Boolean(note.pinned)} aria-label={note.pinned ? unpinLabel : copy.pinNote} title={note.pinned ? unpinLabel : copy.pinNote} onClick={() => onTogglePin(note.id)}>{note.pinned ? <PinOff size={17} /> : <Pin size={17} />}</button>}
          {onRequestDelete && <button type="button" className="teacher-notes__icon-button teacher-notes__remove" aria-label={copy.deleteNote} title={copy.deleteNote} onClick={() => onRequestDelete(note)}><Trash2 size={17} /></button>}
        </div>
      </div>
      <p className="teacher-notes__text">{note.text}</p>
      <div className="teacher-notes__card-footer">
        <time dateTime={note.createdAt}><Clock3 size={13} aria-hidden="true" />{formatTeacherDate(note.createdAt, copy.lang)}</time>
        {note.pinned && <span><Pin size={12} aria-hidden="true" />{copy.pinned}</span>}
      </div>
    </article>
  );
}
