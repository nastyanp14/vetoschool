export type TeacherSection = 'onlineClass' | 'dashboard' | 'schedule' | 'groups' | 'students' | 'live' | 'lessons' | 'homework' | 'notes' | 'notifications' | 'profile';
export type TeacherNotificationKind = 'homework' | 'revision' | 'grade' | 'reminder' | 'waiting' | 'started' | 'live' | 'completed' | 'missed' | 'school';

export interface TeacherNotification {
  id: string;
  databaseId?: string;
  type: string;
  kind: TeacherNotificationKind;
  text: string;
  date: string;
  read: boolean;
  relatedSection: TeacherSection;
  lessonId?: string;
  homeworkId?: string;
  studentId?: string;
  groupId?: string;
  lessonKind?: string;
  studentName?: string;
  groupName?: string;
  groupCategory?: string;
  topic?: string;
  detail?: string;
  startsAt?: number;
  rating?: number;
  scorePercent?: number;
  conferenceId?: string;
  roomId?: string;
  onlineUrl?: string;
}
