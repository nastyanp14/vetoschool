import type { TeacherNotification, TeacherSection } from './teacherNotificationTypes';

export type FeedCategory = 'work' | 'lessons' | 'school';

export function notificationCategory(item: TeacherNotification): FeedCategory {
  if (item.type === 'Lesson cancelled' || item.type === 'Lesson rescheduled') return 'lessons';
  if (item.kind === 'school' || item.type === 'Assigned group' || item.type === 'Admin message') return 'school';
  if (item.homeworkId || ['homework', 'revision', 'grade'].includes(item.kind)) return 'work';
  return 'lessons';
}

export function isHomeworkResubmission(submittedAt: number, revisionRequestedAt?: number) {
  return !!revisionRequestedAt && revisionRequestedAt < submittedAt;
}

export interface TeacherInboxRow {
  id: string;
  type: string;
  title: string;
  body?: string | null;
  payload?: { event_key?: string; source_type?: string; related_section?: string; event_date?: string } | null;
  read_at?: string | null;
  opened_at?: string | null;
  created_at: string;
  lesson_id?: string | null;
  homework_id?: string | null;
  student_id?: string | null;
  group_id?: string | null;
}

const schoolTypes: Record<string, string> = {
  admin_message: 'Admin message', assigned_group: 'Assigned group', assigned_student: 'Assigned student',
  lesson_rescheduled: 'Lesson rescheduled', lesson_cancelled: 'Lesson cancelled', system: 'School update',
};
const sections: TeacherSection[] = ['onlineClass', 'dashboard', 'schedule', 'groups', 'students', 'live', 'lessons', 'homework', 'notes', 'notifications', 'profile'];

export function decodeTeacherInbox(rows: TeacherInboxRow[]) {
  const states: Record<string, { read: boolean; opened: boolean; date?: string }> = {};
  const messages: TeacherNotification[] = [];
  for (const row of rows) {
    const eventKey = row.payload?.event_key || `school:${row.id}`;
    if (!states[eventKey]) states[eventKey] = { read: !!row.read_at, opened: !!row.opened_at, date: row.payload?.event_date || row.created_at };
    // Generated event rows store read/open state, not a second copy of the event.
    if (!schoolTypes[row.type] || (row.payload?.event_key && row.payload?.source_type && !['admin_message', 'assigned_group', 'assigned_student'].includes(row.type))) continue;
    if (row.type === 'system' && row.payload?.event_key) continue;
    const requestedSection = row.payload?.related_section as TeacherSection;
    const relatedSection = sections.includes(requestedSection) ? requestedSection
      : row.homework_id ? 'homework' : row.lesson_id ? 'schedule' : row.group_id ? 'groups' : row.student_id ? 'students' : 'notifications';
    messages.push({
      id: eventKey, databaseId: row.id, type: schoolTypes[row.type], kind: 'school',
      text: row.title || row.body || '', detail: row.title && row.body ? row.body : undefined,
      date: row.created_at, read: !!row.read_at, relatedSection,
      lessonId: row.lesson_id || undefined, homeworkId: row.homework_id || undefined,
      studentId: row.student_id || undefined, groupId: row.group_id || undefined,
    });
  }
  return { states, messages };
}

export function mergeTeacherNotifications(generated: TeacherNotification[], messages: TeacherNotification[], states: Record<string, { read: boolean }>) {
  const unique = new Map(generated.map(item => [item.id, item]));
  for (const item of messages) {
    if (item.lessonId && generated.some(event => event.lessonId === item.lessonId && event.type === item.type)) continue;
    if (!unique.has(item.id)) unique.set(item.id, item);
  }
  return [...unique.values()].map(item => ({ ...item, read: states[item.id]?.read ?? item.read }))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}
