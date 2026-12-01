import type { TeacherLesson, TeacherWorkspace } from './teachers';
import { scheduleDate, scheduleTime } from './studentSchedule';

const finished = (lesson: TeacherLesson) => lesson.isConducted || !!lesson.completedAt || lesson.status === 'completed';
const excluded = (lesson: TeacherLesson) => ['cancelled', 'rescheduled', 'student_absent', 'teacher_absent'].includes(lesson.status);
export const isOverviewLessonRunning = (lesson: TeacherLesson) => !finished(lesson) && !excluded(lesson) && (lesson.status === 'in_progress' || !!lesson.startedAt);
export const overviewLessonStartsAt = (lesson: TeacherLesson) => scheduleDate(lesson.date) && scheduleTime(lesson.time) !== '—'
  ? new Date(`${lesson.date}T${lesson.time}`).getTime() : NaN;

export function teacherOverview(workspace: TeacherWorkspace, now: number) {
  const today = new Date(now);
  const todayLessons = workspace.lessons.filter(lesson => {
    const date = scheduleDate(lesson.date);
    return date && date.toDateString() === today.toDateString() && !excluded(lesson);
  });
  const nextLesson = workspace.lessons.filter(lesson => !finished(lesson) && !excluded(lesson)
    && (isOverviewLessonRunning(lesson) || overviewLessonStartsAt(lesson) + (lesson.durationMinutes || 60) * 60_000 > now))
    .sort((a, b) => Number(isOverviewLessonRunning(b)) - Number(isOverviewLessonRunning(a)) || overviewLessonStartsAt(a) - overviewLessonStartsAt(b))[0];
  const activeStudents = workspace.students.filter(student => ['active', 'trial'].includes(student.statusLabel));
  const activeIds = new Set(activeStudents.map(student => student.id));
  const groups = workspace.groups.filter(group => group.studentIds.some(id => activeIds.has(id)));
  const groupedIds = new Set(groups.flatMap(group => group.studentIds));
  const reviewCount = workspace.homeworks.filter(item => {
    if (['reviewed', 'revision_requested'].includes(item.reviewStatus)) return false;
    if (item.interactiveCompletedAt || item.studentResult === 'Interactive completed' || item.interactiveScorePercent != null) return false;
    return item.reviewStatus === 'submitted' || (!item.checkedAt && !!item.submittedAt);
  }).length;
  return { nextLesson, todayTotal: todayLessons.length, todayCompleted: todayLessons.filter(finished).length, reviewCount,
    studentCount: activeStudents.length, groupCount: groups.length, individualCount: activeStudents.filter(student => !groupedIds.has(student.id)).length };
}
