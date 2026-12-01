import { ChartNoAxesColumnIncreasing, ChevronRight, Crown, Star, TrendingUp, Trophy, Users } from 'lucide-react';
import type { Lang } from '@/lib/i18n';
import type { TeacherWorkspace } from '@/lib/teachers';
import type { TeacherNotification, TeacherSection } from '@/lib/teacherNotificationTypes';
import { findAvatar } from '@/lib/stars';
import { UserPortrait } from '@/components/UserPortrait';
import { teacherOverview } from '@/lib/teacherOverview';
import './TeacherOverviewStats.css';

const copy = {
  ru: { overview: 'Обзор учителя', classes: 'Мои классы', classesHint: 'Активные группы и ученики', manageClasses: 'Управление классами', students: { one: 'ученик', few: 'ученика', other: 'учеников' }, noClasses: 'Пока нет активных классов', noClassesHint: 'Здесь появятся ваши группы и их прогресс.', tasks: 'Мои задачи', achievements: 'Достижения учеников', review: 'Работы на проверку', revision: 'На доработку', notifications: 'Уведомления', openTasks: 'Перейти к задачам', progress: 'Открыть прогресс', best: 'Лучший результат', lessons: 'Пройдено уроков', course: 'Прогресс', empty: 'Всё ещё впереди!', emptyHint: 'Здесь появятся первые достижения ваших учеников.' },
  ua: { overview: 'Огляд учителя', classes: 'Мої класи', classesHint: 'Активні групи та учні', manageClasses: 'Керування класами', students: { one: 'учень', few: 'учні', other: 'учнів' }, noClasses: 'Поки немає активних класів', noClassesHint: 'Тут з’являться ваші групи та їхній прогрес.', tasks: 'Мої завдання', achievements: 'Досягнення учнів', review: 'Роботи на перевірку', revision: 'На доопрацювання', notifications: 'Сповіщення', openTasks: 'Перейти до завдань', progress: 'Відкрити прогрес', best: 'Найкращий результат', lessons: 'Пройдено уроків', course: 'Прогрес', empty: 'Усе ще попереду!', emptyHint: 'Тут з’являться перші досягнення ваших учнів.' },
  en: { overview: 'Teacher overview', classes: 'My classes', classesHint: 'Active groups and students', manageClasses: 'Manage classes', students: { one: 'student', few: 'students', other: 'students' }, noClasses: 'No active classes yet', noClassesHint: 'Your groups and their progress will appear here.', tasks: 'My tasks', achievements: 'Student achievements', review: 'Ready for review', revision: 'Needs revision', notifications: 'Notifications', openTasks: 'Go to tasks', progress: 'View progress', best: 'Best result', lessons: 'Lessons completed', course: 'Progress', empty: 'Great things ahead!', emptyHint: 'Your students’ first achievements will appear here.' },
};

// Show recorded achievements, then current progress for students just starting out.
export function overviewAchievements(workspace: TeacherWorkspace) {
  const students = workspace.students.filter(student => ['active', 'trial'].includes(student.statusLabel));
  const records = students.map(student => ({
    student,
    best: Math.round(Math.max(0, ...workspace.grades.filter(grade => grade.studentId === student.id).map(grade => Math.min(100, grade.score * 20)),
      ...workspace.homeworks.filter(work => work.studentId === student.id && (work.checkedAt || work.interactiveCompletedAt || work.reviewStatus === 'reviewed')).map(work => Math.min(100, work.interactiveScorePercent ?? work.resultPercent ?? 0)))),
    lessons: new Set(workspace.lessons.filter(lesson => (lesson.studentId === student.id || (lesson.groupId && workspace.groups.some(group => group.id === lesson.groupId && group.studentIds.includes(student.id))))
      && (lesson.isConducted || lesson.completedAt || lesson.status === 'completed')
      && !workspace.attendance.some(row => row.lessonId === lesson.id && row.studentId === student.id && row.status === 'absent_unexcused')).map(lesson => lesson.id)).size,
    course: Math.max(0, Math.min(100, student.progress || 0)),
  }));
  const used = new Set<string>();
  return (['best', 'lessons', 'course'] as const).flatMap(kind => {
    const remaining = records.filter(row => !used.has(row.student.id));
    const earned = [...remaining].filter(row => row[kind] > 0).sort((a, b) => b[kind] - a[kind] || a.student.id.localeCompare(b.student.id))[0];
    const record = earned || [...remaining].sort((a, b) => b.course - a.course || a.student.id.localeCompare(b.student.id))[0];
    if (!record) return [];
    used.add(record.student.id);
    const metric = earned ? kind : 'course';
    return [{ student: record.student, kind: metric, value: record[metric] }];
  });
}

export default function TeacherOverviewStats({ workspace, lang, notifications = [], onNavigate, onOpenGroup, onOpenStudent }: {
  workspace: TeacherWorkspace; lang: Lang; notifications?: TeacherNotification[];
  onNavigate: (section: TeacherSection) => void; onOpenGroup?: (id: string) => void; onOpenStudent?: (id: string) => void;
}) {
  const text = copy[lang];
  const studentPlural = new Intl.PluralRules(lang === 'ua' ? 'uk' : lang);
  const data = teacherOverview(workspace, Date.now());
  const groups = workspace.groups.filter(group => !group.status || group.status.toLowerCase() === 'active');
  const achievements = overviewAchievements(workspace);
  const revisionCount = workspace.homeworks.filter(work => work.reviewStatus === 'revision_requested' && !work.interactiveCompletedAt).length;
  const tasks = [
    { key: 'review', label: text.review, count: data.reviewCount, section: 'homework' as const },
    { key: 'revision', label: text.revision, count: revisionCount, section: 'homework' as const },
    { key: 'notifications', label: text.notifications, count: notifications.filter(item => !item.read).length, section: 'notifications' as const },
  ];
  return <section className="teacher-overview" aria-label={text.overview}>
    <article className="teacher-overview__panel teacher-overview__panel--classes">
      <header className="teacher-overview__header">
        <span className="teacher-overview__icon"><img src="/dashboard/teacher-overview-classes.png" alt="" /></span>
        <h2>{text.classes}</h2>
      </header>
      {groups.length ? <div className="teacher-overview__class-list">{groups.map((group, index) => {
        const member = workspace.students.find(student => group.studentIds.includes(student.id) && findAvatar(student.avatarId)?.imageSrc);
        const avatar = member && findAvatar(member.avatarId);
        const progress = Number.isFinite(group.progress) ? Math.round(Math.max(0, Math.min(100, group.progress!))) : 0;
        return <button type="button" className="teacher-overview__class" key={group.id} onClick={() => onOpenGroup ? onOpenGroup(group.id) : onNavigate('groups')}>
          <span className="teacher-overview__class-avatar"><img src={avatar?.imageSrc || `/shop/avatars-round/avatar-${[22, 3, 19][index % 3]}.png`} alt="" /></span>
          <span className="teacher-overview__class-copy"><span><strong>{group.name}</strong>{group.ageRange && <small> ({group.ageRange})</small>}</span><span><Users size={14} aria-hidden="true" />{group.studentIds.length} {text.students[studentPlural.select(group.studentIds.length) as 'one' | 'few'] || text.students.other}</span></span>
          <span className="teacher-overview__class-progress" role="progressbar" aria-label={`${group.name}: ${text.course}`} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress}%` }} /></span>
          <b>{progress}%</b><ChevronRight size={17} aria-hidden="true" />
        </button>;
      })}</div> : <div className="teacher-overview__empty teacher-overview__classes-empty"><Users size={32} aria-hidden="true" /><strong>{text.noClasses}</strong><p>{text.noClassesHint}</p></div>}
      <button type="button" className="teacher-overview__action teacher-overview__classes-action" onClick={() => onNavigate('groups')}><span>{text.manageClasses}</span><ChevronRight size={18} aria-hidden="true" /></button>
    </article>
    <article className="teacher-overview__panel teacher-overview__panel--tasks">
      <header className="teacher-overview__header"><span className="teacher-overview__icon"><img src="/dashboard/teacher-overview-tasks.png" alt="" /></span><h2>{text.tasks}</h2></header>
      <div className="teacher-overview__task-list">{tasks.map(task => <button type="button" className="teacher-overview__task" key={task.key} onClick={() => onNavigate(task.section)}>
        <span>{task.label}</span><b>{task.count}</b><ChevronRight size={16} aria-hidden="true" />
      </button>)}</div>
      <button type="button" className="teacher-overview__action" onClick={() => onNavigate('homework')}><span>{text.openTasks}</span><ChevronRight size={18} aria-hidden="true" /></button>
    </article>
    <article className="teacher-overview__panel teacher-overview__panel--achievements">
      <header className="teacher-overview__header"><span className="teacher-overview__icon"><img src="/dashboard/interactive/reward-trophy.png" alt="" /></span><h2>{text.achievements}</h2></header>
      {achievements.length ? <div className="teacher-overview__achievements">{achievements.map(item => {
        const Badge = { best: Crown, lessons: Star, course: TrendingUp }[item.kind];
        return <button type="button" className="teacher-overview__achievement" key={item.student.id} onClick={() => onOpenStudent ? onOpenStudent(item.student.id) : onNavigate('students')}>
          <span className="teacher-overview__portrait"><UserPortrait name={item.student.name} avatarId={item.student.avatarId} size={48} />{item.value > 0 && <i data-kind={item.kind}><Badge size={16} aria-hidden="true" /></i>}</span>
          <strong title={item.student.name}>{item.student.name}</strong><span className="teacher-overview__achievement-label">{text[item.kind]}</span><b>{item.value}{item.kind !== 'lessons' ? '%' : ''}</b>
        </button>;
      })}</div> : <div className="teacher-overview__empty"><Trophy size={35} aria-hidden="true" /><strong>{text.empty}</strong><p>{text.emptyHint}</p></div>}
      <button type="button" className="teacher-overview__action teacher-overview__action--mint" onClick={() => onNavigate('students')}><ChartNoAxesColumnIncreasing size={19} aria-hidden="true" /><span>{text.progress}</span><ChevronRight size={18} aria-hidden="true" /></button>
    </article>
  </section>;
}
