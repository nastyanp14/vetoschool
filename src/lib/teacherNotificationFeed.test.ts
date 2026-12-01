import { describe, expect, it } from 'vitest';
import { decodeTeacherInbox, isHomeworkResubmission, mergeTeacherNotifications, notificationCategory, type TeacherInboxRow } from './teacherNotificationFeed';
import { teacherNotificationAction, teacherNotificationLabel } from './teacherNotificationPresentation';
import type { TeacherNotification } from './teacherNotificationTypes';

const event: TeacherNotification = { id: 'submission:1', type: 'Homework received', kind: 'homework', text: 'Practice 3', date: '2026-11-04T15:00:00Z', read: false, relatedSection: 'homework', homeworkId: 'work1' };
const row: TeacherInboxRow = { id: 'db1', type: 'admin_message', title: 'Welcome', body: 'School news', created_at: '2026-11-05T15:00:00Z' };

describe('teacher notification feed', () => {
  it('distinguishes a first submission from a real resubmission', () => {
    expect(isHomeworkResubmission(100)).toBe(false);
    expect(isHomeworkResubmission(100, 80)).toBe(true);
    expect(isHomeworkResubmission(100, 100)).toBe(false);
    expect(isHomeworkResubmission(100, 120)).toBe(false);
  });
  it('loads actual school messages without duplicating generated read-state records', () => {
    const inbox = decodeTeacherInbox([row, { ...row, id: 'db2', type: 'homework_submitted', payload: { event_key: event.id, source_type: event.type }, read_at: '2026-11-06' }]);
    expect(inbox.messages).toHaveLength(1);
    expect(inbox.messages[0]).toMatchObject({ id: 'school:db1', databaseId: 'db1', kind: 'school', detail: 'School news', relatedSection: 'notifications' });
    expect(inbox.states[event.id].read).toBe(true);
  });
  it('preserves keyed administrator announcements and uses their existing database row', () => {
    const inbox = decodeTeacherInbox([{ ...row, payload: { event_key: 'announcement:1', source_type: 'Admin message' } }]);
    expect(inbox.messages[0]).toMatchObject({ id: 'announcement:1', databaseId: 'db1' });
  });
  it('uses the event date rather than when its read-state was saved', () => {
    const inbox = decodeTeacherInbox([{ ...row, payload: { event_key: 'revision-request:w1:2026-11-01', source_type: 'Revision requested', event_date: '2026-11-01' }, type: 'system', created_at: '2026-11-09' }]);
    expect(inbox.states['revision-request:w1:2026-11-01'].date).toBe('2026-11-01');
    expect(inbox.messages).toEqual([]);
  });
  it('restricts related sections and derives valid destinations from entity IDs', () => {
    expect(decodeTeacherInbox([{ ...row, group_id: 'g1', payload: { related_section: 'https://untrusted.example' } }]).messages[0].relatedSection).toBe('groups');
  });
  it('sorts chronologically, applies persisted state and merges without duplicates', () => {
    const school = decodeTeacherInbox([row]).messages[0];
    const merged = mergeTeacherNotifications([event], [school, school], { [event.id]: { read: true } });
    expect(merged.map(item => item.id)).toEqual([school.id, event.id]);
    expect(merged[1].read).toBe(true);
  });
  it('does not repeat a schedule change already generated from the current lesson', () => {
    const lesson = { ...event, id: 'lesson-1', type: 'Lesson cancelled', kind: 'reminder' as const, lessonId: 'l1', homeworkId: undefined };
    const school = { ...lesson, id: 'school:db2', kind: 'school' as const };
    expect(mergeTeacherNotifications([lesson], [school], {})).toHaveLength(1);
  });
  it('keeps school assignments out of student work filters', () => {
    expect(notificationCategory({ ...event, type: 'Assigned group', kind: 'school' })).toBe('school');
    expect(notificationCategory(event)).toBe('work');
    expect(notificationCategory({ ...event, kind: 'completed', homeworkId: undefined })).toBe('lessons');
  });
  it('does not offer to start a lesson for a recorded connection issue', () => {
    expect(teacherNotificationAction({ ...event, homeworkId: undefined, lessonId: 'l1', type: 'Student lesson attendance', kind: 'waiting' }, 'ru')).toBe('К уроку');
    expect(teacherNotificationAction({ ...event, kind: 'grade' }, 'en')).toBe('View result');
    expect(teacherNotificationLabel({ ...event, type: 'Lesson cancelled', kind: 'reminder' }, 'ru')).toBe('Урок отменён');
  });
});
