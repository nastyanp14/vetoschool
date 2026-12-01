import { describe, expect, it } from 'vitest';
import { homeworkMatchesGroup } from './teacherHomeworkGroups';

const groups = [
  { id: 'group-a', studentIds: ['group-student', 'shared-student'] },
  { id: 'group-b', studentIds: ['shared-student'] },
];

describe('teacher homework group filters', () => {
  it('keeps all groups separate from individual students', () => {
    expect(homeworkMatchesGroup({ studentId: 'group-student' }, groups, 'all')).toBe(true);
    expect(homeworkMatchesGroup({ studentId: 'group-student' }, groups, 'individual')).toBe(false);
    expect(homeworkMatchesGroup({ studentId: 'individual-student' }, groups, 'all')).toBe(false);
    expect(homeworkMatchesGroup({ studentId: 'individual-student' }, groups, 'individual')).toBe(true);
  });

  it('finds a student in every assigned group, including the second group', () => {
    expect(homeworkMatchesGroup({ studentId: 'shared-student' }, groups, 'group-a')).toBe(true);
    expect(homeworkMatchesGroup({ studentId: 'shared-student' }, groups, 'group-b')).toBe(true);
    expect(homeworkMatchesGroup({ studentId: 'group-student' }, groups, 'group-b')).toBe(false);
  });

  it('does not substitute individual work when there are no groups', () => {
    expect(homeworkMatchesGroup({ studentId: 'individual-student' }, [], 'all')).toBe(false);
    expect(homeworkMatchesGroup({ studentId: 'individual-student' }, [], 'individual')).toBe(true);
  });
});
