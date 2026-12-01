import type { ContentItem } from './content';
import type { ScheduleSlot } from './schedule';
import type { Conference } from '@/components/meet-management/model';

export type StudentNotificationKind = 'revision' | 'grade' | 'homework' | 'comment' | 'reminder' | 'waiting' | 'started' | 'live' | 'completed' | 'missed';
export type StudentNotification = {
  id: string;
  kind: StudentNotificationKind;
  title: string;
  detail?: string;
  date: number;
  startsAt?: number;
  rating?: number;
  contentId?: string;
  roomId?: string;
  target: 'content' | 'schedule' | 'online-class';
};

function timestamp(value?: string | null) {
  const parsed = value ? new Date(value).getTime() : NaN;
  return Number.isFinite(parsed) ? parsed : 0;
}

function scheduleOutcome(slot: ScheduleSlot | undefined): 'completed' | 'missed' | undefined {
  if (!slot) return;
  if (['present', 'late'].includes(slot.attendanceStatus || '')) return 'completed';
  if (['absent_excused', 'absent_unexcused'].includes(slot.attendanceStatus || '') || slot.status === 'student_absent') return 'missed';
}

// Semantic fingerprints prevent unrelated content edits from resurfacing read events.
function fingerprint(value: string) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(36);
}

export function buildStudentNotifications({ content, schedule, conferences, now }: {
  content: ContentItem[]; schedule: ScheduleSlot[]; conferences: Conference[]; now: number;
}): StudentNotification[] {
  const result: StudentNotification[] = [];
  for (const item of content) {
    if (!item.unlocked) continue;
    const base = { title: item.title, contentId: item.id, target: 'content' as const };
    const checked = item.checkedAt || '';
    const date = timestamp(item.checkedAt) || timestamp(item.updatedAt) || timestamp(item.createdAt);
    if (item.type === 'homework') {
      result.push({ ...base, id: `homework:${item.id}`, kind: 'homework', date: timestamp(item.createdAt) });
    }
    if (item.homeworkStatus === 'revision_requested' || item.studentResult === 'Revision Requested') {
      result.push({ ...base, id: `revision:${item.id}:${checked}`, kind: 'revision', date });
    }
    if (item.starRating && item.starRating > 0) {
      result.push({ ...base, id: `grade:${item.id}:${checked}:${item.starRating}`, kind: 'grade', rating: item.starRating, date });
    }
    const comments = [...new Set([item.reviewComment?.trim(), item.teacherComment?.trim()].filter((text): text is string => !!text))];
    for (const comment of comments) {
      // Automatic completion feedback is not a message written by the teacher.
      if (comment === 'Интерактивное задание выполнено автоматически.') continue;
      result.push({ ...base, id: `comment:${item.id}:${checked}:${fingerprint(comment)}`, kind: 'comment', detail: comment, date });
    }
  }

  const linkedSchedules = new Set(conferences.map(row => row.scheduleId).filter(Boolean));
  for (const row of conferences) {
    const startsAt = timestamp(`${row.date}T${row.time}`);
    if (row.status === 'completed') {
      const linkedSlot = schedule.find(slot => slot.id === row.scheduleId);
      const kind = row.attendance === 'present' ? 'completed' : row.attendance === 'absent' ? 'missed' : scheduleOutcome(linkedSlot);
      const endedAt = timestamp(row.endedAt);
      if (kind && endedAt && endedAt <= now) result.push({ id: `${kind}:conference:${row.id}:${endedAt}`, kind, title: row.title,
        date: endedAt, startsAt, target: 'online-class' });
    } else if (row.status === 'active') {
      result.push({ id: `live:${row.id}:${row.startedAt || startsAt}`, kind: 'live', title: row.title,
        date: timestamp(row.startedAt) || startsAt, startsAt, roomId: row.roomId, target: 'online-class' });
    } else if (row.status === 'scheduled' && startsAt > 0 && startsAt - now <= 30 * 60_000) {
      const kind = now >= startsAt ? 'waiting' : 'reminder';
      result.push({ id: `${kind}:conference:${row.id}:${startsAt}`, kind, title: row.title,
        date: kind === 'waiting' ? startsAt : startsAt - 30 * 60_000, startsAt, target: 'online-class' });
    }
  }
  for (const slot of schedule) {
    if (!slot.date || linkedSchedules.has(slot.id)
      || ['cancelled', 'rescheduled', 'teacher_absent'].includes(slot.status || '')) continue;
    const startsAt = timestamp(`${slot.date}T${slot.time}`);
    const endsAt = startsAt + (slot.durationMinutes || 60) * 60_000;
    const isFinished = slot.isConducted || ['completed', 'student_absent'].includes(slot.status || '');
    if (!startsAt || startsAt - now > 30 * 60_000) continue;
    if (isFinished || now >= endsAt) {
      const kind = scheduleOutcome(slot);
      if (kind && startsAt <= now) result.push({ id: `${kind}:schedule:${slot.id}:${startsAt}`, kind, title: slot.topic,
        date: isFinished ? timestamp(slot.attendanceUpdatedAt) || startsAt : endsAt, startsAt, target: 'schedule' });
      continue;
    }
    const kind = now >= startsAt ? 'started' : 'reminder';
    result.push({ id: `${kind}:schedule:${slot.id}:${startsAt}`, kind, title: slot.topic,
      date: kind === 'started' ? startsAt : startsAt - 30 * 60_000, startsAt, target: 'schedule' });
  }
  return result.sort((a, b) => Number(b.kind === 'live') - Number(a.kind === 'live') || b.date - a.date || a.id.localeCompare(b.id));
}

export const notificationReadKey = (userId: string) => `vetoschool:student-notifications:read:${userId}`;
export const notificationDismissedKey = (userId: string) => `vetoschool:student-notifications:dismissed:${userId}`;

function loadNotificationIds(key: string): Set<string> {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(key) || '[]');
    return new Set(Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []);
  } catch { return new Set(); }
}

export function loadReadNotifications(userId: string) {
  return loadNotificationIds(notificationReadKey(userId));
}

export function loadDismissedNotifications(userId: string) {
  return loadNotificationIds(notificationDismissedKey(userId));
}

export function saveReadNotifications(userId: string, ids: Set<string>) {
  try { window.localStorage.setItem(notificationReadKey(userId), JSON.stringify([...ids])); } catch { /* Reading still works when storage is unavailable. */ }
}

export function saveDismissedNotifications(userId: string, ids: Set<string>) {
  try { window.localStorage.setItem(notificationDismissedKey(userId), JSON.stringify([...ids])); } catch { /* Clearing still works for the current session. */ }
}
