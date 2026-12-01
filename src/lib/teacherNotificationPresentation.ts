import type { Lang } from './i18n';
import type { TeacherNotification } from './teacherNotificationTypes';

const labels = {
  ru: { 'Homework received': 'Новая работа', 'Revision received': 'Повторная сдача', 'Interactive test completed': 'Интерактивный тест пройден', 'Lesson cancelled': 'Урок отменён', 'Lesson rescheduled': 'Урок перенесён', 'Assigned group': 'Назначена группа', 'Assigned student': 'Назначен ученик', 'Admin message': 'Сообщение администрации', 'School update': 'Новости школы', 'Student lesson attendance': 'Посещаемость урока', 'Schedule change request': 'Запрос на перенос отправлен', 'Online lesson reminder': 'Скоро онлайн-урок', 'Lesson reminder': 'Скоро урок', 'Lesson is waiting to start': 'Время начинать урок', 'Waiting for student to join': 'Ожидаем ученика', 'Student joined online lesson': 'Ученик подключился', 'Student missed online lesson': 'Ученик не подключился' },
  ua: { 'Homework received': 'Нова робота', 'Revision received': 'Повторне подання', 'Interactive test completed': 'Інтерактивний тест пройдено', 'Lesson cancelled': 'Урок скасовано', 'Lesson rescheduled': 'Урок перенесено', 'Assigned group': 'Призначено групу', 'Assigned student': 'Призначено учня', 'Admin message': 'Повідомлення адміністрації', 'School update': 'Новини школи', 'Student lesson attendance': 'Відвідування уроку', 'Schedule change request': 'Запит на перенесення надіслано', 'Online lesson reminder': 'Незабаром онлайн-урок', 'Lesson reminder': 'Незабаром урок', 'Lesson is waiting to start': 'Час починати урок', 'Waiting for student to join': 'Очікуємо на учня', 'Student joined online lesson': 'Учень підключився', 'Student missed online lesson': 'Учень не підключився' },
  en: { 'Homework received': 'New submission', 'Revision received': 'Work resubmitted', 'Interactive test completed': 'Interactive test completed', 'Lesson cancelled': 'Lesson cancelled', 'Lesson rescheduled': 'Lesson rescheduled', 'Assigned group': 'Group assigned', 'Assigned student': 'Student assigned', 'Admin message': 'Message from the school', 'School update': 'School update', 'Student lesson attendance': 'Lesson attendance', 'Schedule change request': 'Reschedule request sent', 'Online lesson reminder': 'Online lesson starts soon', 'Lesson reminder': 'Lesson starts soon', 'Lesson is waiting to start': 'Time to start the lesson', 'Waiting for student to join': 'Waiting for student', 'Student joined online lesson': 'Student joined', 'Student missed online lesson': 'Student did not join' },
};
const actions = {
  ru: { review: 'Проверить работу', result: 'Посмотреть результат', start: 'Начать урок', join: 'Вернуться в урок', open: 'Открыть', schedule: 'К уроку', group: 'Открыть группу', student: 'Открыть ученика' },
  ua: { review: 'Перевірити роботу', result: 'Переглянути результат', start: 'Почати урок', join: 'Повернутися до уроку', open: 'Відкрити', schedule: 'До уроку', group: 'Відкрити групу', student: 'Відкрити учня' },
  en: { review: 'Review work', result: 'View result', start: 'Start lesson', join: 'Return to lesson', open: 'Open', schedule: 'View lesson', group: 'Open group', student: 'Open student' },
};
const attendance = {
  ru: { present: 'Присутствовал', late: 'Опоздал', 'connection issue': 'Проблемы с подключением', absent: 'Не подключился' },
  ua: { present: 'Був присутній', late: 'Запізнився', 'connection issue': 'Проблеми з підключенням', absent: 'Не підключився' },
  en: { present: 'Present', late: 'Late', 'connection issue': 'Connection issue', absent: 'Did not join' },
};

export function teacherNotificationLabel(item: TeacherNotification, lang: Lang) {
  return labels[lang][item.type as keyof typeof labels.ru] || ({ ru: 'Событие школы', ua: 'Подія школи', en: 'School event' })[lang];
}
export function teacherNotificationDetail(item: TeacherNotification, lang: Lang) {
  return attendance[lang][item.detail as keyof typeof attendance.ru] || item.detail;
}
export function teacherNotificationAction(item: TeacherNotification, lang: Lang) {
  const c = actions[lang];
  if (item.homeworkId) return item.kind === 'grade' ? c.result : c.review;
  if (item.type !== 'Student lesson attendance') {
    if (item.kind === 'live' || item.type === 'Waiting for student to join') return c.join;
    if (item.kind === 'waiting' || item.kind === 'started') return c.start;
  }
  if (item.relatedSection === 'groups' && item.groupId) return c.group;
  if (item.relatedSection === 'students' && item.studentId) return c.student;
  if (item.lessonId || item.conferenceId) return c.schedule;
  return c.open;
}
export function teacherNotificationSticker(item: TeacherNotification) {
  if (item.type === 'Assigned group' || item.type === 'Assigned student') return '/dashboard/teacher-nav-groups.png';
  if (item.kind === 'school') return '/dashboard/telegram-feature-bell.png';
  if (item.kind === 'grade') return '/dashboard/notifications/grade-star.png';
  if (item.kind === 'revision') return '/dashboard/checkpoint-revision-sticker.png';
  if (item.kind === 'homework') return '/dashboard/homework-pencil.png';
  return '/dashboard/schedule-calendar.png';
}
