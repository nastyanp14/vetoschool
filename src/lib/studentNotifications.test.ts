import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildStudentNotifications, loadDismissedNotifications, loadReadNotifications, notificationDismissedKey, notificationReadKey, saveDismissedNotifications, saveReadNotifications } from './studentNotifications';
import type { ContentItem } from './content';
import type { Conference } from '@/components/meet-management/model';
import type { ScheduleSlot } from './schedule';

const now = new Date('2026-11-02T14:00:00').getTime();
const work: ContentItem = { id: 'work', moduleId: 'unit', type: 'homework', title: 'Hello', emoji: '', unlocked: true,
  createdAt: '2026-11-01T12:00:00', checkedAt: '2026-11-02T12:00:00', starRating: 4,
  teacherComment: 'Please try again', reviewComment: 'Please try again', homeworkStatus: 'revision_requested' };
const slot: ScheduleSlot = { id: 'slot', day: 'Monday', date: '2026-11-02', time: '14:20', topic: 'Animals', isConducted: false };
const conference: Conference = { id: 'conference', roomId: 'room', title: 'Live English', type: 'individual', teacherId: 'teacher', studentIds: ['student'],
  date: '2026-11-02', time: '14:20', duration: 60, description: '', status: 'scheduled', code: 'ABC', scheduleId: 'slot' };
const build = (content: ContentItem[] = [], schedule: ScheduleSlot[] = [], conferences: Conference[] = [], time = now) =>
  buildStudentNotifications({ content, schedule, conferences, now: time });

beforeEach(() => {
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('student notification events', () => {
  it('includes assignments, revisions, grades and unique teacher comments for unlocked work', () => {
    expect(build([work]).map(row => row.kind).sort()).toEqual(['comment', 'grade', 'homework', 'revision']);
    expect(build([{ ...work, unlocked: false }])).toEqual([]);
    expect(build([{ ...work, teacherComment: '', reviewComment: 'Интерактивное задание выполнено автоматически.' }]).some(row => row.kind === 'comment')).toBe(false);
  });
  it('keeps read identities stable through unrelated edits and changes them for a new review', () => {
    const before = build([work]);
    expect(build([{ ...work, updatedAt: '2026-11-02T13:59:00', submittedAt: '2026-11-02T13:58:00' }]).map(row => row.id)).toEqual(before.map(row => row.id));
    const read = new Set(before.map(row => row.id));
    const revised = build([{ ...work, checkedAt: '2026-11-02T14:00:00', starRating: 5, reviewComment: 'Great!', teacherComment: 'Great!' }]);
    expect(revised.filter(row => !read.has(row.id)).map(row => row.kind).sort()).toEqual(['comment', 'grade', 'revision']);
  });
  it('reminds within 30 minutes, changes at the start and expires after the lesson', () => {
    expect(build([], [slot], [], now - 11 * 60_000)).toEqual([]);
    const reminder = build([], [slot])[0];
    expect(reminder.kind).toBe('reminder');
    const started = build([], [slot], [], now + 20 * 60_000)[0];
    expect(started.kind).toBe('started');
    expect(started.id).not.toBe(reminder.id);
    expect(build([], [slot], [], now + 80 * 60_000)).toEqual([]);
  });
  it('ignores undated, completed, cancelled and rescheduled lessons', () => {
    expect(build([], [{ ...slot, date: null }, { ...slot, isConducted: true }, { ...slot, status: 'cancelled' }, { ...slot, status: 'rescheduled' }])).toEqual([]);
  });
  it('avoids duplicate reminders for linked conferences and requires active status to join', () => {
    expect(build([], [slot], [conference])).toHaveLength(1);
    expect(build([], [slot], [conference])[0].kind).toBe('reminder');
    expect(build([], [slot], [{ ...conference, status: 'cancelled' }])).toEqual([]);
    expect(build([], [], [conference], now + 21 * 60_000)[0]).toMatchObject({ kind: 'waiting', target: 'online-class' });
    const live = build([], [slot], [{ ...conference, status: 'active', startedAt: '2026-11-02T13:59:00' }]);
    expect(live).toHaveLength(1);
    expect(live[0]).toMatchObject({ kind: 'live', roomId: 'room' });
  });
  it('puts active conferences first, then newest events', () => {
    const rows = build([work, { ...work, id: 'new', checkedAt: '2026-11-02T13:55:00' }], [], [{ ...conference, status: 'active', startedAt: '2026-11-02T11:00:00' }]);
    expect(rows[0].kind).toBe('live');
    expect(rows[1].contentId).toBe('new');
  });
  it('reports completed Meet attendance once, using the actual end time', () => {
    const endedAt = '2026-11-02T13:59:00';
    const completed: Conference = { ...conference, status: 'completed', attendance: 'present', endedAt };
    const rows = build([], [{ ...slot, isConducted: true, attendanceStatus: 'present' }], [completed]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: 'completed', title: conference.title, target: 'online-class', date: new Date(endedAt).getTime() });
    expect(rows[0]).not.toHaveProperty('roomId');
    expect(build([], [], [{ ...completed, attendance: 'absent' }])[0].kind).toBe('missed');
    expect(build([], [{ ...slot, isConducted: true, attendanceStatus: 'present' }], [{ ...completed, attendance: 'absent' }])[0].kind).toBe('missed');
    expect(build([], [], [{ ...completed, attendance: null }])).toEqual([]);
  });
  it('never infers absence from elapsed time, cancellation or unknown attendance', () => {
    const afterLesson = now + 90 * 60_000;
    expect(build([], [slot], [conference], afterLesson).map(row => row.kind)).toEqual(['waiting']);
    expect(build([], [], [{ ...conference, status: 'active', attendance: 'absent' }], afterLesson)[0].kind).toBe('live');
    expect(build([], [], [{ ...conference, status: 'cancelled', attendance: 'absent', endedAt: '2026-11-02T13:59:00' }])).toEqual([]);
    expect(build([], [{ ...slot, isConducted: true }], [], afterLesson)).toEqual([]);
  });
  it('uses each student’s attendance for finished schedule lessons, including group lessons', () => {
    const past = { ...slot, date: '2026-11-01', status: 'completed', isConducted: true, attendanceUpdatedAt: '2026-11-01T15:00:00' };
    expect(build([], [{ ...past, attendanceStatus: 'present' }])[0].kind).toBe('completed');
    expect(build([], [{ ...past, attendanceStatus: 'late' }])[0].kind).toBe('completed');
    expect(build([], [{ ...past, attendanceStatus: 'absent_unexcused' }])[0].kind).toBe('missed');
    expect(build([], [{ ...past, status: 'student_absent' }])[0].kind).toBe('missed');
    expect(build([], [{ ...past, attendanceStatus: 'technical_issue' }])).toEqual([]);
    for (const status of ['teacher_absent', 'cancelled', 'rescheduled']) {
      expect(build([], [{ ...past, status, attendanceStatus: 'absent_unexcused' }])).toEqual([]);
    }
  });
  it('waits for the lesson end before reporting an attendance mark and preserves event identity', () => {
    const marked = { ...slot, attendanceStatus: 'present' };
    expect(build([], [marked])[0].kind).toBe('reminder');
    expect(build([], [marked], [], now + 21 * 60_000)[0].kind).toBe('started');
    const finished = build([], [marked], [], now + 80 * 60_000)[0];
    expect(finished.kind).toBe('completed');
    const later = build([], [{ ...marked, status: 'completed', attendanceUpdatedAt: '2026-11-02T15:45:00' }], [], now + 110 * 60_000)[0];
    expect(later.id).toBe(finished.id);
    expect(build([], [{ ...marked, status: 'completed', attendanceStatus: 'absent_unexcused' }], [], now + 110 * 60_000)[0].id).not.toBe(finished.id);
  });
  it('keeps a scheduled conference visible at the countdown boundary until the teacher changes its status', () => {
    const startsAt = new Date(`${conference.date}T${conference.time}`).getTime();
    expect(build([], [], [conference], startsAt - 1)[0].kind).toBe('reminder');
    const waiting = build([], [slot], [conference], startsAt)[0];
    expect(waiting).toMatchObject({ kind: 'waiting', startsAt, date: startsAt, target: 'online-class' });
    expect(waiting).not.toHaveProperty('roomId');
    expect(build([], [slot], [conference], startsAt + 2 * 60 * 60_000)).toEqual([waiting]);
    expect(build([], [slot], [{ ...conference, status: 'cancelled' }], startsAt)).toEqual([]);
    expect(build([], [slot], [{ ...conference, time: '16:00' }], startsAt)).toEqual([]);
    expect(build([], [slot], [{ ...conference, date: 'invalid' }], startsAt)).toEqual([]);
    expect(build([], [slot], [{ ...conference, status: 'active' }], startsAt)[0].kind).toBe('live');
  });
});

describe('read state', () => {
  it('persists dismissed events per student independently of read state and tolerates corrupt storage', () => {
    saveDismissedNotifications('one', new Set(['event']));
    expect([...loadDismissedNotifications('one')]).toEqual(['event']);
    expect(loadDismissedNotifications('two').size).toBe(0);
    expect(loadReadNotifications('one').size).toBe(0);
    window.localStorage.setItem(notificationDismissedKey('one'), '{invalid');
    expect(loadDismissedNotifications('one').size).toBe(0);
    window.localStorage.setItem(notificationDismissedKey('one'), '[1,null,"valid"]');
    expect([...loadDismissedNotifications('one')]).toEqual(['valid']);
  });
  it('persists per student and tolerates corrupt storage', () => {
    saveReadNotifications('one', new Set(['event']));
    expect(loadReadNotifications('one').has('event')).toBe(true);
    expect(loadReadNotifications('two').size).toBe(0);
    window.localStorage.setItem(notificationReadKey('one'), '{invalid');
    expect(loadReadNotifications('one').size).toBe(0);
    window.localStorage.setItem(notificationReadKey('one'), '[1,null,"valid"]');
    expect([...loadReadNotifications('one')]).toEqual(['valid']);
  });
});
