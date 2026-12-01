import { describe, expect, it } from 'vitest';
import { adminLessonDate } from './adminScheduleCopy';

describe('adminLessonDate', () => {
  it('keeps the assigned date when the lesson was completed later', () => {
    const date = adminLessonDate({ scheduled_date: '2026-07-27', completed_at: '2026-07-28T12:00:00Z', is_conducted: true });
    expect([date?.getFullYear(), date?.getMonth(), date?.getDate()]).toEqual([2026, 6, 27]);
  });

  it('uses the recorded start date for an undated lesson', () => {
    const started = '2026-07-25T12:00:00Z';
    expect(adminLessonDate({ started_at: started, completed_at: '2026-07-26T12:00:00Z', lesson_status: 'completed' })?.getTime()).toBe(new Date(started).getTime());
  });

  it('uses completion only for completed lessons and skips invalid timestamps', () => {
    const completed = '2026-07-25T12:00:00Z';
    expect(adminLessonDate({ started_at: 'invalid', completed_at: completed, is_conducted: true })?.getTime()).toBe(new Date(completed).getTime());
    expect(adminLessonDate({ completed_at: completed, lesson_status: 'scheduled' })).toBeNull();
  });

  it('leaves missing dates unknown instead of assigning a guessed calendar date', () => {
    expect(adminLessonDate({ scheduled_date: null, started_at: null, completed_at: null, is_conducted: true })).toBeNull();
    expect(adminLessonDate({ scheduled_date: '2026-02-30', completed_at: 'invalid', lesson_status: 'completed' })).toBeNull();
  });
});
