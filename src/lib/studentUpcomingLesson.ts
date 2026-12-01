import type { ScheduleSlot } from './schedule';
import type { Conference } from '@/components/meet-management/model';

type UpcomingLesson = { id: string; title: string; startsAt: number; time: string; duration: number; live: boolean; roomId?: string; url?: string; conference: boolean };
export function selectUpcomingLesson(schedule: ScheduleSlot[], conferences: Conference[], now: number): UpcomingLesson | undefined {
  const linked = new Set(conferences.map(row => row.scheduleId).filter(Boolean));
  const lessons: UpcomingLesson[] = [];
  for (const row of conferences) {
    const startsAt = new Date(`${row.date}T${row.time}`).getTime();
    if (!Number.isFinite(startsAt) || !['active', 'scheduled'].includes(row.status)) continue;
    if (row.status !== 'active' && startsAt + row.duration * 60_000 <= now) continue;
    lessons.push({ id: row.id, title: row.title, startsAt, time: row.time.slice(0, 5), duration: row.duration, live: row.status === 'active', roomId: row.roomId, conference: true });
  }
  for (const slot of schedule) {
    if (!slot.date || linked.has(slot.id) || slot.isConducted || ['completed', 'cancelled', 'rescheduled', 'student_absent', 'teacher_absent'].includes(slot.status || '')) continue;
    const startsAt = new Date(`${slot.date}T${slot.time}`).getTime();
    const duration = slot.durationMinutes || 60;
    if (!Number.isFinite(startsAt) || startsAt + duration * 60_000 <= now) continue;
    lessons.push({ id: slot.id, title: slot.topic, startsAt, time: slot.time.slice(0, 5), duration, live: now >= startsAt, url: /^https:\/\//i.test(slot.onlineUrl || '') ? slot.onlineUrl! : undefined, conference: false });
  }
  return lessons.sort((a, b) => Number(b.live) - Number(a.live) || a.startsAt - b.startsAt || a.id.localeCompare(b.id))[0];
}
