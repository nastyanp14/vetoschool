import { UserPortrait } from '@/components/UserPortrait';
import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft, ArrowRight, BarChart3, BookOpen, CalendarDays, ChevronRight,
  GraduationCap, Loader2, MessageSquareText, NotebookPen, RotateCcw, Star, UsersRound,
} from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import type { User } from '@/lib/auth';
import type { Lang } from '@/lib/i18n';
import { QUERY_LIMITS } from '@/lib/queryCache';
import { listTeacherDirectory, type AttendanceStatus } from '@/lib/teachers';
import './AdminTeacherReports.css';

const readNotesKey = 'admin:teacher-notes-read';
const copy = {
  ru: {
    allNotes: 'Все заметки', noUnread: 'Все заметки прочитаны', noUnreadHint: 'Вернитесь ко всем заметкам, чтобы просмотреть их ещё раз.',
    date: 'Дата и время', unread: 'Непрочитанные', lessonReport: 'Отчёт об уроке', noteReport: 'Заметка учителя', back: 'К списку', previous: 'Предыдущий отчёт', next: 'Следующий отчёт', participants: 'Ученики и результаты', noAttendance: 'Нет отметки', noReportsHint: 'Здесь появятся результаты проведённых занятий.',
    title: 'Отчёты',
    filters: 'Фильтры отчётов', teacher: 'Учитель', group: 'Группа', student: 'Ученик',
    allTeachers: 'Все учителя', allGroups: 'Все группы', allStudents: 'Все ученики', reset: 'Сбросить',
    results: 'Результаты уроков', notes: 'Заметки учителей', emptyResults: 'Нет результатов уроков',
    emptyNotes: 'Пока нет заметок', notesHint: 'Здесь появятся заметки, которыми учителя поделятся с администратором.',
    noMatches: 'По выбранным фильтрам ничего не найдено.', untitled: 'Урок без темы',
    summary: 'Результат', comment: 'Комментарий', homework: 'Домашнее задание',
    carryOver: 'На следующий урок', adminNote: 'Для администратора', noDetails: 'Подробности урока пока не добавлены.',
    attendance: 'Посещаемость', grades: 'Оценки', markRead: 'Отметить прочитанной', read: 'Прочитано',
    loading: 'Загружаем отчёты…', loadError: 'Не удалось загрузить отчёты.', partialError: 'Часть данных отчётов недоступна.',
    statuses: { present: 'Присутствует', absent_unexcused: 'Отсутствует', late: 'Опоздание', technical_issue: 'Техническая проблема' },
  },
  ua: {
    allNotes: 'Усі нотатки', noUnread: 'Усі нотатки прочитано', noUnreadHint: 'Поверніться до всіх нотаток, щоб переглянути їх ще раз.',
    date: 'Дата й час', unread: 'Непрочитані', lessonReport: 'Звіт про урок', noteReport: 'Нотатка вчителя', back: 'До списку', previous: 'Попередній звіт', next: 'Наступний звіт', participants: 'Учні та результати', noAttendance: 'Немає позначки', noReportsHint: 'Тут з’являться результати проведених занять.',
    title: 'Звіти',
    filters: 'Фільтри звітів', teacher: 'Учитель', group: 'Група', student: 'Учень',
    allTeachers: 'Усі вчителі', allGroups: 'Усі групи', allStudents: 'Усі учні', reset: 'Скинути',
    results: 'Результати уроків', notes: 'Нотатки вчителів', emptyResults: 'Немає результатів уроків',
    emptyNotes: 'Поки немає нотаток', notesHint: 'Тут з’являться нотатки, якими вчителі поділяться з адміністратором.',
    noMatches: 'За вибраними фільтрами нічого не знайдено.', untitled: 'Урок без теми',
    summary: 'Результат', comment: 'Коментар', homework: 'Домашнє завдання',
    carryOver: 'На наступний урок', adminNote: 'Для адміністратора', noDetails: 'Подробиці уроку ще не додано.',
    attendance: 'Відвідуваність', grades: 'Оцінки', markRead: 'Позначити прочитаною', read: 'Прочитано',
    loading: 'Завантажуємо звіти…', loadError: 'Не вдалося завантажити звіти.', partialError: 'Частина даних звітів недоступна.',
    statuses: { present: 'Присутність', absent_unexcused: 'Відсутність', late: 'Запізнення', technical_issue: 'Технічна проблема' },
  },
  en: {
    allNotes: 'All notes', noUnread: 'All notes are read', noUnreadHint: 'Return to all notes to read them again.',
    date: 'Date & time', unread: 'Unread', lessonReport: 'Lesson report', noteReport: 'Teacher note', back: 'Back to list', previous: 'Previous report', next: 'Next report', participants: 'Students & results', noAttendance: 'Not recorded', noReportsHint: 'Results from completed lessons will appear here.',
    title: 'Reports',
    filters: 'Report filters', teacher: 'Teacher', group: 'Group', student: 'Student',
    allTeachers: 'All teachers', allGroups: 'All groups', allStudents: 'All students', reset: 'Reset',
    results: 'Lesson results', notes: 'Teacher notes', emptyResults: 'No lesson results',
    emptyNotes: 'No notes yet', notesHint: 'Notes teachers share with the administrator will appear here.',
    noMatches: 'Nothing matches the selected filters.', untitled: 'Untitled lesson',
    summary: 'Result', comment: 'Comment', homework: 'Homework',
    carryOver: 'For the next lesson', adminNote: 'For the administrator', noDetails: 'Lesson details haven’t been added yet.',
    attendance: 'Attendance', grades: 'Grades', markRead: 'Mark as read', read: 'Read',
    loading: 'Loading reports…', loadError: 'Could not load reports.', partialError: 'Some report data is unavailable.',
    statuses: { present: 'Present', absent_unexcused: 'Absent', late: 'Late', technical_issue: 'Technical issue' },
  },
};

async function loadReports(users: User[]) {
  const [directory, notes, results] = await Promise.all([
    listTeacherDirectory(users),
    supabase.from('teacher_student_notes')
      .select('id,teacher_id,student_id,text,target_type,target_id,created_at')
      .eq('visible_to_admin', true).order('created_at', { ascending: false }).limit(QUERY_LIMITS.adminList),
    supabase.from('lesson_results')
      .select('id,lesson_id,teacher_id,summary,teacher_comment,homework_brief,carry_over_to_next_lesson,admin_note,schedules(user_id,group_id,topic,scheduled_date,day,time)')
      .order('created_at', { ascending: false }).limit(QUERY_LIMITS.adminList),
  ]);
  if (notes.error && results.error) throw notes.error;

  const lessonIds = (results.data ?? []).map(result => result.lesson_id).filter(Boolean);
  const [attendance, grades] = lessonIds.length
    ? await Promise.all([
        supabase.from('lesson_attendance').select('id,lesson_id,student_id,status')
          .in('lesson_id', lessonIds).limit(QUERY_LIMITS.adminList),
        supabase.from('grades').select('id,lesson_id,user_id,score')
          .in('lesson_id', lessonIds).limit(QUERY_LIMITS.adminList),
      ])
    : [{ data: [], error: null }, { data: [], error: null }];

  return {
    ...directory,
    incomplete: Boolean(notes.error || results.error || attendance.error || grades.error),
    notes: notes.data ?? [],
    results: (results.data ?? []).map(result => ({
      ...result,
      attendance: (attendance.data ?? []).filter(row => row.lesson_id === result.lesson_id),
      grades: (grades.data ?? []).filter(row => row.lesson_id === result.lesson_id),
    })),
  };
}

function readNoteIds(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(readNotesKey) ?? '[]');
    return Array.isArray(stored) ? stored.filter(id => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function ReportGrade({ score, label }: { score: number | null; label: string }) {
  if (score == null) return <span>—</span>;
  return (
    <span className="admin-reports__rating" role="img" aria-label={`${label}: ${score}/5`}>
      <span className="admin-reports__rating-stars" aria-hidden="true">
        {[1, 2, 3, 4, 5].map(star => <Star key={star} size={22} data-filled={star <= score} />)}
      </span>
      <b className="admin-reports__rating-score" aria-hidden="true">{score}<small>/5</small></b>
    </span>
  );
}

export default function AdminTeacherReports({ lang, users }: { lang: Lang; users: User[] }) {
  const labels = copy[lang];
  const reduceMotion = useReducedMotion();
  const [data, setData] = useState<Awaited<ReturnType<typeof loadReports>>>();
  const [failed, setFailed] = useState(false);
  const [teacherFilter, setTeacherFilter] = useState('all');
  const [groupFilter, setGroupFilter] = useState('all');
  const [studentFilter, setStudentFilter] = useState('all');
  const [readIds, setReadIds] = useState(readNoteIds);
  const [view, setView] = useState<'results' | 'notes'>('results');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [resultId, setResultId] = useState<string>();
  const [noteId, setNoteId] = useState<string>();
  const [mobileDetail, setMobileDetail] = useState(false);
  const readerRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let current = true;
    loadReports(users).then(reports => {
      if (!current) return;
      setData(reports);
      setFailed(false);
    }).catch(error => {
      if (!current) return;
      console.error(error);
      setFailed(true);
    });
    return () => { current = false; };
  }, [users]);

  const teachers = data?.teachers ?? [];
  const groups = data?.groups ?? [];
  const teacherNames = new Map(teachers.map(teacher => [
    teacher.id, `${teacher.firstName} ${teacher.lastName}`.trim() || teacher.email,
  ]));
  const groupNames = new Map(groups.map(group => [group.id, group.name]));
  const studentNames = new Map(users.map(user => [user.id, user.name]));
  const filtered = [teacherFilter, groupFilter, studentFilter].some(value => value !== 'all') || (view === 'notes' && unreadOnly);
  const visibleNotes = (data?.notes ?? []).filter(note =>
    (teacherFilter === 'all' || note.teacher_id === teacherFilter) &&
    (studentFilter === 'all' || note.student_id === studentFilter) &&
    (groupFilter === 'all' || (note.target_type === 'group' && note.target_id === groupFilter)),
  );
  const visibleResults = (data?.results ?? []).filter(result =>
    (teacherFilter === 'all' || result.teacher_id === teacherFilter) &&
    (studentFilter === 'all' || result.schedules?.user_id === studentFilter) &&
    (groupFilter === 'all' || result.schedules?.group_id === groupFilter),
  );
  const filters = [
    { label: labels.teacher, all: labels.allTeachers, value: teacherFilter, change: setTeacherFilter, options: teacherNames },
    { label: labels.group, all: labels.allGroups, value: groupFilter, change: setGroupFilter, options: groupNames },
    { label: labels.student, all: labels.allStudents, value: studentFilter, change: setStudentFilter, options: studentNames },
  ];
  const dateFormat = new Intl.DateTimeFormat({ ru: 'ru-RU', ua: 'uk-UA', en: 'en-GB' }[lang], {
    day: 'numeric', month: 'short', year: 'numeric',
  });
  const formatDate = (value: string) => {
    const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
    return Number.isNaN(date.getTime()) ? value : dateFormat.format(date);
  };

  const markRead = (id: string) => {
    const next = [...new Set([...readIds, id])];
    setReadIds(next);
    localStorage.setItem(readNotesKey, JSON.stringify(next));
  };

  const unreadCount = visibleNotes.filter(note => !readIds.includes(note.id)).length;
  const allNotesRead = view === 'notes' && unreadOnly && visibleNotes.length > 0 && unreadCount === 0;
  const notes = unreadOnly ? visibleNotes.filter(note => !readIds.includes(note.id)) : visibleNotes;
  const selectedResult = visibleResults.find(result => result.id === resultId) ?? visibleResults[0];
  const selectedNote = notes.find(note => note.id === noteId) ?? notes[0];
  const entries = view === 'results' ? visibleResults : notes;
  const selectedId = view === 'results' ? selectedResult?.id : selectedNote?.id;
  const selectedIndex = entries.findIndex(entry => entry.id === selectedId);
  const selectEntry = (id: string) => {
    if (view === 'results') setResultId(id);
    else setNoteId(id);
    setMobileDetail(true);
  };
  const reset = () => {
    setTeacherFilter('all');
    setGroupFilter('all');
    setStudentFilter('all');
    setUnreadOnly(false);
    setMobileDetail(false);
  };
  const resultAudience = (result: NonNullable<typeof selectedResult>) =>
    groupNames.get(result.schedules?.group_id ?? '') || studentNames.get(result.schedules?.user_id ?? '');
  const resultDate = (result: NonNullable<typeof selectedResult>) =>
    [result.schedules?.scheduled_date ? formatDate(result.schedules.scheduled_date) : result.schedules?.day, result.schedules?.time].filter(Boolean).join(' · ');
  const noteTarget = (note: NonNullable<typeof selectedNote>) =>
    studentNames.get(note.student_id ?? '') || groupNames.get(note.target_id ?? '');
  const details = selectedResult ? [
    { label: labels.summary, value: selectedResult.summary, Icon: BarChart3 },
    { label: labels.comment, value: selectedResult.teacher_comment, Icon: MessageSquareText },
    { label: labels.homework, value: selectedResult.homework_brief, Icon: BookOpen },
    { label: labels.carryOver, value: selectedResult.carry_over_to_next_lesson, Icon: ArrowRight },
    { label: labels.adminNote, value: selectedResult.admin_note, Icon: NotebookPen },
  ].filter(detail => detail.value?.trim()) : [];
  const participantIds = selectedResult ? [...new Set([
    ...selectedResult.attendance.map(row => row.student_id),
    ...selectedResult.grades.map(row => row.user_id),
  ])] : [];

  useEffect(() => {
    if (!mobileDetail || !window.matchMedia('(max-width: 760px)').matches) return;
    readerRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    backRef.current?.focus({ preventScroll: true });
  }, [mobileDetail, selectedId, reduceMotion]);

  return (
    <motion.div className="admin-reports" initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
      <div className="admin-reports__workspace" data-view={view} data-mobile-detail={mobileDetail} data-empty={Boolean(data && !entries.length)}>
        <div className="admin-reports__controls">
          <div className="admin-reports__views" role="group" aria-label={labels.title}>
            <button type="button" aria-pressed={view === 'results'} onClick={() => { setView('results'); setMobileDetail(false); }}>
              {labels.results}<span>{visibleResults.length}</span>
            </button>
            <button type="button" aria-pressed={view === 'notes'} onClick={() => { setView('notes'); setMobileDetail(false); }}>
              {labels.notes}<span>{visibleNotes.length}</span>
              {unreadCount > 0 && <i className="admin-reports__unread-dot" aria-hidden="true" />}
            </button>
          </div>
          <div className="admin-reports__filters" role="group" aria-label={labels.filters}>
            {filters.map(({ label, all, value, change, options }) => (
              <Select key={label} value={value} onValueChange={next => { change(next); setMobileDetail(false); }}>
                <SelectTrigger className="admin-reports__select" aria-label={label}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="admin-reports-menu" smoothScroll>
                  <SelectItem value="all">{all}</SelectItem>
                  {Array.from(options, ([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
                </SelectContent>
              </Select>
            ))}
            <button className="admin-reports__reset" type="button" disabled={!filtered} onClick={reset}>
              <RotateCcw size={14} aria-hidden="true" />{labels.reset}
            </button>
          </div>
        </div>

        {(failed || data?.incomplete) && <p className="admin-reports__notice" role="status">{failed ? labels.loadError : labels.partialError}</p>}
        {!data && !failed && <p className="admin-reports__notice" role="status"><Loader2 size={17} className="animate-spin" aria-hidden="true" />{labels.loading}</p>}

        {data && (
          <div className="admin-reports__layout">
            <section className="admin-reports__directory" aria-label={view === 'results' ? labels.results : labels.notes}>
              <header className="admin-reports__directory-heading">
                <span>{view === 'results' ? labels.results : <>{labels.notes}<b>{entries.length}</b></>}</span>
                {view === 'notes' && <button type="button" aria-pressed={unreadOnly} onClick={() => setUnreadOnly(!unreadOnly)}>{labels.unread}<b>{unreadCount}</b></button>}
              </header>
              <div className="admin-reports__entries">
                {view === 'results' ? visibleResults.map(result => (
                  <button type="button" className="admin-reports__entry admin-reports__entry--lesson" key={result.id} aria-pressed={result.id === selectedId} onClick={() => selectEntry(result.id)}>
                    <span className="admin-reports__entry-title">
                      <strong>{result.schedules?.topic?.trim() || labels.untitled}</strong>
                      <ChevronRight size={15} aria-hidden="true" />
                    </span>
                    <span className="admin-reports__entry-date">{resultDate(result) || labels.lessonReport}</span>
                    <span className="admin-reports__entry-people">
                      {resultAudience(result) && <span><small>{result.schedules?.group_id ? labels.group : labels.student}</small><span>{resultAudience(result)}</span></span>}
                      <span><small>{labels.teacher}</small><span>{teacherNames.get(result.teacher_id) || '—'}</span></span>
                    </span>
                  </button>
                )) : notes.map(note => (
                  <button type="button" className="admin-reports__entry admin-reports__entry--note" key={note.id} aria-pressed={note.id === selectedId} onClick={() => selectEntry(note.id)}>
                    <span className="admin-reports__entry-title"><strong>{teacherNames.get(note.teacher_id) || labels.teacher}</strong><ChevronRight size={15} aria-hidden="true" /></span>
                    {noteTarget(note) && <span className="admin-reports__entry-audience">{noteTarget(note)}</span>}
                    <span className="admin-reports__entry-preview">{note.text}</span>
                    <span className="admin-reports__entry-note-footer">
                      <time dateTime={note.created_at}>{formatDate(note.created_at)}</time>
                      <span data-read={readIds.includes(note.id)}>{!readIds.includes(note.id) && <i className="admin-reports__unread-dot" aria-hidden="true" />}{readIds.includes(note.id) ? labels.read : labels.unread}</span>
                    </span>
                  </button>
                ))}
                {!entries.length && view === 'results' && <p className="admin-reports__list-empty">{filtered ? labels.noMatches : view === 'results' ? labels.emptyResults : labels.emptyNotes}</p>}
              </div>
            </section>

            <div className="admin-reports__reader" ref={readerRef}>
              <button ref={backRef} className="admin-reports__back" type="button" onClick={() => setMobileDetail(false)}><ArrowLeft size={16} aria-hidden="true" />{labels.back}</button>
              {selectedId ? (
                <>
                  {view === 'results' && selectedResult && (
                    <article aria-label={labels.lessonReport}>
                      <header className="admin-reports__report-heading">
                        <span className="admin-reports__eyebrow">{labels.lessonReport}</span>
                        <h3>{selectedResult.schedules?.topic?.trim() || labels.untitled}</h3>
                        <dl className="admin-reports__metadata">
                          <div><dt><CalendarDays size={14} aria-hidden="true" />{labels.date}</dt><dd>{resultDate(selectedResult) || '—'}</dd></div>
                          <div><dt><GraduationCap size={14} aria-hidden="true" />{labels.teacher}</dt><dd>{teacherNames.get(selectedResult.teacher_id) || '—'}</dd></div>
                          <div><dt><UsersRound size={14} aria-hidden="true" />{selectedResult.schedules?.group_id ? labels.group : labels.student}</dt><dd>{resultAudience(selectedResult) || '—'}</dd></div>
                        </dl>
                      </header>
                      <div className="admin-reports__report-body">
                        <div className="admin-reports__narrative">
                          {details.map(({ label, value, Icon }) => (
                            <section className="admin-reports__detail" key={label}>
                              <h4><Icon size={16} aria-hidden="true" />{label}</h4><p>{value}</p>
                            </section>
                          ))}
                          {!details.length && <p className="admin-reports__quiet">{labels.noDetails}</p>}
                        </div>
                        {participantIds.length > 0 && (
                          <section className="admin-reports__participants" aria-label={labels.participants}>
                            <h4><UsersRound size={17} aria-hidden="true" />{labels.participants}<span>{participantIds.length}</span></h4>
                            <div className="admin-reports__participant-labels"><span>{labels.student}</span><span>{labels.attendance}</span><span>{labels.grades}</span></div>
                            {participantIds.map(id => {
                              const attendance = selectedResult.attendance.find(row => row.student_id === id);
                              const grades = selectedResult.grades.filter(row => row.user_id === id);
                              const name = studentNames.get(id) || labels.student;
                              return <div className="admin-reports__participant" key={id}>
                                <span className="admin-reports__student"><UserPortrait name={name} avatarId={users.find(user => user.id === id)?.avatarId} size={32} /><strong>{name}</strong></span>
                                <span className="admin-reports__attendance" data-status={attendance?.status}>{attendance ? labels.statuses[attendance.status as AttendanceStatus] ?? attendance.status : labels.noAttendance}</span>
                                <span className="admin-reports__grades">{grades.length ? grades.map(grade => <ReportGrade key={grade.id} score={grade.score} label={labels.grades} />) : '—'}</span>
                              </div>;
                            })}
                          </section>
                        )}
                      </div>
                    </article>
                  )}
                  {view === 'notes' && selectedNote && (
                    <article className="admin-reports__note" aria-label={labels.noteReport}>
                      <header className="admin-reports__note-heading">
                        <div className="admin-reports__note-topline"><span className="admin-reports__eyebrow">{labels.noteReport}</span><time dateTime={selectedNote.created_at}>{formatDate(selectedNote.created_at)}</time></div>
                        <h3>{teacherNames.get(selectedNote.teacher_id) || labels.teacher}</h3>
                        {noteTarget(selectedNote) && <span className="admin-reports__note-target">{noteTarget(selectedNote)}</span>}
                      </header>
                      <div className="admin-reports__note-body"><p>{selectedNote.text}</p></div>
                      <div className="admin-reports__note-actions">
                        {readIds.includes(selectedNote.id) ? <span className="admin-reports__read">{labels.read}</span> : <button className="admin-reports__primary" type="button" onClick={() => markRead(selectedNote.id)}>{labels.markRead}</button>}
                      </div>
                    </article>
                  )}
                  {(view === 'results' || entries.length > 1) && <footer className="admin-reports__pagination">
                    <span>{selectedIndex + 1} / {entries.length}</span>
                    <div>
                      <button type="button" aria-label={labels.previous} disabled={selectedIndex <= 0} onClick={() => selectEntry(entries[selectedIndex - 1].id)}><ArrowLeft size={16} aria-hidden="true" /></button>
                      <button type="button" aria-label={labels.next} disabled={selectedIndex >= entries.length - 1} onClick={() => selectEntry(entries[selectedIndex + 1].id)}><ArrowRight size={16} aria-hidden="true" /></button>
                    </div>
                  </footer>}
                </>
              ) : (
                <div className="admin-reports__empty">
                  <h3>{view === 'results' ? labels.emptyResults : allNotesRead ? labels.noUnread : labels.emptyNotes}</h3>
                  <p>{allNotesRead ? labels.noUnreadHint : filtered ? labels.noMatches : view === 'results' ? labels.noReportsHint : labels.notesHint}</p>
                  {allNotesRead ? <button type="button" className="admin-reports__primary" onClick={() => setUnreadOnly(false)}>{labels.allNotes}</button> : filtered && <button type="button" className="admin-reports__primary" onClick={reset}>{labels.reset}</button>}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
