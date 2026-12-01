import type { StudentGroup, TeacherHomework } from './teachers';

export function homeworkMatchesGroup(homework: Pick<TeacherHomework, 'studentId'>, groups: Pick<StudentGroup, 'id' | 'studentIds'>[], groupId: string) {
  const studentGroups = groups.filter(group => group.studentIds.includes(homework.studentId));
  if (groupId === 'all') return studentGroups.length > 0;
  if (groupId === 'individual') return studentGroups.length === 0;
  return studentGroups.some(group => group.id === groupId);
}
