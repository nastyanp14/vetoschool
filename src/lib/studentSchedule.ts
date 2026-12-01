import type { Lang } from './i18n';
import type { ScheduleSlot } from './schedule';

export const scheduleLocale = (lang: Lang) => lang === 'ua' ? 'uk-UA' : lang === 'ru' ? 'ru-RU' : 'en-GB';

export function scheduleDate(value?: string | null): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T12:00:00`);
  return Number.isFinite(date.getTime()) && date.getFullYear() === Number(value.slice(0, 4))
    && date.getMonth() + 1 === Number(value.slice(5, 7)) && date.getDate() === Number(value.slice(8, 10)) ? date : null;
}

export function scheduleTime(value: string): string {
  return /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value) ? value.slice(0, 5) : '—';
}

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export function scheduleWeekday(slot: ScheduleSlot, lang: Lang): string {
  const date = scheduleDate(slot.date);
  if (date) return date.toLocaleDateString(scheduleLocale(lang), { weekday: 'long' });
  const index = weekdays.findIndex(day => day.toLowerCase() === slot.day.trim().toLowerCase());
  return index < 0 ? slot.day : new Date(2026, 10, 1 + index, 12).toLocaleDateString(scheduleLocale(lang), { weekday: 'long' });
}

export type ScheduleState = 'completed' | 'cancelled' | 'rescheduled' | 'student_absent' | 'teacher_absent' | 'pending' | 'live' | 'scheduled';
export function scheduleState(slot: ScheduleSlot, now: number): ScheduleState {
  if (slot.isConducted || slot.status === 'completed') return 'completed';
  if (['cancelled', 'rescheduled', 'student_absent', 'teacher_absent'].includes(slot.status || '')) return slot.status as ScheduleState;
  const date = scheduleDate(slot.date);
  if (!date || scheduleTime(slot.time) === '—') return 'scheduled';
  const startsAt = new Date(`${slot.date}T${slot.time}`).getTime();
  if (startsAt + (slot.durationMinutes || 60) * 60_000 <= now) return 'pending';
  if (startsAt <= now) return 'live';
  return 'scheduled';
}

export function partitionStudentSchedule(slots: ScheduleSlot[], now: number) {
  const upcoming: ScheduleSlot[] = [];
  const history: ScheduleSlot[] = [];
  for (const slot of slots) (['scheduled', 'live'].includes(scheduleState(slot, now)) ? upcoming : history).push(slot);
  const timeValue = (slot: ScheduleSlot) => scheduleDate(slot.date)?.getTime() ?? null;
  const sort = (direction: number) => (a: ScheduleSlot, b: ScheduleSlot) => {
    const left = timeValue(a), right = timeValue(b);
    if (left === null || right === null) return left === right ? a.time.localeCompare(b.time) : left === null ? 1 : -1;
    return direction * (left - right || a.time.localeCompare(b.time));
  };
  return { upcoming: upcoming.sort(sort(1)), history: history.sort(sort(-1)) };
}
