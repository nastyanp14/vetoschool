import '@/components/admin/AdminTrashButton.css';
import { UserPortrait } from '@/components/UserPortrait';
import { useCallback, useRef, useState, useEffect, type ReactNode, type Ref } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';
import { getCurrentUser, getUsers, grantAccess, revokeAccess, deleteUser, logout, loadAllUsers, friendlyActionError, User, PaymentStatus } from '../lib/auth';
import { ensureStudentContent, saveStudentContent, loadStudentContent, ContentItem, ContentType, getStudentRating, fileToDataUrl, deleteContentItem, deleteModule, isGradedContentType, setStudentContentAccess } from '../lib/content';
import { Lang, t } from '../lib/i18n';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AdminStudentSchedules from '@/components/admin/AdminStudentSchedules';
import AdminLessonDuration from '@/components/admin/AdminLessonDuration';
import { DatePicker } from '@/components/ui/date-picker';
import { ConferenceTime } from '@/components/meet-management/ConferenceFields';
import { adminScheduleCopy, adminLessonDate, adminLessonStatus, adminWeekday, lessonStatuses, localScheduleDate, weekdays } from '@/components/admin/adminScheduleCopy';
import { scheduleLocale, scheduleTime } from '@/lib/studentSchedule';
import '@/components/admin/AdminSchedule.css';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { BarChart3, BookOpen, CalendarDays, CalendarPlus, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Eye, Flag, Gamepad2, Headphones, Layers, Loader2, Lock, NotebookPen, Paperclip, Pencil, Plus, RefreshCw, Search, Star, Trash2, UserRound, Wand2, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { subscribe } from '../lib/storage';
import ConferenceManager from '../components/meet-management/ConnectedConferenceManager';
import { managerCopy } from '../components/meet-management/copy';
import DashboardHeader from '@/components/DashboardHeader';
import AdminNotifications from '@/components/admin/AdminNotifications';
import AdminWelcomeBanner from '@/components/admin/AdminWelcomeBanner';
import AdminStudentOverview from '@/components/admin/AdminStudentOverview';
import AdminContentDateTimeField from '@/components/admin/AdminContentDateTimeField';
import AdminSubscriptions from '@/components/admin/AdminSubscriptions';
import AdminTeacherReports from '@/components/admin/AdminTeacherReports';
import LessonAdjustmentModal from '@/components/admin/LessonAdjustmentModal';
import RefundModal from '@/components/admin/RefundModal';
import SchoolStudentCenter from '@/components/admin/SchoolStudentCenter';
import '@/components/admin/AdminStudents.css';
import '@/components/admin/AdminContent.css';
import '@/components/StudentSchedule.css';
import { adminContentCopy } from '@/components/admin/adminContentCopy';
import ContentAccessSwitch from '@/components/ContentAccessSwitch';
import { TeacherAvatar } from '@/components/teacher/TeacherAvatar';
import StudentProfileModal from '@/components/admin/StudentProfileModal';
import WorkbookBuilder from '../components/WorkbookBuilder';
import LiveLessonMonitor from '../components/LiveLessonMonitor';
import TrialLessonsAdmin from '../components/TrialLessonsAdmin';
import TeachersAdmin from '../components/TeachersAdmin';
import ConfirmActionModal from '../components/ConfirmActionModal';
import { awardStars } from '../lib/stars';
import { DEFAULT_ELEVENLABS_MODEL_ID, DEFAULT_ELEVENLABS_VOICE_ID, deleteListeningTaskAudio, generateListeningTaskAudio } from '../lib/cardAudio';
import {
  LessonStatus,
  LessonType,
  LessonBlockKind,
  listTeacherDirectory,
  saveTeacherLesson,
  deleteTeacherLesson,
  syncLessonBlockContentForStudents,
  StudentGroup,
  TeacherDirectoryItem,
  TeacherLessonPlanBlockInput,
} from '../lib/teachers';
import { listWorkbooks, listUnits, listUnitsForWorkbooks, listLessons, getLessonById, Workbook, Unit, Lesson } from '../lib/workbooks';
import { pricingPlanNameKeys, type PricingPlanId } from '../lib/pricingCurrency';
import {
  buildSubscriptionRows,
  canAccessSubscriptionAdmin,
  filterSubscriptionRows,
  validateLessonAdjustmentInput,
  type SubscriptionFilters,
} from '../lib/adminSubscriptions';
import { QUERY_LIMITS } from '../lib/queryCache';
import { activeSubscriptionStatus, billingStatusLabel } from '../lib/subscriptionStatus';

function UserAvatar({ user, size = 'md' }: { user: { name: string; avatarId?: string | null }; size?: 'sm' | 'md' | 'lg' }) {
  return <UserPortrait name={user.name} avatarId={user.avatarId} size={{ sm: 32, md: 36, lg: 56 }[size]} />;
}

type Section = 'conferences' | 'students' | 'studentCenter' | 'subscriptions' | 'teachers' | 'content' | 'schedule' | 'trialLessons' | 'workbooks' | 'live' | 'teacherReports';
type ContentTargetMode = 'current' | 'all' | 'selected';
type StripePaymentRow = {
  id: string;
  user_id: string;
  amount_total: number | null;
  currency: string | null;
  event_type: string;
  plan_id: string;
  lesson_format: string;
  lessons_total: number;
  paid_at: string;
  created_at: string;
  stripe_invoice_id: string | null;
  stripe_payment_intent_id?: string | null;
  stripe_charge_id?: string | null;
  stripe_subscription_id: string;
};
type StripePaymentFailureRow = {
  id: string;
  user_id: string;
  amount_due: number | null;
  currency: string | null;
  status: string;
  failure_reason: string | null;
  created_at: string;
  stripe_invoice_id: string;
  stripe_subscription_id: string;
};
type StripeRefundRow = {
  id: string;
  user_id: string;
  stripe_payment_id: string;
  stripe_refund_id: string;
  amount: number;
  currency: string;
  refund_type: 'full' | 'partial';
  reason: string;
  status: string;
  created_by_admin_id: string;
  created_at: string;
  updated_at: string;
};

// ---- Helpers ----
function StarPicker({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const [hover, setHover] = useState(0);
  const displayedGrade = hover || value;

  return (
    <div className="admin-content__stars" role="group" aria-label={label}>
      <div className="admin-content__star-buttons" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map(stars => (
          <button key={stars} type="button" aria-label={`${stars}/5`} aria-pressed={stars === value}
            onMouseEnter={() => setHover(stars)} onClick={() => onChange(stars)}
            data-filled={stars <= displayedGrade}>
            <Star size={22} className="admin-content__rating-star" aria-hidden="true" />
          </button>
        ))}
      </div>
      {displayedGrade > 0 && (
        <b className="admin-content__star-score" aria-hidden="true">{displayedGrade}<small>/5</small></b>
      )}
    </div>
  );
}

function DeleteModal({ name, onConfirm, onCancel, lang, busy = false }: { name: string; onConfirm: () => void; onCancel: () => void; lang: Lang; busy?: boolean }) {
  return (
    <ConfirmActionModal
      title={t(lang, 'admin_delete_title')}
      message={<>
          {t(lang,'admin_delete_confirm')} <span className="font-700 text-purple-700">{name}</span> {t(lang,'admin_delete_warning')}
      </>}
      confirmLabel={t(lang, 'admin_do_delete')}
      cancelLabel={t(lang, 'admin_cancel')}
      onConfirm={onConfirm}
      onCancel={onCancel}
      busy={busy}
    />
  );
}

function FileBtn({ id, accept, label, onFile, disabled }: {
  id: string;
  accept?: string;
  label: string;
  onFile: (file: File) => void;
  disabled?: boolean;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  return (
    <div>
      <input ref={fileInput} type="file" id={id} accept={accept || 'image/*,application/pdf,.doc,.docx,.ppt,.pptx,audio/*'}
        className="hidden" aria-label={label} disabled={disabled}
        onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) onFile(file);
        }} />
      <button type="button" onClick={() => fileInput.current?.click()} disabled={disabled} className="admin-content__button">
        <Paperclip size={15} aria-hidden="true" /> {label}
      </button>
    </div>
  );
}

const teacherFlowText = {
  ru: {
    teacher: 'Учитель', group: 'Группа', student: 'Ученик', date: 'Дата', time: 'Время', duration: 'Длительность', format: 'Формат', topic: 'Тема', status: 'Статус',
    unit: 'Unit', lesson: 'Lesson', blocks: 'Блоки урока', materials: 'Материалы', allLessons: 'Общее расписание', editLesson: 'Редактировать урок',
    scheduleTitle: 'Назначить урок', scheduleHint: 'Урок появится в расписании выбранного учителя.', saveLesson: 'Сохранить урок', savedLesson: 'Урок назначен учителю',
    studentsCenter: 'Центр учеников', studentsCenterHint: 'Быстрый доступ ко всей информации об ученике школы.', allStudents: 'Все ученики', search: 'Поиск ученика', openAnalytics: 'Открыть аналитику',
    basic: 'Основная информация', learning: 'Обучение', calendar: 'Расписание', tariff: 'Тариф', noData: 'Не указано', attendance: 'Посещаемость',
    completedLessons: 'Пройденные уроки', plannedLessons: 'Запланированные уроки', homeworkRating: 'Средняя оценка ДЗ', lessonRating: 'Средняя оценка уроков',
    empty: 'Данных пока нет',
    online: 'Онлайн', offline: 'Офлайн', minutes: 'мин', selectTeacher: 'Выберите учителя', selectTarget: 'Выберите группу или ученика',
    noGroups: 'У учителя пока нет групп. Создайте группу во вкладке Учителя.', noStudents: 'У учителя пока нет индивидуальных учеников.', noWorkbooks: 'Воркбуки пока не созданы.', noUnits: 'В этом воркбуке пока нет Unit.', noLessons: 'В этом Unit пока нет Lesson.',
    deleteLesson: 'Удалить урок', deleteConfirm: 'Удалить выбранный урок?',
  },
  ua: {
    teacher: 'Учитель', group: 'Група', student: 'Учень', date: 'Дата', time: 'Час', duration: 'Тривалість', format: 'Формат', topic: 'Тема', status: 'Статус',
    unit: 'Unit', lesson: 'Lesson', blocks: 'Блоки уроку', materials: 'Матеріали', allLessons: 'Загальний розклад', editLesson: 'Редагувати урок',
    scheduleTitle: 'Призначити урок', scheduleHint: 'Урок зʼявиться в розкладі вибраного вчителя.', saveLesson: 'Зберегти урок', savedLesson: 'Урок призначено учителю',
    studentsCenter: 'Центр учнів', studentsCenterHint: 'Швидкий доступ до всієї інформації про учня школи.', allStudents: 'Усі учні', search: 'Пошук учня', openAnalytics: 'Відкрити аналітику',
    basic: 'Основна інформація', learning: 'Навчання', calendar: 'Розклад', tariff: 'Тариф', noData: 'Не вказано', attendance: 'Відвідуваність',
    completedLessons: 'Пройдені уроки', plannedLessons: 'Заплановані уроки', homeworkRating: 'Середня оцінка ДЗ', lessonRating: 'Середня оцінка уроків',
    empty: 'Даних поки немає',
    online: 'Онлайн', offline: 'Офлайн', minutes: 'хв', selectTeacher: 'Оберіть учителя', selectTarget: 'Оберіть групу або учня',
    noGroups: 'В учителя поки немає груп. Створіть групу у вкладці Учителі.', noStudents: 'В учителя поки немає індивідуальних учнів.', noWorkbooks: 'Воркбуки поки не створені.', noUnits: 'У цьому воркбуку поки немає Unit.', noLessons: 'У цьому Unit поки немає Lesson.',
    deleteLesson: 'Видалити урок', deleteConfirm: 'Видалити вибраний урок?',
  },
  en: {
    teacher: 'Teacher', group: 'Group', student: 'Student', date: 'Date', time: 'Time', duration: 'Duration', format: 'Format', topic: 'Topic', status: 'Status',
    unit: 'Unit', lesson: 'Lesson', blocks: 'Lesson blocks', materials: 'Materials', allLessons: 'Global schedule', editLesson: 'Edit lesson',
    scheduleTitle: 'Assign lesson', scheduleHint: 'The lesson will appear in the selected teacher’s schedule.', saveLesson: 'Save lesson', savedLesson: 'Lesson assigned to teacher',
    studentsCenter: 'Student Center', studentsCenterHint: 'Fast access to all school student information.', allStudents: 'All students', search: 'Student search', openAnalytics: 'Open analytics',
    basic: 'Basic info', learning: 'Learning', calendar: 'Schedule', tariff: 'Plan', noData: 'Not specified', attendance: 'Attendance',
    completedLessons: 'Completed lessons', plannedLessons: 'Planned lessons', homeworkRating: 'Avg homework rating', lessonRating: 'Avg lesson rating',
    empty: 'No data yet',
    online: 'Online', offline: 'Offline', minutes: 'min', selectTeacher: 'Choose teacher', selectTarget: 'Choose group or student',
    noGroups: 'This teacher has no groups yet. Create a group in Teachers.', noStudents: 'This teacher has no individual students yet.', noWorkbooks: 'No workbooks yet.', noUnits: 'No Units in this workbook yet.', noLessons: 'No Lessons in this Unit yet.',
    deleteLesson: 'Delete lesson', deleteConfirm: 'Delete the selected lesson?',
  },
};

function teacherName(teacher?: TeacherDirectoryItem | null) {
  return teacher ? `${teacher.firstName} ${teacher.lastName}`.trim() || teacher.email : '';
}

function isoDay(date: string) {
  if (!date) return 'Monday';
  const index = new Date(`${date}T00:00:00`).getDay();
  return weekdays[index === 0 ? 6 : index - 1];
}

function SelectEmpty({ text }: { text: string }) {
  return <div className="px-3 py-2 font-body text-sm text-purple-400">{text}</div>;
}

const lessonBlockOptions: Array<{ kind: LessonBlockKind; label: string; lessonType: string }> = [
  { kind: 'theory', label: 'Theory', lessonType: 'theory' },
  { kind: 'class_task', label: 'Lesson Tasks', lessonType: 'class_task' },
  { kind: 'homework', label: 'Homework', lessonType: 'homework' },
  { kind: 'practice', label: 'Practice', lessonType: 'practice' },
  { kind: 'grammar', label: 'Grammar', lessonType: 'grammar' },
  { kind: 'listening', label: 'Listening', lessonType: 'listening' },
  { kind: 'checkpoint', label: 'Unit Checkpoint', lessonType: 'checkpoint' },
];

type BlockDraft = Record<LessonBlockKind, { enabled: boolean; sourceLessonId: string; materialTitle: string; materialUrl: string; adminNote: string; materialMode: 'file_link' | 'interactive' }>;

function emptyBlockDraft(): BlockDraft {
  return lessonBlockOptions.reduce((acc, block) => ({
    ...acc,
    [block.kind]: { enabled: false, sourceLessonId: '', materialTitle: '', materialUrl: '', adminNote: '', materialMode: 'file_link' },
  }), {} as BlockDraft);
}

type AdminLessonRow = {
  id: string; user_id: string; group_id: string | null; teacher_id: string | null;
  source_lesson_id: string | null; day: string; scheduled_date: string | null; time: string; topic: string;
  lesson_type: string; lesson_status: string; duration_minutes: number | null;
  room: string | null; online_url: string | null; is_conducted: boolean;
  started_at: string | null; completed_at: string | null;
  lesson_plan_blocks: Array<{
    block_kind: string; source_lesson_id: string | null; material_title: string | null;
    material_url: string | null; admin_note: string | null; material_mode: string | null;
  }> | null;
};

function AdminSchedule({ lang, users, onToast, revision, onChange }: {
  lang: Lang; users: User[]; onToast: (msg: string, type?: 'success' | 'error') => void;
  revision: number; onChange: () => void;
}) {
  const labels = teacherFlowText[lang] || teacherFlowText.ru;
  const copy = adminScheduleCopy[lang];
  const returnFocus = useRef<HTMLButtonElement | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [view, setView] = useState('lessons');
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [teacherFilter, setTeacherFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reload, setReload] = useState(0);
  const [formError, setFormError] = useState('');
  const [fallbackDay, setFallbackDay] = useState('Monday');
  const [linkedLessonId, setLinkedLessonId] = useState('');
  const [editingType, setEditingType] = useState<LessonType>('individual');
  const [teachers, setTeachers] = useState<TeacherDirectoryItem[]>([]);
  const [groups, setGroups] = useState<StudentGroup[]>([]);
  const [workbooks, setWorkbooks] = useState<Workbook[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [scheduleRows, setScheduleRows] = useState<AdminLessonRow[]>([]);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [teacherId, setTeacherId] = useState('');
  const [targetMode, setTargetMode] = useState<'group' | 'student'>('group');
  const [groupId, setGroupId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [workbookId, setWorkbookId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [sourceLessonId, setSourceLessonId] = useState('');
  const [blocks, setBlocks] = useState<BlockDraft>(() => emptyBlockDraft());
  const [materialsOpen, setMaterialsOpen] = useState(false);
  const [date, setDate] = useState(localScheduleDate);
  const [time, setTime] = useState('15:00');
  const [duration, setDuration] = useState('50');
  const [format, setFormat] = useState<'online' | 'offline'>('online');
  const [topic, setTopic] = useState('');
  const [status, setStatus] = useState<LessonStatus>('scheduled');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminLessonRow | null>(null);
  const [deleteSaving, setDeleteSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    const request = supabase.from('schedules')
      .select('id,user_id,group_id,teacher_id,source_lesson_id,day,scheduled_date,time,topic,lesson_type,lesson_status,duration_minutes,room,online_url,is_conducted,started_at,completed_at,lesson_plan_blocks(block_kind,source_lesson_id,material_title,material_url,admin_note,material_mode)')
      .order('scheduled_date', { ascending: false, nullsFirst: false })
      .order('time', { ascending: true })
      .limit(QUERY_LIMITS.adminList);
    Promise.all([request, listTeacherDirectory(users)]).then(([result, directory]) => {
      if (!active) return;
      if (result.error) throw result.error;
      setScheduleRows(result.data || []);
      setTeachers(directory.teachers);
      setGroups(directory.groups);
    }).catch(error => { if (active) setLoadError(friendlyActionError(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision, reload, users]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    listWorkbooks().then(rows => { if (active) setWorkbooks(rows); })
      .catch(error => { if (active) setFormError(friendlyActionError(error)); });
    return () => { active = false; };
  }, [open]);

  useEffect(() => {
    if (!workbookId) return;
    let active = true;
    listUnits(workbookId).then(rows => { if (active) setUnits(rows); })
      .catch(error => { if (active) setFormError(friendlyActionError(error)); });
    return () => { active = false; };
  }, [workbookId]);

  useEffect(() => {
    if (!unitId) return;
    let active = true;
    listLessons(unitId).then(rows => { if (active) setLessons(rows); })
      .catch(error => { if (active) setFormError(friendlyActionError(error)); });
    return () => { active = false; };
  }, [unitId]);

  useEffect(() => {
    if (!open || !linkedLessonId || !workbooks.length) return;
    let active = true;
    Promise.all([getLessonById(linkedLessonId), listUnitsForWorkbooks(workbooks.map(workbook => workbook.id))]).then(([lesson, units]) => {
      if (!active || !lesson) return;
      const unit = units.find(item => item.id === lesson.unit_id);
      if (unit) {
        setWorkbookId(current => current || unit.workbook_id);
        setUnitId(current => current || unit.id);
      }
    }).catch(error => { if (active) setFormError(friendlyActionError(error)); });
    return () => { active = false; };
  }, [open, linkedLessonId, workbooks]);

  const selectedTeacher = teachers.find(teacher => teacher.id === teacherId) || null;
  const assignedGroups = selectedTeacher ? groups.filter(group => selectedTeacher.assignedGroupIds.includes(group.id) || group.teacherId === selectedTeacher.id || group.id === groupId) : [];
  const assignedStudents = users.filter(user => selectedTeacher && (selectedTeacher.assignedStudentIds.includes(user.id) || user.id === studentId));
  const selectedLesson = lessons.find(lesson => lesson.id === sourceLessonId) || null;

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (!selectedTeacher) return setFormError(labels.selectTeacher);
    const group = groups.find(item => item.id === groupId) || null;
    const targetStudentId = targetMode === 'group' ? group?.studentIds[0] : studentId;
    if (!targetStudentId) return setFormError(labels.selectTarget);
    const assignedBlocks: TeacherLessonPlanBlockInput[] = lessonBlockOptions
      .filter(option => blocks[option.kind]?.enabled)
      .map((option, index) => {
        const draft = blocks[option.kind];
        const blockLesson = lessons.find(lesson => lesson.id === draft.sourceLessonId);
        const effectiveSourceLessonId = draft.sourceLessonId || (draft.materialMode === 'interactive' ? sourceLessonId : '');
        const effectiveLesson = blockLesson || lessons.find(lesson => lesson.id === effectiveSourceLessonId);
        return {
          blockKind: option.kind,
          sourceLessonId: effectiveSourceLessonId || null,
          materialTitle: draft.materialTitle || effectiveLesson?.title || option.label,
          materialUrl: draft.materialUrl || null,
          adminNote: draft.adminNote || '',
          materialMode: draft.materialMode,
          position: index,
        };
      });
    const previousLesson = scheduleRows.find(row => row.id === editingLessonId);
    setFormError('');
    setSaving(true);
    try {
      const savedLesson = await saveTeacherLesson({
        id: editingLessonId || undefined,
        teacherId: selectedTeacher.id,
        studentId: targetStudentId,
        groupId: targetMode === 'group' ? groupId : null,
        sourceLessonId: sourceLessonId || assignedBlocks[0]?.sourceLessonId || null,
        date,
        day: date ? isoDay(date) : fallbackDay,
        time,
        title: topic || selectedLesson?.title || group?.name || users.find(user => user.id === targetStudentId)?.name || 'Lesson',
        type: targetMode === 'group' ? 'group' : editingType === 'trial' ? 'trial' : 'individual',
        status,
        durationMinutes: Number(duration),
        room: format === 'offline' ? previousLesson?.room || 'Offline' : null,
        onlineUrl: format === 'online' ? previousLesson?.online_url || 'online' : null,
        comment: `${format === 'online' ? labels.online : labels.offline} · ${duration} ${labels.minutes}`,
        assignedBlocks,
      });
      setEditingLessonId(savedLesson.id);
      await syncLessonBlockContentForStudents({
        lessonId: savedLesson.id,
        teacherId: selectedTeacher.id,
        studentIds: targetMode === 'group' ? (group?.studentIds || []) : [targetStudentId],
        date,
        time,
        blocks: assignedBlocks,
      });
      setOpen(false);
      onChange();
      onToast(copy.saved);
    } catch (error) {
      setFormError(friendlyActionError(error));
    } finally {
      setSaving(false);
    }
  };

  const resetMaterials = () => {
    setWorkbookId('');
    setUnitId('');
    setUnits([]);
    setLessons([]);
    setSourceLessonId('');
    setLinkedLessonId('');
  };

  const openCreate = (event: React.MouseEvent<HTMLButtonElement>) => {
    returnFocus.current = event.currentTarget;
    setEditingLessonId(null);
    setEditingType('individual');
    setTeacherId('');
    setTargetMode('student');
    setGroupId('');
    setStudentId('');
    setDate(localScheduleDate());
    setFallbackDay('Monday');
    setTime('15:00');
    setDuration('50');
    setFormat('online');
    setTopic('');
    setStatus('scheduled');
    setBlocks(emptyBlockDraft());
    setMaterialsOpen(false);
    resetMaterials();
    setFormError('');
    setOpen(true);
  };

  const editLesson = (row: AdminLessonRow, trigger: HTMLButtonElement) => {
    returnFocus.current = trigger;
    resetMaterials();
    setFormError('');
    setEditingType(row.lesson_type === 'trial' ? 'trial' : 'individual');
    setEditingLessonId(row.id);
    setTeacherId(row.teacher_id || '');
    setTargetMode(row.group_id ? 'group' : 'student');
    setGroupId(row.group_id || '');
    setStudentId(row.user_id || '');
    setDate(row.scheduled_date || '');
    setFallbackDay(row.day);
    setTime(row.time.slice(0, 5) || '15:00');
    setDuration(String(row.duration_minutes || 50));
    setStatus(row.is_conducted ? 'completed' : (row.lesson_status || 'scheduled') as LessonStatus);
    setFormat(row.online_url ? 'online' : 'offline');
    setTopic(row.topic || '');
    setSourceLessonId(row.source_lesson_id || '');
    setLinkedLessonId(row.source_lesson_id || '');
    const nextBlocks = emptyBlockDraft();
    (row.lesson_plan_blocks || []).forEach(block => {
      const kind = block.block_kind as LessonBlockKind;
      if (!nextBlocks[kind]) return;
      nextBlocks[kind] = {
        enabled: true,
        sourceLessonId: block.source_lesson_id || '',
        materialTitle: block.material_title || '',
        materialUrl: block.material_url || '',
        adminNote: block.admin_note || '',
        materialMode: block.material_mode === 'interactive' ? 'interactive' : 'file_link',
      };
    });
    setBlocks(nextBlocks);
    setMaterialsOpen(Boolean(row.source_lesson_id || row.lesson_plan_blocks?.length));
    setOpen(true);
  };

  const confirmDeleteLesson = async () => {
    if (!deleteTarget) return;
    setDeleteSaving(true);
    try {
      await deleteTeacherLesson(deleteTarget.id);
      if (editingLessonId === deleteTarget.id) {
        setEditingLessonId(null);
        setBlocks(emptyBlockDraft());
        setTopic('');
      }
      onChange();
      setDeleteTarget(null);
      onToast(copy.deleted);
    } catch (error) {
      onToast(friendlyActionError(error), 'error');
    } finally {
      setDeleteSaving(false);
    }
  };

  const updateBlock = (kind: LessonBlockKind, patch: Partial<BlockDraft[LessonBlockKind]>) => {
    setBlocks(prev => ({ ...prev, [kind]: { ...prev[kind], ...patch } }));
  };

  const teacherNames = new Map(teachers.map(teacher => [teacher.id, teacherName(teacher)]));
  const groupNames = new Map(groups.map(group => [group.id, group.name]));
  const studentNames = new Map(users.map(student => [student.id, student.name]));
  const query = search.trim().toLocaleLowerCase();
  const matching = scheduleRows.map(row => ({
    row,
    topic: row.topic || labels.noData,
    teacher: teacherNames.get(row.teacher_id || ''),
    participant: groupNames.get(row.group_id || '') || studentNames.get(row.user_id),
    rowStatus: row.is_conducted ? 'completed' : row.lesson_status || 'scheduled',
  })).filter(({ row, topic, teacher, participant }) => (
    (!teacherFilter || teacherFilter === row.teacher_id) &&
    [topic, teacher, participant].some(value => value?.toLocaleLowerCase().includes(query))
  ));
  const statusCounts = new Map<string, number>();
  matching.forEach(({ rowStatus }) => statusCounts.set(rowStatus, (statusCounts.get(rowStatus) ?? 0) + 1));
  const quickStatuses = [
    { value: '', label: copy.all, count: matching.length },
    { value: 'scheduled', label: copy.planned, count: statusCounts.get('scheduled') ?? 0 },
    { value: 'completed', label: copy.completed, count: statusCounts.get('completed') ?? 0 },
  ];
  const otherStatuses = lessonStatuses.filter(item => item !== 'scheduled' && item !== 'completed');
  const otherStatus = otherStatuses.find(item => item === statusFilter);
  const filtered = statusFilter ? matching.filter(({ rowStatus }) => statusFilter === rowStatus) : matching;
  const hasFilters = Boolean(search || teacherFilter || statusFilter);
  const showsLessons = view === 'lessons';
  const searchLabel = showsLessons ? copy.search : copy.searchStudents;
  const searchValue = showsLessons ? search : studentSearch;
  const changeStatus = (value: string) => { setStatusFilter(value); setPage(0); };
  const changeSearch = (value: string) => {
    if (showsLessons) {
      setSearch(value);
      setPage(0);
    } else {
      setStudentSearch(value);
    }
  };
  const clearSearch = () => { changeSearch(''); searchInput.current?.focus(); };
  const resetFilters = () => { clearSearch(); setTeacherFilter(''); changeStatus(''); };
  const locale = scheduleLocale(lang);
  const pageSize = 8;
  const pageCount = Math.ceil(filtered.length / pageSize);
  const currentPage = Math.min(page, Math.max(0, pageCount - 1));

  return <Tabs value={view} onValueChange={setView}>
    <div className="admin-schedule-controls">
      <div className="admin-schedule-toolbar" data-view={view}>
        <TabsList className="admin-schedule-tabs" aria-label={t(lang, 'admin_schedule_tab').replace('📅 ', '')}>
          <TabsTrigger value="lessons">{labels.allLessons}</TabsTrigger>
          <TabsTrigger value="students">{t(lang, 'admin_schedule_title').replace('📅 ', '')}</TabsTrigger>
        </TabsList>
        <div className="admin-schedule-search">
          <Search size={18} aria-hidden="true" />
          <input ref={searchInput} type="search" placeholder={searchLabel} aria-label={searchLabel} value={searchValue} onChange={event => changeSearch(event.target.value)} />
          {searchValue && <button type="button" aria-label={copy.clearSearch} onClick={clearSearch}><X size={16} /></button>}
        </div>
        {showsLessons && (
          <Select value={teacherFilter || 'all'} onValueChange={value => { setTeacherFilter(value === 'all' ? '' : value); setPage(0); }}>
            <SelectTrigger className="admin-schedule-input admin-schedule-teacher-filter" aria-label={labels.teacher}>
              <UserRound size={16} aria-hidden="true" /><SelectValue />
            </SelectTrigger>
            <SelectContent smoothScroll className="admin-schedule-options" position="popper">
              <SelectItem value="all">{copy.allTeachers}</SelectItem>
              {teachers.map(teacher => <SelectItem key={teacher.id} value={teacher.id}>{teacherName(teacher)}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <button type="button" className="admin-schedule-button admin-schedule-primary admin-schedule-assign" onClick={openCreate}>
          <Plus size={19} aria-hidden="true" />{copy.assign}
        </button>
      </div>
      {showsLessons && <div className="admin-schedule-status-filters" role="group" aria-label={labels.status}>
        {quickStatuses.map(({ value, label, count }) => (
          <button key={value} type="button" aria-pressed={statusFilter === value} className="admin-schedule-filter-chip" onClick={() => changeStatus(value)}>
            {label}{!loading && !loadError && <span className="admin-schedule-count">{count}</span>}
          </button>
        ))}
        <Select value={otherStatus ?? ''} onValueChange={changeStatus}>
          <SelectTrigger className="admin-schedule-filter-chip" aria-label={copy.otherStatuses} data-active={Boolean(otherStatus)}>
            <SelectValue placeholder={copy.otherStatuses} />
          </SelectTrigger>
          <SelectContent smoothScroll className="admin-schedule-options" position="popper">
            {otherStatuses.map(item => <SelectItem key={item} value={item}>{adminLessonStatus(item, lang)}</SelectItem>)}
          </SelectContent>
        </Select>
        {hasFilters && <button type="button" className="admin-schedule-reset" onClick={resetFilters}><X size={15} aria-hidden="true" />{copy.reset}</button>}
      </div>}
    </div>
    <TabsContent value="lessons" forceMount className="admin-schedule-tab">
      {loading ? <p className="admin-schedule-panel admin-schedule-empty" role="status"><Loader2 size={22} className="animate-spin" aria-hidden="true" />{copy.loading}</p> : loadError ? (
        <div className="admin-schedule-panel admin-schedule-empty" role="alert"><p>{loadError}</p><button type="button" className="admin-schedule-button" onClick={() => setReload(value => value + 1)}>{copy.retry}</button></div>
      ) : filtered.length ? (
        <div className="admin-schedule-panel admin-schedule-agenda">
          <div className="admin-schedule-list-labels" aria-hidden="true">
            <span>{copy.when}</span><span>{copy.lesson}</span><span>{labels.teacher}</span><span>{labels.status}</span><span>{copy.action}</span>
          </div>
          <ul className="admin-schedule-list">
            {filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize).map(({ row, topic, teacher, participant, rowStatus }) => {
              const date = adminLessonDate(row);
              const type = row.lesson_type === 'trial' ? 'trial' : row.group_id || row.lesson_type === 'group' ? 'group' : 'individual';
              const timeLabel = scheduleTime(row.time);
              const lessonTeacher = teachers.find(item => item.id === row.teacher_id);
              const count = row.lesson_plan_blocks?.length || 0;
              return (
                <li key={row.id} className="admin-schedule-lesson" data-type={type}>
                  <div className="admin-schedule-when">
                    <span className="admin-schedule-date-tile" aria-hidden="true" data-missing={!date}>
                      {date ? <><span>{date.toLocaleDateString(locale, { month: 'short' }).replace(/\.$/, '')}</span><b>{date.getDate()}</b><small>{date.getFullYear()}</small></> : <><b>—</b><small>{copy.noDate}</small></>}
                    </span>
                    <div>
                      <strong>{timeLabel}</strong>
                      {date ? <><small aria-hidden="true">{date.toLocaleDateString(locale, { weekday: 'long' })}</small><span className="sr-only">{date.toLocaleDateString(locale, { dateStyle: 'long' })}</span></> : <><small>{adminWeekday(row.day, lang)}</small><span className="sr-only">{copy.noDate}</span></>}
                    </div>
                  </div>
                  <div className="admin-schedule-topic">
                    <strong>{topic}</strong>
                    <div className="admin-schedule-lesson-meta">
                      <span>{participant || labels.noData}</span><span className="admin-schedule-format">{copy[type]}</span>
                      {count > 0 && <span title={copy.blocks}><Layers size={13} aria-hidden="true" /><span className="sr-only">{copy.blocks} </span>{count}</span>}
                    </div>
                  </div>
                  <div className="admin-schedule-teacher">
                    {teacher ? <><TeacherAvatar src={lessonTeacher?.avatarUrl} name={teacher} size="sm" />{teacher}</> : '—'}
                  </div>
                  <span className="admin-schedule-status" data-status={rowStatus}>{adminLessonStatus(rowStatus, lang)}</span>
                  <div className="admin-schedule-row-actions">
                    <button type="button" className="admin-schedule-icon-button" onClick={event => editLesson(row, event.currentTarget)} aria-label={`${labels.editLesson} · ${topic}`} title={labels.editLesson}><Pencil size={16} /></button>
                    <button type="button" className="admin-schedule-icon-button admin-schedule-danger admin-trash-button" onClick={() => setDeleteTarget(row)} aria-label={`${labels.deleteLesson} · ${topic}`} title={labels.deleteLesson}><Trash2 size={16} /></button>
                  </div>
                </li>
              );
            })}
          </ul>
          {pageCount > 1 && (
            <div className="admin-schedule-pagination">
              <button type="button" className="admin-schedule-icon-button" aria-label={copy.previous} disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={18} /></button>
              <button type="button" className="admin-schedule-icon-button" aria-label={copy.next} disabled={currentPage + 1 === pageCount} onClick={() => setPage(currentPage + 1)}><ChevronRight size={18} /></button>
            </div>
          )}
        </div>
      ) : (
        <div className="admin-schedule-panel admin-schedule-empty" role="status">
          <span className="admin-schedule-icon"><CalendarDays size={23} aria-hidden="true" /></span>
          <p>{hasFilters ? copy.noMatches : copy.noLessons}</p>
        </div>
      )}
    </TabsContent>
    <TabsContent value="students" forceMount className="admin-schedule-tab">
      <AdminStudentSchedules lang={lang} users={users} query={studentSearch} renderAvatar={user => <UserAvatar user={user} />} onToast={onToast}
        revision={revision} onChange={onChange} />
    </TabsContent>

    {open && <Dialog open onOpenChange={value => { if (!value && !saving) setOpen(false); }}>
      <DialogContent className="admin-schedule admin-schedule-dialog" overlayClassName="admin-schedule-overlay"
        onCloseAutoFocus={event => { event.preventDefault(); returnFocus.current?.focus(); }}>
        <header className="admin-schedule-dialog-heading">
          <span className="admin-schedule-icon"><CalendarPlus size={24} aria-hidden="true" /></span>
          <div><DialogTitle>{editingLessonId ? labels.editLesson : labels.scheduleTitle}</DialogTitle><DialogDescription>{labels.scheduleHint}</DialogDescription></div>
        </header>
        <form onSubmit={handleSave} className="admin-schedule-form">
          <fieldset className="admin-schedule-form-scroll" disabled={saving}>
            <section className="admin-schedule-form-section">
              <h4>{copy.participants}</h4>
              <div className="admin-schedule-fields admin-schedule-edit-target">
                <label className="admin-schedule-field">{labels.teacher}
                  <Select value={teacherId || undefined} onValueChange={value => { setTeacherId(value); setGroupId(''); setStudentId(''); }}>
                    <SelectTrigger aria-label={labels.teacher} className="admin-schedule-input"><SelectValue placeholder={labels.selectTeacher} /></SelectTrigger>
                    <SelectContent smoothScroll className="admin-schedule-options admin-schedule-dialog-options" position="popper" sideOffset={5}>{teachers.length ? teachers.map(teacher => <SelectItem key={teacher.id} value={teacher.id}>{teacherName(teacher)}</SelectItem>) : <SelectEmpty text={labels.empty} />}</SelectContent>
                  </Select>
                </label>
                <div className="admin-schedule-field"><span>{copy.recipient}</span>
                  <div className="admin-schedule-segments admin-schedule-recipient" role="group" aria-label={copy.recipient}>
                    {(['group', 'student'] as const).map(mode => <button key={mode} type="button" aria-pressed={targetMode === mode} onClick={() => { if (targetMode !== mode) { setTargetMode(mode); setGroupId(''); setStudentId(''); } }}>{mode === 'group' ? labels.group : labels.student}</button>)}
                  </div>
                </div>
                {targetMode === 'group' ? (
                  <label className="admin-schedule-field">{labels.group}
                    <Select value={groupId || undefined} onValueChange={setGroupId}>
                      <SelectTrigger aria-label={labels.group} className="admin-schedule-input"><SelectValue placeholder={copy.selectGroup} /></SelectTrigger>
                      <SelectContent smoothScroll className="admin-schedule-options admin-schedule-dialog-options" position="popper" sideOffset={5}>{assignedGroups.length ? assignedGroups.map(group => <SelectItem key={group.id} value={group.id}>{group.name} · {group.studentIds.length}</SelectItem>) : <SelectEmpty text={selectedTeacher ? labels.noGroups : labels.selectTeacher} />}</SelectContent>
                    </Select>
                  </label>
                ) : (
                  <label className="admin-schedule-field">{labels.student}
                    <Select value={studentId || undefined} onValueChange={setStudentId}>
                      <SelectTrigger aria-label={labels.student} className="admin-schedule-input"><SelectValue placeholder={copy.selectStudent} /></SelectTrigger>
                      <SelectContent smoothScroll className="admin-schedule-options admin-schedule-dialog-options" position="popper" sideOffset={5}>{assignedStudents.length ? assignedStudents.map(student => <SelectItem key={student.id} value={student.id}>{student.name}</SelectItem>) : <SelectEmpty text={selectedTeacher ? labels.noStudents : labels.selectTeacher} />}</SelectContent>
                    </Select>
                  </label>
                )}
              </div>
            </section>
            <section className="admin-schedule-form-section">
              <h4>{copy.details}</h4>
              <div className="admin-schedule-fields">
                <div className="admin-schedule-field"><label htmlFor="admin-lesson-date">{labels.date}</label>
                  <DatePicker id="admin-lesson-date" label={labels.date} value={date} lang={lang} onChange={setDate} compact openBelow clearable={!!editingLessonId}
                    className="admin-schedule-input admin-schedule-picker-trigger" popoverClassName="admin-schedule admin-schedule-picker-popup" />
                </div>
                <div className="admin-schedule-field"><label htmlFor="admin-lesson-time">{labels.time}</label>
                  <ConferenceTime id="admin-lesson-time" label={labels.time} value={time} lang={lang} onChange={setTime}
                    triggerClassName="admin-schedule-input admin-schedule-picker-trigger" popoverClassName="admin-schedule admin-schedule-picker-popup" optionsClassName="admin-schedule-options admin-schedule-time-options" />
                </div>
                <div className="admin-schedule-field"><label htmlFor="admin-lesson-duration">{labels.duration} ({labels.minutes})</label>
                  <AdminLessonDuration id="admin-lesson-duration" label={labels.duration} value={duration} lang={lang} onChange={setDuration} />
                </div>
                <label className="admin-schedule-field">{labels.topic}<input value={topic} onChange={e => setTopic(e.target.value)} placeholder="Colors, Family, Unit 1…" className="admin-schedule-input" /></label>
                <label className="admin-schedule-field">{labels.format}
                  <Select value={format} onValueChange={value => setFormat(value as 'online' | 'offline')}>
                    <SelectTrigger aria-label={labels.format} className="admin-schedule-input"><SelectValue /></SelectTrigger>
                    <SelectContent smoothScroll className="admin-schedule-options admin-schedule-dialog-options" position="popper" sideOffset={5}><SelectItem value="online">{labels.online}</SelectItem><SelectItem value="offline">{labels.offline}</SelectItem></SelectContent>
                  </Select>
                </label>
                <label className="admin-schedule-field">{labels.status}
                  <Select value={status} onValueChange={value => setStatus(value as LessonStatus)}>
                    <SelectTrigger aria-label={labels.status} className="admin-schedule-input"><SelectValue /></SelectTrigger>
                    <SelectContent smoothScroll className="admin-schedule-options admin-schedule-dialog-options" position="popper" sideOffset={5}>{lessonStatuses.map(item => <SelectItem key={item} value={item}>{adminLessonStatus(item, lang)}</SelectItem>)}</SelectContent>
                  </Select>
                </label>
              </div>
            </section>
            <section className="admin-schedule-form-section admin-schedule-materials">
              <h4>
                <button type="button" className="admin-schedule-disclosure" aria-expanded={materialsOpen} aria-controls="admin-schedule-materials" onClick={() => setMaterialsOpen(value => !value)}>
                  {copy.materials}<ChevronDown size={17} aria-hidden="true" />
                </button>
              </h4>
              <div id="admin-schedule-materials" hidden={!materialsOpen}>
                <div className="admin-schedule-fields admin-schedule-workbook-fields">
                  <label className="admin-schedule-field"><span className="admin-schedule-workbook-label">{copy.workbook}</span>
                    <Select value={workbookId || undefined} onValueChange={value => { setLinkedLessonId(''); setWorkbookId(value); setUnits([]); setUnitId(''); setLessons([]); setSourceLessonId(''); }}>
                      <SelectTrigger aria-label={copy.workbook} className="admin-schedule-input"><SelectValue placeholder={copy.workbook} /></SelectTrigger>
                      <SelectContent smoothScroll className="admin-schedule-options admin-schedule-dialog-options" position="popper" sideOffset={5}>{workbooks.length ? workbooks.map(workbook => <SelectItem key={workbook.id} value={workbook.id}>{workbook.title}</SelectItem>) : <SelectEmpty text={labels.noWorkbooks} />}</SelectContent>
                    </Select>
                  </label>
                  <label className="admin-schedule-field"><span className="admin-schedule-workbook-label">{copy.unit}</span>
                    <Select disabled={!workbookId} value={unitId || undefined} onValueChange={value => { setLinkedLessonId(''); setUnitId(value); setLessons([]); setSourceLessonId(''); }}>
                      <SelectTrigger aria-label={copy.unit} className="admin-schedule-input"><SelectValue placeholder={copy.unit} /></SelectTrigger>
                      <SelectContent smoothScroll className="admin-schedule-options admin-schedule-dialog-options" position="popper" sideOffset={5}>{units.length ? units.map(unit => <SelectItem key={unit.id} value={unit.id}>{unit.unit_number}. {unit.title}</SelectItem>) : <SelectEmpty text={workbookId ? labels.noUnits : 'Workbook'} />}</SelectContent>
                    </Select>
                  </label>
                  <label className="admin-schedule-field"><span className="admin-schedule-workbook-label">{copy.lesson}</span>
                    <Select disabled={!unitId} value={sourceLessonId || undefined} onValueChange={value => { setSourceLessonId(value); const lesson = lessons.find(item => item.id === value); if (lesson && !topic) setTopic(lesson.title); }}>
                      <SelectTrigger aria-label={copy.lesson} className="admin-schedule-input"><SelectValue placeholder={copy.lesson} /></SelectTrigger>
                      <SelectContent smoothScroll className="admin-schedule-options admin-schedule-dialog-options" position="popper" sideOffset={5}>{lessons.length ? lessons.map(lesson => <SelectItem key={lesson.id} value={lesson.id}>{lesson.lesson_number}. {lesson.title} · {lesson.type}</SelectItem>) : <SelectEmpty text={unitId ? labels.noLessons : labels.unit} />}</SelectContent>
                    </Select>
                  </label>
                </div>
                <div className="admin-schedule-blocks">
                  <div className="admin-schedule-blocks-heading"><h5>{labels.blocks}</h5><span>{lessonBlockOptions.filter(option => blocks[option.kind].enabled).length} / {lessonBlockOptions.length}</span></div>
                  <div className="admin-schedule-block-grid">
                    {lessonBlockOptions.map(option => {
                      const draft = blocks[option.kind];
                      const matchingLessons = lessons.filter(lesson => lesson.type === option.lessonType);
                      const sourceOptions = matchingLessons.length ? matchingLessons : lessons;
                      return (
                        <div key={option.kind} className="admin-schedule-block" data-enabled={draft.enabled}>
                          <label className="admin-schedule-block-label">
                            <span className="admin-schedule-block-name">{option.label}</span>
                            <span className="admin-schedule-block-toggle"><input type="checkbox" checked={draft.enabled} onChange={event => updateBlock(option.kind, { enabled: event.target.checked })} className="admin-schedule-checkbox" /><Check size={14} strokeWidth={3} aria-hidden="true" /></span>
                          </label>
                          <div className="admin-schedule-segments">
                            <button
                              type="button"
                              onClick={() => updateBlock(option.kind, { enabled: true, materialMode: 'file_link' })}
                              aria-pressed={draft.enabled && draft.materialMode === 'file_link'}
                            >
                              {lang === 'en' ? 'Link' : lang === 'ua' ? 'Посилання' : 'Ссылка'}
                            </button>
                            <button
                              type="button"
                              onClick={() => updateBlock(option.kind, { enabled: true, materialMode: 'interactive', materialUrl: '' })}
                              aria-pressed={draft.enabled && draft.materialMode === 'interactive'}
                            >
                              {lang === 'en' ? 'Interactive' : lang === 'ua' ? 'Інтерактив' : 'Интерактив'}
                            </button>
                          </div>
                          {draft.enabled && (
                            <div className="admin-schedule-block-details">
                              <Select value={draft.sourceLessonId || undefined} onValueChange={value => updateBlock(option.kind, { sourceLessonId: value, materialTitle: lessons.find(lesson => lesson.id === value)?.title || draft.materialTitle })}>
                                <SelectTrigger className="admin-schedule-input"><SelectValue placeholder={draft.materialMode === 'interactive' ? (lang === 'en' ? 'Interactive lesson' : lang === 'ua' ? 'Інтерактивний урок' : 'Интерактивный урок') : copy.lesson} /></SelectTrigger>
                                <SelectContent smoothScroll className="admin-schedule-options admin-schedule-dialog-options" position="popper" sideOffset={5}>{sourceOptions.length ? sourceOptions.map(lesson => <SelectItem key={lesson.id} value={lesson.id}>{lesson.title}</SelectItem>) : <SelectEmpty text={labels.noLessons} />}</SelectContent>
                              </Select>
                              <input value={draft.materialTitle} onChange={event => updateBlock(option.kind, { materialTitle: event.target.value })} aria-label={labels.materials} placeholder={labels.materials} className="admin-schedule-input" />
                              {draft.materialMode === 'file_link' ? (
                                <input value={draft.materialUrl} onChange={event => updateBlock(option.kind, { materialUrl: event.target.value })} aria-label={lang === 'en' ? 'Link' : lang === 'ua' ? 'Посилання' : 'Ссылка'} placeholder="https://..." className="admin-schedule-input admin-schedule-block-url" />
                              ) : (
                                <div className="admin-schedule-block-hint">
                                  {lang === 'en'
                                    ? 'The student will open this as an interactive assignment. The result will return to the teacher automatically.'
                                    : lang === 'ua'
                                      ? 'Учень відкриє це як інтерактивне завдання. Результат автоматично повернеться вчителю.'
                                      : 'Ученик откроет это как интерактивное задание. Результат автоматически вернётся учителю.'}
                                </div>
                              )}
                              <textarea value={draft.adminNote} onChange={event => updateBlock(option.kind, { adminNote: event.target.value })} aria-label={lang === 'en' ? 'Admin note' : lang === 'ua' ? 'Нотатка адміністратора' : 'Заметка администратора'} placeholder={lang === 'en' ? 'Admin note' : lang === 'ua' ? 'Нотатка адміністратора' : 'Заметка администратора'} className="admin-schedule-input" />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          </fieldset>
          <footer className="admin-schedule-dialog-footer">
            {formError && <p className="admin-schedule-error" role="alert">{formError}</p>}
            <button type="button" className="admin-schedule-button" onClick={() => setOpen(false)} disabled={saving}>{t(lang, 'admin_cancel')}</button>
            <button type="submit" className="admin-schedule-button admin-schedule-primary" disabled={saving}>
              {saving ? <Loader2 size={17} className="animate-spin" /> : <CheckCircle2 size={17} />}{labels.saveLesson}
            </button>
          </footer>
        </form>
      </DialogContent>
    </Dialog>}
    <AnimatePresence>
      {deleteTarget && (
        <ConfirmActionModal
          title={labels.deleteLesson}
          message={<>{labels.deleteConfirm}<br /><strong>{deleteTarget.topic}</strong></>}
          confirmLabel={labels.deleteLesson}
          cancelLabel={t(lang, 'admin_cancel')}
          onConfirm={confirmDeleteLesson}
          onCancel={() => setDeleteTarget(null)}
          busy={deleteSaving}
        />
      )}
    </AnimatePresence>
  </Tabs>;
}

const contentIcons = { lesson: BookOpen, homework: Pencil, practice: Gamepad2, grammar: NotebookPen, listening: Headphones, checkpoint: Flag };
type PlannerBlock = 'theory' | 'lesson_tasks' | 'homework' | 'practice' | 'grammar' | 'listening' | 'checkpoint';

function ContentSelect({ label, placeholder = label, value, onChange, children, disabled, triggerRef }: {
  label: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
  disabled?: boolean;
  triggerRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <div className="admin-content__field">
      <span className="admin-content__field-label">{label}</span>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger ref={triggerRef} aria-label={label} className="admin-content__input"><SelectValue placeholder={placeholder} /></SelectTrigger>
        <SelectContent className="admin-content__options">{children}</SelectContent>
      </Select>
    </div>
  );
}

function TeacherContentPlanner({ lang, users, onToast, onAssigned, disabled }: {
  lang: Lang;
  users: User[];
  onToast: (msg: string, type?: 'success' | 'error') => void;
  onAssigned: (studentIds: string[]) => void;
  disabled: boolean;
}) {
  const copy = adminContentCopy[lang];
  const labels = teacherFlowText[lang] || teacherFlowText.ru;
  const [teachers, setTeachers] = useState<TeacherDirectoryItem[]>([]);
  const [groups, setGroups] = useState<StudentGroup[]>([]);
  const [teacherId, setTeacherId] = useState('');
  const [targetMode, setTargetMode] = useState<'group' | 'student'>('group');
  const [groupId, setGroupId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [title, setTitle] = useState('');
  const [link, setLink] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [materialMode, setMaterialMode] = useState<'file_link' | 'interactive'>('file_link');
  const [workbooks, setWorkbooks] = useState<Workbook[]>([]);
  const [workbookId, setWorkbookId] = useState('');
  const [units, setUnits] = useState<Unit[]>([]);
  const [unitId, setUnitId] = useState('');
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [interactiveLessonId, setInteractiveLessonId] = useState('');
  const [blocks, setBlocks] = useState<PlannerBlock[]>([]);
  const [saving, setSaving] = useState(false);
  const blockOptions: Array<{ id: PlannerBlock; label: string; type: ContentType; emoji: string }> = [
    { id: 'theory', label: 'Theory', type: 'lesson', emoji: '📘' },
    { id: 'lesson_tasks', label: 'Lesson Tasks', type: 'practice', emoji: '🧩' },
    { id: 'homework', label: 'Homework', type: 'homework', emoji: '📚' },
    { id: 'practice', label: 'Practice', type: 'practice', emoji: '🎮' },
    { id: 'grammar', label: 'Grammar', type: 'grammar', emoji: '📝' },
    { id: 'listening', label: 'Listening', type: 'listening', emoji: '🎧' },
    { id: 'checkpoint', label: 'Unit Checkpoint', type: 'checkpoint', emoji: '🏁' },
  ];

  useEffect(() => {
    Promise.all([listTeacherDirectory(users), listWorkbooks()]).then(([data, workbookRows]) => {
      setTeachers(data.teachers);
      setGroups(data.groups);
      setWorkbooks(workbookRows);
    }).catch(error => onToast(friendlyActionError(error), 'error'));
  }, [onToast, users]);

  useEffect(() => {
    if (!workbookId) return;
    let active = true;
    listUnits(workbookId)
      .then(data => { if (active) setUnits(data); })
      .catch(error => { if (active) onToast(friendlyActionError(error), 'error'); });
    return () => { active = false; };
  }, [onToast, workbookId]);

  useEffect(() => {
    if (!unitId) return;
    let active = true;
    listLessons(unitId)
      .then(data => { if (active) setLessons(data); })
      .catch(error => { if (active) onToast(friendlyActionError(error), 'error'); });
    return () => { active = false; };
  }, [onToast, unitId]);

  const selectedTeacher = teachers.find(teacher => teacher.id === teacherId) || null;
  const teacherGroups = selectedTeacher ? groups.filter(group => selectedTeacher.assignedGroupIds.includes(group.id) || group.teacherId === selectedTeacher.id) : [];
  const teacherStudents = users.filter(user => selectedTeacher?.assignedStudentIds.includes(user.id));
  const selectedGroup = groups.find(group => group.id === groupId) || null;
  const selectedStudentIds = targetMode === 'group' ? (selectedGroup?.studentIds || []) : (studentId ? [studentId] : []);

  const toggleBlock = (id: PlannerBlock) => setBlocks(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  const handleSave = async () => {
    if (!selectedTeacher) return onToast(labels.selectTeacher, 'error');
    if (selectedStudentIds.length === 0 || blocks.length === 0) return onToast(labels.selectTarget, 'error');
    if (materialMode === 'interactive' && !interactiveLessonId) return onToast(labels.noLessons, 'error');
    const selectedBlocks = blockOptions.filter(item => blocks.includes(item.id));
    const interactiveLesson = lessons.find(item => item.id === interactiveLessonId) || null;
    const attachment = materialMode === 'file_link' ? file : null;
    setSaving(true);
    try {
      const fileUrl = attachment ? await fileToDataUrl(attachment) : null;
      for (const targetStudentId of selectedStudentIds) {
        const createdAt = Date.now();
        const nextItems: ContentItem[] = selectedBlocks.map(block => ({
          id: crypto.randomUUID(),
          userId: targetStudentId,
          moduleId: `admin-${createdAt}-${block.id}`,
          type: block.type,
          title: `${title || selectedGroup?.name || users.find(user => user.id === targetStudentId)?.name || labels.topic} · ${block.label}`,
          emoji: block.emoji,
          fileUrl,
          fileName: attachment?.name ?? null,
          externalLink: materialMode === 'file_link' && !attachment ? link.trim() || null : null,
          interactiveLessonId: materialMode === 'interactive' ? interactiveLessonId : null,
          materialMode,
          studentResult: materialMode === 'interactive' ? `Interactive: ${interactiveLesson?.title || block.label}` : null,
          unlocked: true,
        }));
        await saveStudentContent(targetStudentId, nextItems);
      }
      setTitle('');
      setLink('');
      setFile(null);
      setMaterialMode('file_link');
      setInteractiveLessonId('');
      onToast(`✅ ${copy.assigned}`);
    } catch (error) {
      onToast(friendlyActionError(error), 'error');
    } finally {
      onAssigned(selectedStudentIds);
      setSaving(false);
    }
  };

  return (
    <section className="admin-content__panel admin-content__planner" aria-labelledby="admin-content-assign-heading">
      <h2 id="admin-content-assign-heading" className="admin-content__heading">{copy.assignTitle}</h2>
      <div className="admin-content__fields">
        <ContentSelect label={labels.teacher} placeholder={labels.selectTeacher} value={teacherId}
          onChange={value => { setTeacherId(value); setGroupId(''); setStudentId(''); }}>
          {teachers.length ? teachers.map(teacher => <SelectItem key={teacher.id} value={teacher.id}>{teacherName(teacher)}</SelectItem>) : <SelectEmpty text={labels.empty} />}
        </ContentSelect>
        <div className="admin-content__field">
          <span className="admin-content__field-label">{labels.group} / {labels.student}</span>
          <div className="student-schedule-tabs" role="group" aria-label={`${labels.group} / ${labels.student}`}>
            {(['group', 'student'] as const).map(mode => (
              <button key={mode} type="button" aria-pressed={targetMode === mode}
                onClick={() => { setTargetMode(mode); setGroupId(''); setStudentId(''); }}>
                {mode === 'group' ? labels.group : labels.student}
              </button>
            ))}
          </div>
        </div>
        {targetMode === 'group' ? (
          <ContentSelect key="group" label={labels.group} value={groupId} onChange={setGroupId}>
            {teacherGroups.length ? teacherGroups.map(group => <SelectItem key={group.id} value={group.id}>{group.name} · {group.studentIds.length}</SelectItem>) : <SelectEmpty text={selectedTeacher ? labels.noGroups : labels.selectTeacher} />}
          </ContentSelect>
        ) : (
          <ContentSelect key="student" label={labels.student} value={studentId} onChange={setStudentId}>
            {teacherStudents.length ? teacherStudents.map(student => <SelectItem key={student.id} value={student.id}>{student.name}</SelectItem>) : <SelectEmpty text={selectedTeacher ? labels.noStudents : labels.selectTeacher} />}
          </ContentSelect>
        )}
        <label className="admin-content__field">
          <span className="admin-content__field-label">{labels.topic}</span>
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Family, Colors, Unit 1…" className="admin-content__input" />
        </label>
        <div className="admin-content__field">
          <span className="admin-content__field-label">{copy.materialType}</span>
          <div className="student-schedule-tabs" role="group" aria-label={copy.materialType}>
            <button type="button" aria-pressed={materialMode === 'file_link'} disabled={saving} onClick={() => setMaterialMode('file_link')}>{copy.fileLink}</button>
            <button type="button" aria-pressed={materialMode === 'interactive'} disabled={saving}
              onClick={() => { setMaterialMode('interactive'); setLink(''); setFile(null); }}>{copy.interactive}</button>
          </div>
        </div>
        {materialMode === 'file_link' ? (
          <div className="admin-content__field">
            <label className="admin-content__field">
              <span className="admin-content__field-label">{copy.link}</span>
              <input type="url" value={file ? '' : link} onChange={e => setLink(e.target.value)} disabled={saving || !!file}
                placeholder={file ? copy.linkWithoutFile : 'https://…'} className="admin-content__input" />
            </label>
            <div className="admin-content__planner-attachment">
              <FileBtn id="planner-material-file" label={t(lang, 'admin_attach_btn')} onFile={setFile} disabled={saving} />
              {file && (
                <div className="admin-content__attachment">
                  <span>{file.name}</span>
                  <button type="button" onClick={() => setFile(null)} disabled={saving} aria-label={copy.removeFile}>
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="admin-content__fields admin-content__fields--interactive">
            <ContentSelect label={copy.workbook} value={workbookId} onChange={value => {
              setWorkbookId(value);
              setUnits([]);
              setUnitId('');
              setLessons([]);
              setInteractiveLessonId('');
            }}>
              {workbooks.length ? workbooks.map(workbook => <SelectItem key={workbook.id} value={workbook.id}>{workbook.title}</SelectItem>) : <SelectEmpty text={labels.noWorkbooks} />}
            </ContentSelect>
            <ContentSelect label={copy.unit} value={unitId} onChange={value => { setUnitId(value); setLessons([]); setInteractiveLessonId(''); }}>
              {units.length ? units.map(unit => <SelectItem key={unit.id} value={unit.id}>{unit.unit_number}. {unit.title}</SelectItem>) : <SelectEmpty text={workbookId ? labels.noUnits : copy.workbook} />}
            </ContentSelect>
            <ContentSelect label={copy.lesson} value={interactiveLessonId} onChange={setInteractiveLessonId}>
              {lessons.length ? lessons.map(lesson => <SelectItem key={lesson.id} value={lesson.id}>{lesson.lesson_number}. {lesson.title} · {lesson.type}</SelectItem>) : <SelectEmpty text={unitId ? labels.noLessons : copy.unit} />}
            </ContentSelect>
          </div>
        )}
      </div>
      <fieldset className="admin-content__block-picker">
        <legend>{copy.blockChoices}</legend>
        <div className="admin-content__choices">
          {blockOptions.map(({ id }) => (
            <button key={id} type="button" aria-pressed={blocks.includes(id)} onClick={() => toggleBlock(id)} className="admin-content__choice">
              <span>{copy[id]}</span><Check size={15} aria-hidden="true" />
            </button>
          ))}
        </div>
      </fieldset>
      <div className="admin-content__actions">
        <button type="button" onClick={handleSave}
          disabled={saving || disabled || !teacherId || !selectedStudentIds.length || !blocks.length || (materialMode === 'interactive' && !interactiveLessonId)}
          className="admin-content__button admin-content__button--primary">
          {saving && <Loader2 className="animate-spin" size={15} aria-hidden="true" />}{copy.assign}
        </button>
      </div>
    </section>
  );
}

export default function Admin({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  const handleSetLang = (l: Lang) => { setLang(l); };
  const currentUser = getCurrentUser();
  const navigate = useNavigate();
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'pending'>('all');
  const [toast, setToast] = useState<{ msg: ReactNode; type: 'success' | 'error' } | null>(null);
  const location = useLocation();
  const [activeSection, setActiveSection] = useState<Section>(() => location.state?.section === 'studentCenter' ? 'studentCenter' : 'students');
  const sectionNavRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = sectionNavRef.current;
    const selected = nav?.querySelector<HTMLButtonElement>('[aria-current="page"]');
    if (!nav || !selected) return;
    const navBounds = nav.getBoundingClientRect();
    const selectedBounds = selected.getBoundingClientRect();
    if (selectedBounds.left < navBounds.left) nav.scrollLeft -= navBounds.left - selectedBounds.left;
    else if (selectedBounds.right > navBounds.right) nav.scrollLeft += selectedBounds.right - navBounds.right;
  }, [activeSection, lang]);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [profileTarget, setProfileTarget] = useState<User | null>(null);
  const [savingUserId, setSavingUserId] = useState<string | null>(null);
  const [deleteSaving, setDeleteSaving] = useState(false);
  const [subscriptionFilters, setSubscriptionFilters] = useState<SubscriptionFilters>({
    query: '',
    planId: 'all',
    lessonFormat: 'all',
    subscriptionStatus: 'all',
    paymentStatus: 'all',
  });
  const [subscriptionPayments, setSubscriptionPayments] = useState<StripePaymentRow[]>([]);
  const [subscriptionFailures, setSubscriptionFailures] = useState<StripePaymentFailureRow[]>([]);
  const [subscriptionRefunds, setSubscriptionRefunds] = useState<StripeRefundRow[]>([]);
  const [selectedSubscriptionUserId, setSelectedSubscriptionUserId] = useState<string | null>(null);
  const subscriptionHistoryRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selectedSubscriptionUserId) subscriptionHistoryRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [selectedSubscriptionUserId]);
  const [adjustmentTarget, setAdjustmentTarget] = useState<User | null>(null);
  const [adjustmentLessons, setAdjustmentLessons] = useState('');
  const [adjustmentReason, setAdjustmentReason] = useState('');
  const [adjustmentSaving, setAdjustmentSaving] = useState(false);
  const [refundTarget, setRefundTarget] = useState<{ payment: StripePaymentRow; student: User } | null>(null);
  const [refundType, setRefundType] = useState<'full' | 'partial'>('full');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [refundSaving, setRefundSaving] = useState(false);

  const [scheduleRevision, setScheduleRevision] = useState(0);
  const markScheduleChanged = useCallback(() => setScheduleRevision(value => value + 1), []);

  // Content
  const contentCopy = adminContentCopy[lang];
  const [contentUserId, setContentUserId] = useState('');
  const contentUserRef = useRef('');
  const studentContentRef = useRef<HTMLDivElement>(null);
  const contentSelectRef = useRef<HTMLButtonElement>(null);
  const [contentLoading, setContentLoading] = useState(false);
  const [contentLoadFailed, setContentLoadFailed] = useState(false);
  const [contentReload, setContentReload] = useState(0);
  const [accessSavingId, setAccessSavingId] = useState<string | null>(null);
  const [contentItems, setContentItems] = useState<ContentItem[]>([]);
  const [listeningAudioBusyId, setListeningAudioBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editEmoji, setEditEmoji] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editSchedDate, setEditSchedDate] = useState('');
  const [editSchedTime, setEditSchedTime] = useState('');
  const [editStars, setEditStars] = useState(0);
  const [editFileDataUrl, setEditFileDataUrl] = useState('');
  const [editFileName, setEditFileName] = useState('');
  const [editExternalLink, setEditExternalLink] = useState('');
  const [editTargetMode, setEditTargetMode] = useState<ContentTargetMode>('current');
  const [editSelectedIds, setEditSelectedIds] = useState<string[]>([]);
  const [contentTargetMode, setContentTargetMode] = useState<ContentTargetMode>('current');
  const [contentSelectedIds, setContentSelectedIds] = useState<string[]>([]);
  const [contentSaving, setContentSaving] = useState(false);
  const [contentDelete, setContentDelete] = useState<{ type: 'item' | 'module'; id: string; title: string } | null>(null);
  const contentBusy = contentSaving || accessSavingId !== null || listeningAudioBusyId !== null;
  const showToast = useCallback((msg: ReactNode, type: 'success'|'error' = 'success') => {
    const content = typeof msg === 'string' && msg.startsWith('✅') ? (
      <span className="flex items-center gap-1.5 leading-5">
        <Check className="h-5 w-5 shrink-0 translate-y-px text-white" strokeWidth={3} aria-hidden="true" />
        <span className="block">{msg.replace(/^✅\s*/, '')}</span>
      </span>
    ) : msg;
    setToast({ msg: content, type });
    setTimeout(() => setToast(null), type === 'error' ? 5200 : 3000);
  }, []);

  const handleDeleteContent = async () => {
    if (!contentDelete || contentBusy) return;
    setContentSaving(true);
    try {
      if (contentDelete.type === 'item') await deleteContentItem(contentUserId, contentDelete.id);
      else await deleteModule(contentUserId, contentDelete.id);
      await refreshCurrentContent();
      setContentDelete(null);
      showToast(`✅ ${contentCopy.deleted}`);
    } catch (error) {
      showToast(friendlyActionError(error), 'error');
    } finally {
      setContentSaving(false);
    }
  };

  // New module
  const [showNewModule, setShowNewModule] = useState(false);
  const [newModTitle, setNewModTitle] = useState({ lesson:'', homework:'', practice:'' });
  const [newModEmoji, setNewModEmoji] = useState({ lesson:'📚', homework:'✏️', practice:'🎮' });
  const [newModFile, setNewModFile] = useState({ lesson:'', homework:'', practice:'' });
  const [newModFileName, setNewModFileName] = useState({ lesson:'', homework:'', practice:'' });
  const [newModLink, setNewModLink] = useState({ lesson:'', homework:'', practice:'' });
  const [newModDue, setNewModDue] = useState('');
  const [newModSchedLesson, setNewModSchedLesson] = useState({ date:'', time:'' });
  const [newModSchedPractice, setNewModSchedPractice] = useState({ date:'', time:'' });
  const [newModSchedHW, setNewModSchedHW] = useState({ date:'', time:'' });

  // New grammar/listening
  const [showNewExtra, setShowNewExtra] = useState(false);
  const [newExtraType, setNewExtraType] = useState<'grammar'|'listening'|'checkpoint'>('grammar');
  const [newExtraTitle, setNewExtraTitle] = useState('');
  const [newExtraEmoji, setNewExtraEmoji] = useState('📝');
  const [newExtraFile, setNewExtraFile] = useState('');
  const [newExtraFileName, setNewExtraFileName] = useState('');
  const [newExtraLink, setNewExtraLink] = useState('');
  const [newExtraDueDate, setNewExtraDueDate] = useState('');
  const [newExtraSchedDate, setNewExtraSchedDate] = useState('');
  const [newExtraSchedTime, setNewExtraSchedTime] = useState('');

  const selectContentStudent = (id: string) => {
    if (id === contentUserRef.current) return;
    contentUserRef.current = id;
    setContentUserId(id);
    setContentItems([]);
    setContentLoading(!!id);
    setContentLoadFailed(false);
    setEditingId(null);
    setShowNewModule(false);
    setShowNewExtra(false);
    setContentTargetMode('current');
    setContentSelectedIds([]);
    setContentDelete(null);
  };

  const openStudentContent = (id: string) => {
    selectContentStudent(id);
    contentSelectRef.current?.focus({ preventScroll: true });
    studentContentRef.current?.scrollIntoView({ block: 'start' });
  };

  const refreshSubscriptionHistory = useCallback(async () => {
    const [paymentsResult, failuresResult, refundsResult] = await Promise.all([
      supabase
        .from('stripe_payments')
        .select('id,user_id,amount_total,currency,event_type,plan_id,lesson_format,lessons_total,paid_at,created_at,stripe_invoice_id,stripe_payment_intent_id,stripe_charge_id,stripe_subscription_id')
        .order('created_at', { ascending: false })
        .limit(QUERY_LIMITS.adminList),
      supabase
        .from('stripe_payment_failures')
        .select('id,user_id,amount_due,currency,status,failure_reason,created_at,stripe_invoice_id,stripe_subscription_id')
        .order('created_at', { ascending: false })
        .limit(QUERY_LIMITS.adminList),
      supabase
        .from('stripe_refunds')
        .select('id,user_id,stripe_payment_id,stripe_refund_id,amount,currency,refund_type,reason,status,created_by_admin_id,created_at,updated_at')
        .order('created_at', { ascending: false })
        .limit(QUERY_LIMITS.adminList),
    ]);

    if (paymentsResult.error) throw paymentsResult.error;
    if (failuresResult.error) throw failuresResult.error;
    if (refundsResult.error) throw refundsResult.error;

    setSubscriptionPayments((paymentsResult.data || []) as StripePaymentRow[]);
    setSubscriptionFailures((failuresResult.data || []) as StripePaymentFailureRow[]);
    setSubscriptionRefunds((refundsResult.data || []) as StripeRefundRow[]);
  }, []);

  
  useEffect(() => {
    if (!canAccessSubscriptionAdmin(currentUser)) { navigate('/login'); return; }
    const applyCachedUsers = () => {
      const people = getUsers();
      setUsers(people.filter(user => user.role === 'student'));
    };
    if (getUsers().length) applyCachedUsers();
    else void loadAllUsers().then(applyCachedUsers);
    const unsub = subscribe(applyCachedUsers);
    return () => { unsub(); };
  }, [currentUser, navigate]);
  useEffect(() => {
    if (activeSection !== 'subscriptions') return;
    void refreshSubscriptionHistory().catch(error => {
      console.error(error);
      showToast(friendlyActionError(error), 'error');
    });
  }, [activeSection, refreshSubscriptionHistory, showToast]);
  useEffect(() => {
    if (!contentUserId) return;
    let active = true;
    setContentLoading(true);
    setContentLoadFailed(false);
    loadStudentContent(contentUserId)
      .then(items => {
        if (active && contentUserRef.current === contentUserId) setContentItems(items);
      })
      .catch(() => {
        if (active && contentUserRef.current === contentUserId) setContentLoadFailed(true);
      })
      .finally(() => {
        if (active && contentUserRef.current === contentUserId) setContentLoading(false);
      });
    return () => { active = false; };
  }, [contentUserId, contentReload]);

  const refreshUsersFromServer = async () => {
    const fresh = await loadAllUsers();
    setUsers(fresh.filter(u => u.role === 'student'));
  };

  const runStudentAction = async (uid: string, action: () => Promise<void>, success: ReactNode, type: 'success'|'error' = 'success') => {
    setSavingUserId(uid);
    try {
      await action();
      await refreshUsersFromServer();
      showToast(success, type);
    } catch (error) {
      console.error(error);
      showToast(friendlyActionError(error), 'error');
    } finally {
      setSavingUserId(null);
    }
  };

  const handleGrant = (uid: string, name: string) => runStudentAction(uid, () => grantAccess(uid), <span className="flex items-center gap-2"><Check aria-hidden="true" className="h-5 w-5 shrink-0 text-white" strokeWidth={2.5} />{name}</span>);
  const handleRevoke = (uid: string, name: string) => runStudentAction(uid, () => revokeAccess(uid), <span className="flex items-center gap-2"><Lock aria-hidden="true" className="h-5 w-5 shrink-0 text-white" strokeWidth={2} />{name}</span>, 'error');
  const doDelete = async () => {
    if (!deleteTarget) return;
    setDeleteSaving(true);
    try {
      await deleteUser(deleteTarget.id);
      await refreshUsersFromServer();
      if (contentUserRef.current === deleteTarget.id) selectContentStudent('');
      showToast(`🗑️ ${deleteTarget.name}`);
      setDeleteTarget(null);
    } catch (error) {
      console.error(error);
      showToast(`${deleteFailedText}: ${friendlyActionError(error)}`, 'error');
    } finally {
      setDeleteSaving(false);
    }
  };
  const handleLogout = async () => { await logout(); navigate('/'); };

  // Content
  const toggleUnlock = async (item: ContentItem) => {
    if (contentBusy) return;
    const userId = contentUserId;
    setAccessSavingId(item.id);
    try {
      const access = await setStudentContentAccess(userId, item, !item.unlocked);
      if (contentUserRef.current === userId) {
        setContentItems(items => items.map(row => row.id === item.id ? { ...row, ...access } : row));
      }
      showToast(`✅ ${access.unlocked ? contentCopy.openSaved : contentCopy.closeSaved}`);
    } catch (error) {
      showToast(friendlyActionError(error), 'error');
    } finally {
      setAccessSavingId(null);
    }
  };
  const generateListeningAudio = async (item: ContentItem) => {
    setListeningAudioBusyId(item.id);
    try {
      await generateListeningTaskAudio({
        content_item_id: item.id,
        text: item.title,
        voice_id: DEFAULT_ELEVENLABS_VOICE_ID,
        model_id: DEFAULT_ELEVENLABS_MODEL_ID,
      });
      await refreshCurrentContent(true);
      showToast(lang === 'en' ? 'Listening audio generated' : lang === 'ua' ? 'Аудіо аудіювання згенеровано' : 'Аудио аудирования сгенерировано');
    } catch (error) {
      showToast(friendlyActionError(error), 'error');
    } finally {
      setListeningAudioBusyId(null);
    }
  };
  const deleteListeningAudio = async (item: ContentItem) => {
    setListeningAudioBusyId(item.id);
    try {
      await deleteListeningTaskAudio(item.id);
      await refreshCurrentContent(true);
      showToast(lang === 'en' ? 'Listening audio deleted' : lang === 'ua' ? 'Аудіо аудіювання видалено' : 'Аудио аудирования удалено');
    } catch (error) {
      showToast(friendlyActionError(error), 'error');
    } finally {
      setListeningAudioBusyId(null);
    }
  };
  const startEdit = (item: ContentItem) => {
    setEditingId(item.id); setEditTitle(item.title); setEditEmoji(item.emoji);
    setEditDueDate(item.dueDate||''); setEditSchedDate(item.scheduledDate||''); setEditSchedTime(item.scheduledTime||'');
    setEditStars(item.starRating||0); setEditFileDataUrl(item.fileDataUrl||''); setEditFileName(item.fileName||'');
    setEditExternalLink(item.externalLink||'');
    setEditTargetMode('current'); setEditSelectedIds([]);
  };

  const contentTargetText = {
    ru: {
      title: 'Кому выставить',
      editTitle: 'Применить изменения',
      current: 'Текущему ученику',
      all: 'Всем ученикам',
      selected: 'Выбранным',
      selectedHint: 'Выберите учеников',
      empty: 'Выберите хотя бы одного ученика',
      savedFor: 'Сохранено для учеников',
    },
    en: {
      title: 'Assign to',
      editTitle: 'Apply changes',
      current: 'Current student',
      all: 'All students',
      selected: 'Selected',
      selectedHint: 'Choose students',
      empty: 'Choose at least one student',
      savedFor: 'Saved for students',
    },
    ua: {
      title: 'Кому виставити',
      editTitle: 'Застосувати зміни',
      current: 'Поточному учню',
      all: 'Усім учням',
      selected: 'Обраним',
      selectedHint: 'Оберіть учнів',
      empty: 'Оберіть хоча б одного учня',
      savedFor: 'Збережено для учнів',
    },
  }[lang];

  const targetIdsFor = (mode: ContentTargetMode, selectedIds: string[]) => {
    const allowed = new Set(users.map(u => u.id));
    if (mode === 'all') return users.map(u => u.id);
    if (mode === 'selected') return Array.from(new Set(selectedIds.filter(id => allowed.has(id))));
    return contentUserId ? [contentUserId] : [];
  };

  const refreshCurrentContent = async (force = false) => {
    if (!contentUserId) return;
    const fresh = await loadStudentContent(contentUserId, { force });
    if (contentUserRef.current === contentUserId) setContentItems(fresh);
  };

  const renderContentTargetPicker = (
    title: string,
    mode: ContentTargetMode,
    setMode: (mode: ContentTargetMode) => void,
    selectedIds: string[],
    setSelectedIds: (ids: string[]) => void,
  ) => {
    const toggle = (id: string) => {
      setSelectedIds(selectedIds.includes(id)
        ? selectedIds.filter(selectedId => selectedId !== id)
        : [...selectedIds, id]);
    };

    return (
      <div className="admin-content__targets">
        <div className="admin-content__field">
          <div className="admin-content__field-label">{title}</div>
          <div className="admin-content__segments" role="group" aria-label={title}>
            {(['current', 'all', 'selected'] as ContentTargetMode[]).map(targetMode => (
              <button
                key={targetMode}
                type="button"
                onClick={() => setMode(targetMode)}
                aria-pressed={mode === targetMode}
              >
                {contentTargetText[targetMode]}
              </button>
            ))}
          </div>
        </div>
        {mode === 'selected' && (
          <div className="space-y-2">
            <div className="admin-content__quiet">{contentTargetText.selectedHint}</div>
            <div className="admin-content__target-grid">
              {users.map(user => {
                const checked = selectedIds.includes(user.id);
                return (
                  <label
                    key={user.id}
                    className="admin-content__target-option"
                  >
                    <input type="checkbox" checked={checked} onChange={() => toggle(user.id)} className="h-4 w-4 shrink-0" />
                    <span className="admin-content__directory-person">
                      <strong>{user.name}</strong>
                      <small>{user.email}</small>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  const saveEdit = async (itemId: string, type: ContentType) => {
    const prev = contentItems.find(i => i.id === itemId);
    if (!prev) return;
    const targetIds = targetIdsFor(editTargetMode, editSelectedIds);
    if (targetIds.length === 0) {
      showToast(contentTargetText.empty, 'error');
      return;
    }

    const isGradedType = isGradedContentType(type);
    const willBeGraded = isGradedType && editStars > 0;

    setContentSaving(true);
    try {
      for (const targetId of targetIds) {
        const targetContent = targetId === contentUserId ? contentItems : await loadStudentContent(targetId);
        const targetPrev = targetId === contentUserId
          ? targetContent.find(i => i.id === itemId)
          : targetContent.find(i => i.moduleId === prev.moduleId && i.type === prev.type)
            || targetContent.find(i => i.type === prev.type && i.title === prev.title);
        const wasGraded = !!(targetPrev?.starRating && targetPrev.starRating > 0);
        const nextItem: ContentItem = {
          ...(targetPrev || prev),
          id: targetPrev?.id || crypto.randomUUID(),
          userId: targetId,
          moduleId: targetPrev?.moduleId || prev.moduleId,
          title: editTitle,
          emoji: editEmoji,
          dueDate: editDueDate || null,
          scheduledDate: editSchedDate || null,
          scheduledTime: editSchedTime || null,
          fileDataUrl: editFileDataUrl || null,
          fileName: editFileName || null,
          fileUrl: editFileDataUrl || null,
          externalLink: editExternalLink || null,
          starRating: isGradedType ? editStars : targetPrev?.starRating,
        };
        await saveStudentContent(targetId, [nextItem]);
        if (isGradedType && willBeGraded && !wasGraded) {
          const awardedStars = Math.max(1, Math.min(5, editStars));
          try { await awardStars(targetId, awardedStars); }
          catch (e) { console.error('awardStars failed', e); }
        }
      }

      await refreshCurrentContent();
      setEditingId(null);
      showToast(`${t(lang,'admin_content_saved')} · ${contentTargetText.savedFor}: ${targetIds.length}`);
    } catch (error) {
      console.error(error);
      showToast(friendlyActionError(error), 'error');
    } finally {
      setContentSaving(false);
    }
  };

  const getNextModuleIdFor = (items: ContentItem[]) => {
    const nums = items.map(i => parseInt(i.moduleId.replace('module-',''))||0);
    return `module-${(nums.length ? Math.max(...nums) : 0) + 1}`;
  };
  const addModule = async () => {
    const targetIds = targetIdsFor(contentTargetMode, contentSelectedIds);
    if (targetIds.length === 0) {
      showToast(contentTargetText.empty, 'error');
      return;
    }

    setContentSaving(true);
    try {
      for (const targetId of targetIds) {
        const baseItems = targetId === contentUserId ? contentItems : await loadStudentContent(targetId);
        const moduleId = getNextModuleIdFor(baseItems);
        const num = moduleId.replace('module-','');
        const newItems: ContentItem[] = [
          { id: crypto.randomUUID(), userId: targetId, moduleId, type:'lesson',   title:newModTitle.lesson   ||`Lesson ${num}`,    emoji:newModEmoji.lesson,   fileUrl:newModFile.lesson   || null, fileDataUrl:newModFile.lesson   || null, fileName:newModFileName.lesson   || null, externalLink:newModLink.lesson   ||null, scheduledDate:newModSchedLesson.date   || null, scheduledTime:newModSchedLesson.time   || null, unlocked:false },
          { id: crypto.randomUUID(), userId: targetId, moduleId, type:'homework', title:newModTitle.homework ||`Home Task ${num}`, emoji:newModEmoji.homework, fileUrl:newModFile.homework || null, fileDataUrl:newModFile.homework || null, fileName:newModFileName.homework || null, externalLink:newModLink.homework ||null, dueDate:newModDue || null, scheduledDate:newModSchedHW.date || null, scheduledTime:newModSchedHW.time || null, unlocked:false },
          { id: crypto.randomUUID(), userId: targetId, moduleId, type:'practice', title:newModTitle.practice ||`Practice ${num}`,  emoji:newModEmoji.practice, fileUrl:newModFile.practice || null, fileDataUrl:newModFile.practice || null, fileName:newModFileName.practice || null, externalLink:newModLink.practice ||null, scheduledDate:newModSchedPractice.date || null, scheduledTime:newModSchedPractice.time || null, unlocked:false },
        ];
        await saveStudentContent(targetId, newItems);
      }

      await refreshCurrentContent();
      setShowNewModule(false); setNewModTitle({lesson:'',homework:'',practice:''}); setNewModEmoji({lesson:'📚',homework:'✏️',practice:'🎮'});
      setNewModFile({lesson:'',homework:'',practice:''}); setNewModFileName({lesson:'',homework:'',practice:''}); setNewModLink({lesson:'',homework:'',practice:''}); setNewModDue('');
      setNewModSchedLesson({date:'',time:''}); setNewModSchedPractice({date:'',time:''}); setNewModSchedHW({date:'',time:''});
      showToast(`✅ ${t(lang,'admin_module')} · ${contentTargetText.savedFor}: ${targetIds.length}`);
    } catch (error) {
      console.error(error);
      showToast(friendlyActionError(error), 'error');
    } finally {
      setContentSaving(false);
    }
  };
  const addExtra = async () => {
    const targetIds = targetIdsFor(contentTargetMode, contentSelectedIds);
    if (targetIds.length === 0) {
      showToast(contentTargetText.empty, 'error');
      return;
    }

    setContentSaving(true);
    try {
      for (const targetId of targetIds) {
        const baseItems = targetId === contentUserId ? contentItems : await loadStudentContent(targetId);
        const existingCount = baseItems.filter(i => i.type === newExtraType).length + 1;
        const extraModuleId = `${newExtraType}-${Date.now()}-${targetId.slice(0, 8)}`;
        const defaultTitle = newExtraType === 'grammar' ? `Grammar ${existingCount}`
          : newExtraType === 'listening' ? `Listening ${existingCount}`
          : `Unit Checkpoint ${existingCount}`;
        const newItem: ContentItem = { id: crypto.randomUUID(), userId: targetId, moduleId:extraModuleId, type:newExtraType, title:newExtraTitle||defaultTitle, emoji:newExtraEmoji, fileUrl:newExtraFile || null, fileDataUrl:newExtraFile || null, fileName:newExtraFileName || null, externalLink:newExtraLink||null, dueDate:newExtraType === 'checkpoint' ? newExtraDueDate || null : null, scheduledDate:newExtraSchedDate || null, scheduledTime:newExtraSchedTime || null, unlocked:false };
        await saveStudentContent(targetId, [newItem]);
      }

      await refreshCurrentContent();
      setShowNewExtra(false); setNewExtraTitle(''); setNewExtraFile(''); setNewExtraFileName(''); setNewExtraLink(''); setNewExtraDueDate(''); setNewExtraSchedDate(''); setNewExtraSchedTime('');
      const toastKey = newExtraType === 'grammar' ? 'dash_grammar' : newExtraType === 'listening' ? 'dash_listening' : 'dash_checkpoint';
      showToast(`✅ ${t(lang, toastKey)} · ${contentTargetText.savedFor}: ${targetIds.length}`);
    } catch (error) {
      console.error(error);
      showToast(friendlyActionError(error), 'error');
    } finally {
      setContentSaving(false);
    }
  };

  const filtered = users.filter(u => {
    const ms = u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase());
    const mf = filter==='all' ? true : filter==='active' ? u.hasAccess : !u.hasAccess;
    return ms && mf;
  });
  const totalStudents = users.length;
  const activeStudents = users.filter(u => u.hasAccess).length;
  const pendingStudents = users.filter(u => !u.hasAccess).length;

  if (!canAccessSubscriptionAdmin(currentUser)) return null;

  // Sort modules: regular modules first (by number), then grammar/listening by type+count
  const moduleIds = [...new Set(contentItems.map(i => i.moduleId))].sort((a, b) => {
    const isRegA = a.startsWith('module-');
    const isRegB = b.startsWith('module-');
    if (isRegA && isRegB) return (parseInt(a.replace('module-',''))||0) - (parseInt(b.replace('module-',''))||0);
    if (isRegA) return -1;
    if (isRegB) return 1;
    return a.localeCompare(b);
  });

  // Build sequential index per type-prefix so "grammar-1777..." shows as "Грамматика 1"
  const moduleSeqMap = (() => {
    const counters: Record<string, number> = {};
    const map: Record<string, number> = {};
    for (const mid of moduleIds) {
      const prefix = mid.startsWith('grammar-') ? 'grammar'
        : mid.startsWith('listening-') ? 'listening'
        : mid.startsWith('checkpoint-') ? 'checkpoint'
        : null;
      if (prefix) {
        counters[prefix] = (counters[prefix] || 0) + 1;
        map[mid] = counters[prefix];
      }
    }
    return map;
  })();

  const getModuleLabel = (moduleId: string, items: ContentItem[]) => {
    if (moduleId.startsWith('module-')) return `${t(lang, 'admin_module')} ${moduleId.slice('module-'.length)}`;
    for (const type of ['grammar', 'listening', 'checkpoint'] as const) {
      if (moduleId.startsWith(`${type}-`)) return `${contentCopy[type]} ${moduleSeqMap[moduleId]}`;
    }
    return items.length === 1 ? contentCopy[items[0].type] : t(lang, 'admin_module');
  };

  const linkPlaceholder = lang === 'en' ? 'https://example.com' : 'https://...';
  const paymentHeader = lang === 'en' ? 'Payment' : lang === 'ua' ? 'Оплата' : 'Оплата';
  const accessHeader = lang === 'en' ? 'Access' : lang === 'ua' ? 'Доступ' : 'Доступ';
  const deleteFailedText = lang === 'en' ? 'Could not delete student' : lang === 'ua' ? 'Не вдалося видалити учня' : 'Не удалось удалить ученика';
  const paymentLabels: Record<PaymentStatus, string> = {
    unpaid: lang === 'en' ? '🔴 Unpaid' : lang === 'ua' ? '🔴 Не оплачено' : '🔴 Не оплачено',
    pending_review: lang === 'en' ? '🔵 Review' : lang === 'ua' ? '🔵 Перевірка' : '🔵 Проверка',
    paid: lang === 'en' ? '💚 Paid' : lang === 'ua' ? '💚 Оплачено' : '💚 Оплачено',
    refunded: lang === 'en' ? '↩️ Refunded' : lang === 'ua' ? '↩️ Повернено' : '↩️ Возврат',
    failed: lang === 'en' ? '⚠️ Payment problem' : lang === 'ua' ? '⚠️ Проблема з оплатою' : '⚠️ Проблема с оплатой',
  };
  const subscriptionStatusLabel = (student: User) => {
    return billingStatusLabel(activeSubscriptionStatus({
      paymentStatus: student.paymentStatus,
      subscriptionStatus: student.subscriptionStatus,
      stripeCustomerId: student.stripeCustomerId,
      stripeSubscriptionId: student.stripeSubscriptionId,
      cancelAtPeriodEnd: student.cancelAtPeriodEnd,
      manualAccessOverride: student.manualAccessOverride,
      accessStatus: student.accessStatus,
    }), lang);
  };
  const formatDate = (value?: string | null) => value
    ? new Date(value).toLocaleDateString(lang === 'en' ? 'en-GB' : lang === 'ua' ? 'uk-UA' : 'ru-RU')
    : '—';
  const formatPeriod = (start?: string | null, end?: string | null) => (
    start || end ? `${formatDate(start)} - ${formatDate(end)}` : '—'
  );
  const formatPlanLabel = (planId?: string | null) => {
    const knownPlanId = planId && planId in pricingPlanNameKeys ? planId as PricingPlanId : null;
    return knownPlanId ? t(lang, pricingPlanNameKeys[knownPlanId]) : planId || '—';
  };
  const formatLessonFormatLabel = (format?: string | null) => (
    format === 'individual'
      ? (lang === 'en' ? 'Individual' : lang === 'ua' ? 'Individual' : 'Individual')
      : format === 'group'
        ? (lang === 'en' ? 'Group' : lang === 'ua' ? 'Group' : 'Group')
        : '—'
  );
  const formatMoney = (amount?: number | null, currency?: string | null) => {
    if (amount == null) return '—';
    const units = amount / 100;
    return `${units.toLocaleString(lang === 'en' ? 'en-GB' : lang === 'ua' ? 'uk-UA' : 'ru-RU')} ${(currency || '').toUpperCase()}`;
  };
  const moneyToMinorUnits = (value: string) => {
    const normalized = value.replace(',', '.').trim();
    if (!normalized) return null;
    const numeric = Number(normalized);
    if (!Number.isFinite(numeric)) return null;
    return Math.round((numeric + Number.EPSILON) * 100);
  };
  const refundSummaryForPayment = (payment: StripePaymentRow) => {
    const refunds = subscriptionRefunds.filter(refund => refund.stripe_payment_id === payment.id);
    const refundedAmount = refunds.reduce((sum, refund) => sum + refund.amount, 0);
    const paymentAmount = payment.amount_total ?? 0;
    const lastRefund = refunds[0] || null;
    const availableAmount = Math.max(0, paymentAmount - refundedAmount);
    const state = refundedAmount <= 0
      ? 'none'
      : paymentAmount > 0 && refundedAmount >= paymentAmount
        ? 'full'
        : 'partial';

    return {
      refunds,
      refundedAmount,
      availableAmount,
      lastRefund,
      state,
    };
  };
  const refundStatusLabel = (summary: ReturnType<typeof refundSummaryForPayment>) => {
    if (summary.state === 'full') return lang === 'en' ? 'Fully refunded' : lang === 'ua' ? 'Повністю повернено' : 'Полностью возвращён';
    if (summary.state === 'partial') return lang === 'en' ? 'Partially refunded' : lang === 'ua' ? 'Частково повернено' : 'Частично возвращён';
    return lang === 'en' ? 'No refund issued' : lang === 'ua' ? 'Повернення не оформлялось' : 'Возврат не оформлялся';
  };
  const openRefundModal = (payment: StripePaymentRow, student: User) => {
    const summary = refundSummaryForPayment(payment);
    setRefundTarget({ payment, student });
    setRefundType('full');
    setRefundAmount((summary.availableAmount / 100).toFixed(2));
    setRefundReason('');
  };
  const submitRefund = async () => {
    if (!refundTarget) return;

    const summary = refundSummaryForPayment(refundTarget.payment);
    const amount = refundType === 'full' ? summary.availableAmount : moneyToMinorUnits(refundAmount);
    if (!amount || amount <= 0) {
      showToast(lang === 'en' ? 'Enter a valid refund amount' : lang === 'ua' ? 'Введіть коректну суму повернення' : 'Введите корректную сумму возврата', 'error');
      return;
    }
    if (amount > summary.availableAmount) {
      showToast(lang === 'en' ? 'Refund amount exceeds available amount' : lang === 'ua' ? 'Сума повернення більша за доступну' : 'Сумма возврата больше доступной', 'error');
      return;
    }
    if (refundReason.trim().length < 6) {
      showToast(lang === 'en' ? 'Refund reason is required' : lang === 'ua' ? 'Потрібно вказати причину повернення' : 'Нужно указать причину возврата', 'error');
      return;
    }

    setRefundSaving(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error('admin_auth_required');

      const { data: payload, error } = await supabase.functions.invoke<{ error?: string }>('create-refund', {
        body: {
          stripePaymentId: refundTarget.payment.id,
          refundType,
          amount,
          reason: refundReason.trim(),
          idempotencyKey: crypto.randomUUID(),
        },
      });

      if (error) {
        let functionError = payload?.error || '';
        const context = (error as { context?: Response }).context;
        if (!functionError && context?.json) {
          const body = await context.clone().json().catch(() => null) as { error?: string } | null;
          functionError = body?.error || '';
        }
        throw new Error(functionError || error.message || 'refund_failed');
      }

      await refreshSubscriptionHistory();
      setRefundTarget(null);
      showToast(lang === 'en' ? 'Refund created. Adjust lessons manually if needed.' : lang === 'ua' ? 'Повернення створено. За потреби скоригуйте уроки вручну.' : 'Возврат создан. При необходимости скорректируйте уроки вручную.');
    } catch (error) {
      console.error(error);
      showToast(friendlyActionError(error), 'error');
    } finally {
      setRefundSaving(false);
    }
  };
  const lastSuccessfulPaymentByUser = subscriptionPayments.reduce((map, payment) => {
    if (!map.has(payment.user_id)) map.set(payment.user_id, payment.paid_at || payment.created_at);
    return map;
  }, new Map<string, string | null>());
  const lastFailedPaymentByUser = subscriptionFailures.reduce((map, failure) => {
    if (!map.has(failure.user_id)) map.set(failure.user_id, failure.created_at);
    return map;
  }, new Map<string, string | null>());
  const subscriptionRows = buildSubscriptionRows(users, lastSuccessfulPaymentByUser, lastFailedPaymentByUser);
  const filteredSubscriptions = filterSubscriptionRows(subscriptionRows, subscriptionFilters);
  const selectedSubscriptionRow = selectedSubscriptionUserId
    ? subscriptionRows.find(row => row.user.id === selectedSubscriptionUserId) || null
    : null;
  const selectedSubscriptionPayments = selectedSubscriptionRow
    ? subscriptionPayments.filter(payment => payment.user_id === selectedSubscriptionRow.user.id)
    : [];
  const selectedSubscriptionFailures = selectedSubscriptionRow
    ? subscriptionFailures.filter(failure => failure.user_id === selectedSubscriptionRow.user.id)
    : [];
  const setSubscriptionFilter = (key: keyof SubscriptionFilters, value: string) => {
    setSubscriptionFilters(prev => ({ ...prev, [key]: value }));
  };
  const copyStripeId = async (value?: string | null) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      showToast(lang === 'en' ? 'Stripe ID copied' : lang === 'ua' ? 'Stripe ID скопійовано' : 'Stripe ID скопирован');
    } catch (error) {
      console.error(error);
      showToast(lang === 'en' ? 'Could not copy Stripe ID' : lang === 'ua' ? 'Не вдалося скопіювати Stripe ID' : 'Не удалось скопировать Stripe ID', 'error');
    }
  };
  const openStripeSubscription = (subscriptionId?: string | null) => {
    if (!subscriptionId) return;
    window.open(`https://dashboard.stripe.com/test/subscriptions/${encodeURIComponent(subscriptionId)}`, '_blank', 'noopener,noreferrer');
  };
  const openStripeCustomer = (customerId?: string | null) => {
    if (!customerId) return;
    window.open(`https://dashboard.stripe.com/test/customers/${encodeURIComponent(customerId)}`, '_blank', 'noopener,noreferrer');
  };
  const openLessonAdjustment = (student: User) => {
    setAdjustmentTarget(student);
    setAdjustmentLessons(String(student.lessonsRemaining ?? 0));
    setAdjustmentReason('');
  };
  const saveLessonAdjustment = async () => {
    if (!adjustmentTarget) return;
    const nextLessons = Number(adjustmentLessons);
    const validationError = validateLessonAdjustmentInput(nextLessons, adjustmentReason);
    if (validationError) {
      showToast(validationError, 'error');
      return;
    }

    setAdjustmentSaving(true);
    try {
      const { error } = await supabase.rpc('adjust_subscription_lessons_remaining', {
        p_user_id: adjustmentTarget.id,
        p_new_lessons_remaining: nextLessons,
        p_reason: adjustmentReason.trim(),
        p_idempotency_key: crypto.randomUUID(),
      });
      if (error) throw error;

      await refreshUsersFromServer();
      setAdjustmentTarget(null);
      showToast(lang === 'en' ? 'Lesson balance updated' : lang === 'ua' ? 'Залишок уроків оновлено' : 'Остаток уроков обновлён');
    } catch (error) {
      console.error(error);
      showToast(friendlyActionError(error), 'error');
    } finally {
      setAdjustmentSaving(false);
    }
  };

  return (
    <div className="min-h-screen page-bg-admin">

      <AnimatePresence>
        {deleteTarget && <DeleteModal name={deleteTarget.name} onConfirm={doDelete} onCancel={() => setDeleteTarget(null)} lang={lang} busy={deleteSaving} />}
      </AnimatePresence>

      <AnimatePresence>
        {contentDelete && (
          <ConfirmActionModal
            title={contentDelete.type === 'module' ? contentCopy.deleteBlockTitle : contentCopy.deleteMaterialTitle}
            message={<><strong>{contentDelete.title}</strong><br />{contentDelete.type === 'module' ? contentCopy.deleteBlockWarning : contentCopy.deleteMaterialWarning}</>}
            confirmLabel={t(lang, 'admin_do_delete')}
            cancelLabel={t(lang, 'admin_cancel')}
            busy={contentSaving}
            onConfirm={handleDeleteContent}
            onCancel={() => setContentDelete(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {profileTarget && (
          <StudentProfileModal
            user={profileTarget}
            users={users}
            lang={lang}
            onClose={() => setProfileTarget(null)}
            avatar={<UserPortrait name={profileTarget.name} avatarId={profileTarget.avatarId} size="inherit" />}
            onOpenAnalytics={() => { const id = profileTarget.id; setProfileTarget(null); navigate(`/analytics/${id}`); }}
          />
        )}
      </AnimatePresence>

      {adjustmentTarget && (
        <LessonAdjustmentModal
          lang={lang}
          student={adjustmentTarget}
          lessons={adjustmentLessons}
          reason={adjustmentReason}
          busy={adjustmentSaving}
          onLessonsChange={setAdjustmentLessons}
          onReasonChange={setAdjustmentReason}
          onCancel={() => setAdjustmentTarget(null)}
          onConfirm={saveLessonAdjustment}
        />
      )}

      {refundTarget && (
        <RefundModal
          lang={lang}
          studentName={refundTarget.student.name}
          plan={formatPlanLabel(refundTarget.payment.plan_id)}
          paymentAmount={formatMoney(refundTarget.payment.amount_total, refundTarget.payment.currency)}
          paymentDate={formatDate(refundTarget.payment.paid_at)}
          paymentId={refundTarget.payment.stripe_payment_intent_id || refundTarget.payment.stripe_invoice_id || '—'}
          availableAmount={refundSummaryForPayment(refundTarget.payment).availableAmount}
          availableLabel={formatMoney(refundSummaryForPayment(refundTarget.payment).availableAmount, refundTarget.payment.currency)}
          currency={refundTarget.payment.currency || 'CZK'}
          refundType={refundType}
          amount={refundAmount}
          reason={refundReason}
          busy={refundSaving}
          onTypeChange={setRefundType}
          onAmountChange={setRefundAmount}
          onReasonChange={setRefundReason}
          onCancel={() => setRefundTarget(null)}
          onConfirm={submitRefund}
        />
      )}

      <AnimatePresence>
        {toast && (
          <motion.div initial={{ opacity:0, y:-50, x:'-50%' }} animate={{ opacity:1, y:0, x:'-50%' }} exit={{ opacity:0, y:-50, x:'-50%' }}
            className={`fixed top-6 left-1/2 z-50 px-6 py-3 rounded-2xl font-body font-600 text-white shadow-2xl ${toast.type==='success'?'bg-gradient-to-r from-green-400 to-teal-400':'bg-gradient-to-r from-red-400 to-pink-400'}`}>
            {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>

      <DashboardHeader
        lang={lang}
        name={currentUser.name || 'Admin'}
        avatar={<UserPortrait name={currentUser.name || 'Admin'} avatarId={currentUser.avatarId} size={36} />}
        notifications={<AdminNotifications key={currentUser.id} adminId={currentUser.id} users={users} lang={lang} onOpen={notification => {
          setActiveSection(notification.target);
          if (notification.target === 'subscriptions') {
            setSelectedSubscriptionUserId(notification.studentId || null);
            setSubscriptionFilters(previous => ({ ...previous, query: '', planId: 'all', lessonFormat: 'all', subscriptionStatus: 'all', paymentStatus: 'all' }));
          } else {
            setFilter('pending');
            setSearch(users.find(user => user.id === notification.studentId)?.email || '');
          }
        }} />}
        onLangChange={handleSetLang}
        onLogout={handleLogout}
      />

      <div className="max-w-7xl mx-auto px-4 py-5">
        <AdminWelcomeBanner lang={lang} totalStudents={totalStudents} activeStudents={activeStudents} pendingStudents={pendingStudents} />

        {/* Section tabs */}
        <nav ref={sectionNavRef} aria-label={t(lang, 'admin_title')} className="teacher-section-tabs mb-4 flex scroll-mt-24 gap-2 overflow-x-auto pb-2" style={{ scrollbarWidth: 'none' }}>
          {[
            { id:'students' as Section, icon:'students', label:t(lang,'admin_students_tab').replace('👥 ', '') },
            { id:'studentCenter' as Section, icon:'student-center', label:lang === 'en' ? 'Student Center' : lang === 'ua' ? 'Центр учнів' : 'Центр учеников' },
            { id:'subscriptions' as Section, icon:'subscriptions', label:lang === 'en' ? 'Subscriptions' : lang === 'ua' ? 'Підписки' : 'Подписки' },
            { id:'teachers' as Section, icon:'teachers', label:lang === 'en' ? 'Teachers' : lang === 'ua' ? 'Учителі' : 'Учителя' },
            { id:'content' as Section, icon:'content', label:t(lang,'admin_content_tab').replace('📁 ', '') },
            { id:'schedule' as Section, icon:'schedule', label:t(lang,'admin_schedule_tab').replace('📅 ', '') },
            { id:'conferences' as Section, icon:'conferences', label:managerCopy[lang].nav },
            { id:'teacherReports' as Section, icon:'reports', label:lang === 'en' ? 'Reports' : lang === 'ua' ? 'Звіти' : 'Отчёты' },
            { id:'trialLessons' as Section, icon:'trial-lessons', label:lang === 'en' ? 'Trial Lessons' : lang === 'ua' ? 'Пробні уроки' : 'Пробные уроки' },
            { id:'workbooks' as Section, icon:'workbooks', label:t(lang,'admin_workbooks_tab').replace('📚 ', '') },
            { id:'live' as Section, icon:'live', label:lang === 'en' ? 'Live' : lang === 'ua' ? 'Live-уроки' : 'Live-уроки' },
          ].map(sec => (
            <button key={sec.id} type="button" aria-current={activeSection === sec.id ? 'page' : undefined} onClick={() => {
              setActiveSection(sec.id);
              if (sec.id === 'schedule') sectionNavRef.current?.scrollIntoView({ block: 'start', inline: 'nearest' });
            }}
              className={`teacher-section-tab flex flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 font-body text-sm font-600 transition-all duration-300 ${activeSection===sec.id?'bg-[#a56be0] text-white shadow-lg shadow-purple-200':'glass student-dashboard-tab--idle'}`}>
              <span className="relative h-6 w-6 flex-shrink-0 -translate-y-px">
                <img src={`/dashboard/admin-nav/${sec.icon}.png`} alt="" aria-hidden="true" draggable={false}
                  className={`absolute left-1/2 top-1/2 ${sec.id === 'trialLessons' ? 'h-7 w-7' : sec.id === 'teacherReports' ? 'h-9 w-9' : 'h-8 w-8'} max-w-none -translate-x-1/2 -translate-y-1/2 object-contain drop-shadow-sm`} />
              </span>
              <span className={sec.id === 'teacherReports' ? '-translate-x-1' : undefined}>{sec.label}</span>
            </button>
          ))}
        </nav>

        <AnimatePresence mode="wait">

          {/* ===== STUDENTS ===== */}
          {activeSection === 'conferences' && <ConferenceManager lang={lang} role="admin" />}

          {activeSection === 'students' && (
            <motion.div key="students" initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-20 }}>
              <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                <input type="text" aria-label={t(lang,'admin_search')} placeholder={t(lang,'admin_search')} value={search} onChange={e => setSearch(e.target.value)}
                  className="glass h-12 min-w-0 flex-1 rounded-full px-5 font-body text-sm font-600 text-[#7226bc] placeholder:text-[#a38ab9] focus:border-[#b586df] focus:outline-none focus:ring-2 focus:ring-[#a56be0]/20 dark:text-[#e6cdff] dark:placeholder:text-[#b49acb] dark:focus:border-[#bc90ea]" />
                <div className="flex gap-2" role="group" aria-label={t(lang,'admin_students_tab').replace('👥 ', '')}>
                  {(['all','active','pending'] as const).map(f => (
                    <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
                      className={`teacher-section-tab h-12 flex-1 whitespace-nowrap rounded-full px-5 font-body font-600 text-sm transition-all duration-300 sm:flex-none ${filter===f?'bg-[#a56be0] text-white shadow-lg shadow-purple-200 dark:shadow-none':'glass student-dashboard-tab--idle'}`}>
                      {f==='all' ? t(lang,'admin_all_label') : f==='active' ? t(lang,'admin_active_label') : t(lang,'admin_pending_label')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="admin-student-directory">
                {filtered.length === 0 ? (
                  <div className="admin-student-directory__empty">
                    <p>{t(lang,'admin_no_students')}</p>
                    <span>{t(lang,'admin_no_students_desc')}</span>
                  </div>
                ) : (
                  <div className="admin-student-directory__scroll">
                    <table>
                      <thead>
                        <tr>
                          {[t(lang,'admin_student'), accessHeader, paymentHeader, t(lang,'admin_actions')].map(h => (
                            <th key={h} scope="col">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <AnimatePresence>
                          {filtered.map((user, i) => {
                            const { avg } = getStudentRating(user.id);
                            const isPaid = user.paymentStatus === 'paid';
                            const isSaving = savingUserId === user.id;
                            const accessLabel = user.hasAccess
                              ? (lang === 'en' ? 'Active' : lang === 'ua' ? 'Активний' : 'Активен')
                              : (lang === 'en' ? 'Pending' : lang === 'ua' ? 'Очікує' : 'Ожидает');
                            const paymentLabel = isPaid
                              ? (lang === 'en' ? 'Paid' : 'Оплачено')
                              : (lang === 'en' ? 'Unpaid' : 'Не оплачено');
                            const actionLabel = user.hasAccess
                              ? (lang === 'en' ? 'Revoke access' : lang === 'ua' ? 'Забрати доступ' : 'Забрать доступ')
                              : (lang === 'en' ? 'Grant access' : lang === 'ua' ? 'Надати доступ' : 'Дать доступ');
                            return (
                              <motion.tr key={user.id} initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
                                transition={{ delay: Math.min(i * 0.025, 0.2) }}>
                                <td>
                                  <div className="admin-student-directory__identity">
                                    <UserAvatar user={user} />
                                    <div className="admin-student-directory__person">
                                      <div className="admin-student-directory__name">{user.name}</div>
                                      <div className="admin-student-directory__email" title={user.email}>{user.email}</div>
                                      <div className="admin-student-directory__date">
                                        {new Date(user.joinedAt).toLocaleDateString(lang==='en'?'en-GB':lang==='ua'?'uk-UA':'ru-RU', { day:'numeric', month:'short', year:'numeric' })}
                                      </div>
                                      {avg > 0 && (
                                        <div className="flex gap-0.5 mt-0.5">
                                          {[1,2,3,4,5].map(s => <span key={s} className={`text-xs ${s<=Math.round(avg)?'text-yellow-400':'text-gray-200'}`}>★</span>)}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  <span className="admin-student-directory__status" data-tone={user.hasAccess ? 'active' : 'pending'}>
                                    <i aria-hidden="true" />{accessLabel}
                                  </span>
                                </td>
                                <td>
                                  <span className="admin-student-directory__status" data-tone={isPaid ? 'active' : 'unpaid'}>
                                    <i aria-hidden="true" />{paymentLabel}
                                  </span>
                                </td>
                                <td>
                                  <div className="admin-student-directory__actions">
                                    <button type="button" disabled={isSaving}
                                      onClick={() => user.hasAccess ? handleRevoke(user.id, user.name) : handleGrant(user.id, user.name)}
                                      className="admin-student-directory__access-button" data-access={user.hasAccess} aria-busy={isSaving}>
                                      {isSaving ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : actionLabel}
                                    </button>
                                    <button type="button" onClick={() => setDeleteTarget(user)} disabled={isSaving || deleteSaving}
                                      className="admin-student-directory__delete admin-trash-button" title={t(lang,'admin_delete_title')} aria-label={`${t(lang,'admin_delete_title')} ${user.name}`}>
                                      <Trash2 size={17} strokeWidth={1.8} aria-hidden="true" />
                                    </button>
                                  </div>
                                </td>
                              </motion.tr>
                            );
                          })}
                        </AnimatePresence>
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <AdminStudentOverview lang={lang} totalStudents={totalStudents} activeStudents={activeStudents} />
            </motion.div>
          )}

          {activeSection === 'subscriptions' && (
            <motion.div key="subscriptions" initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-20 }} className="space-y-5">
              <AdminSubscriptions
                lang={lang}
                rows={subscriptionRows}
                filteredRows={filteredSubscriptions}
                filters={subscriptionFilters}
                onFilter={setSubscriptionFilter}
                onRefresh={() => refreshSubscriptionHistory().then(() => showToast(lang === 'en' ? 'Payment history refreshed' : lang === 'ua' ? 'Історію платежів оновлено' : 'История платежей обновлена')).catch(error => { console.error(error); showToast(friendlyActionError(error), 'error'); })}
                onProfile={setProfileTarget}
                onHistory={setSelectedSubscriptionUserId}
                onAdjust={openLessonAdjustment}
                renderAvatar={student => <UserAvatar user={student} />}
                formatPlan={formatPlanLabel}
                formatDate={formatDate}
                paymentLabels={paymentLabels}
              >
              {selectedSubscriptionRow && (
                <section ref={subscriptionHistoryRef} className="admin-subscriptions__history" aria-labelledby="subscription-history-title">
                  <header className="subscription-history__header">
                    <h3 id="subscription-history-title">{lang === 'en' ? 'Payment history' : lang === 'ua' ? 'Історія платежів' : 'История платежей'}</h3>
                    <button type="button" aria-label={lang === 'en' ? 'Close history' : lang === 'ua' ? 'Закрити історію' : 'Закрыть историю'} onClick={() => setSelectedSubscriptionUserId(null)} className="subscription-history__close"><X size={20} aria-hidden="true" /></button>
                  </header>
                  <div className="subscription-history__profile">
                    <div className="subscription-history__identity">
                      <UserAvatar user={selectedSubscriptionRow.user} />
                      <div><h4>{selectedSubscriptionRow.user.name}</h4><p>{selectedSubscriptionRow.user.email}</p></div>
                    </div>
                    <div className="subscription-history__links">
                      <button onClick={() => setProfileTarget(selectedSubscriptionRow.user)}>{lang === 'en' ? 'Open profile' : lang === 'ua' ? 'Відкрити профіль' : 'Открыть профиль'}</button>
                      <button disabled={!selectedSubscriptionRow.user.stripeCustomerId} onClick={() => openStripeCustomer(selectedSubscriptionRow.user.stripeCustomerId)}>{lang === 'en' ? 'Stripe customer' : lang === 'ua' ? 'Клієнт у Stripe' : 'Клиент в Stripe'}</button>
                      <button disabled={!selectedSubscriptionRow.user.stripeSubscriptionId} onClick={() => openStripeSubscription(selectedSubscriptionRow.user.stripeSubscriptionId)}>{lang === 'en' ? 'Stripe subscription' : lang === 'ua' ? 'Підписка у Stripe' : 'Подписка в Stripe'}</button>
                    </div>
                  </div>
                  <dl className="subscription-history__summary">
                    <div><dt>{lang === 'en' ? 'Lesson balance' : lang === 'ua' ? 'Залишок уроків' : 'Остаток уроков'}</dt><dd>{selectedSubscriptionRow.user.lessonsRemaining ?? 0}<span> / {selectedSubscriptionRow.user.lessonsTotal ?? 0}</span></dd></div>
                    <div><dt>{lang === 'en' ? 'Subscription period' : lang === 'ua' ? 'Період підписки' : 'Период подписки'}</dt><dd>{formatPeriod(selectedSubscriptionRow.user.currentPeriodStart, selectedSubscriptionRow.user.currentPeriodEnd)}</dd></div>
                    <div><dt>{lang === 'en' ? 'Subscription status' : lang === 'ua' ? 'Статус підписки' : 'Статус подписки'}</dt><dd>{subscriptionStatusLabel(selectedSubscriptionRow.user)}</dd></div>
                  </dl>
                  <details className="subscription-history__stripe">
                    <summary>{lang === 'en' ? 'Stripe identifiers' : lang === 'ua' ? 'Ідентифікатори Stripe' : 'Идентификаторы Stripe'}</summary>
                    <div className="subscription-history__ids">
                      {[
                        ['Stripe customer ID', selectedSubscriptionRow.user.stripeCustomerId],
                        ['Stripe subscription ID', selectedSubscriptionRow.user.stripeSubscriptionId],
                        ['Stripe price ID', selectedSubscriptionRow.user.stripePriceId],
                      ].map(([label, value]) => (
                        <div key={label}><span>{label}</span><code>{value || '—'}</code>{value && <button onClick={() => copyStripeId(value)}>{lang === 'en' ? 'Copy' : lang === 'ua' ? 'Копіювати' : 'Копировать'}</button>}</div>
                      ))}
                    </div>
                  </details>
                  <div className="subscription-history__payments">
                    <section aria-labelledby="subscription-success-title">
                      <h4 id="subscription-success-title" className="subscription-history__group-title">{lang === 'en' ? 'Successful payments' : lang === 'ua' ? 'Успішні оплати' : 'Успешные оплаты'}<span>{selectedSubscriptionPayments.length}</span></h4>
                      <div className="subscription-history__payment-grid">
                        {selectedSubscriptionPayments.length === 0 ? <p className="subscription-history__empty">{lang === 'en' ? 'No successful payments yet' : lang === 'ua' ? 'Успішних оплат поки немає' : 'Успешных оплат пока нет'}</p> : selectedSubscriptionPayments.map(payment => {
                          const refundSummary = refundSummaryForPayment(payment);
                          return (
                            <article key={payment.id} className="subscription-history__payment-card">
                              <div className="subscription-history__payment-heading"><strong>{formatMoney(payment.amount_total, payment.currency)}</strong><time dateTime={payment.paid_at}>{formatDate(payment.paid_at)}</time></div>
                              <p className="subscription-history__plan">{formatPlanLabel(payment.plan_id)}</p>
                              <p className="subscription-history__meta">{payment.lesson_format === 'individual' ? (lang === 'en' ? 'Individual' : lang === 'ua' ? 'Індивідуально' : 'Индивидуально') : formatLessonFormatLabel(payment.lesson_format)} · {lang === 'en' ? 'Lessons' : lang === 'ua' ? 'Уроки' : 'Уроки'}: {payment.lessons_total}</p>
                              <p className="subscription-history__invoice">{lang === 'en' ? 'Invoice' : lang === 'ua' ? 'Рахунок' : 'Счёт'}: <span>{payment.stripe_invoice_id || '—'}</span></p>
                              <div className="subscription-history__refund" data-state={refundSummary.state}>
                                <span>{refundStatusLabel(refundSummary)}</span>
                                {refundSummary.refundedAmount > 0 && <p>{formatMoney(refundSummary.refundedAmount, payment.currency)}{refundSummary.lastRefund ? ` · ${formatDate(refundSummary.lastRefund.created_at)} · ${refundSummary.lastRefund.status}` : ''}</p>}
                                {refundSummary.lastRefund?.reason && <p>{refundSummary.lastRefund.reason}</p>}
                              </div>
                              <div className="subscription-history__payment-actions">
                                <button disabled={refundSummary.availableAmount <= 0} onClick={() => openRefundModal(payment, selectedSubscriptionRow.user)}>{lang === 'en' ? 'Issue refund' : lang === 'ua' ? 'Оформити повернення' : 'Оформить возврат'}</button>
                                {refundSummary.refundedAmount > 0 && <button onClick={() => openLessonAdjustment(selectedSubscriptionRow.user)}>{lang === 'en' ? 'Adjust lesson balance' : lang === 'ua' ? 'Скоригувати залишок уроків' : 'Скорректировать остаток уроков'}</button>}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </section>
                    <section aria-labelledby="subscription-failed-title">
                      <h4 id="subscription-failed-title" className="subscription-history__group-title">{lang === 'en' ? 'Failed payments' : lang === 'ua' ? 'Неуспішні оплати' : 'Неуспешные оплаты'}<span>{selectedSubscriptionFailures.length}</span></h4>
                      <div className="subscription-history__payment-grid">
                        {selectedSubscriptionFailures.length === 0 ? <p className="subscription-history__empty">{lang === 'en' ? 'No failed payments' : lang === 'ua' ? 'Неуспішних оплат немає' : 'Неуспешных оплат нет'}</p> : selectedSubscriptionFailures.map(failure => (
                          <article key={failure.id} className="subscription-history__payment-card" data-failed="true">
                            <div className="subscription-history__payment-heading"><strong>{formatMoney(failure.amount_due, failure.currency)}</strong><time dateTime={failure.created_at}>{formatDate(failure.created_at)}</time></div>
                            <p className="subscription-history__plan">{lang === 'en' ? 'Status' : lang === 'ua' ? 'Статус' : 'Статус'}: {failure.status}</p>
                            <p className="subscription-history__invoice">{lang === 'en' ? 'Invoice' : lang === 'ua' ? 'Рахунок' : 'Счёт'}: <span>{failure.stripe_invoice_id || '—'}</span></p>
                          </article>
                        ))}
                      </div>
                    </section>
                  </div>
                </section>
              )}
              </AdminSubscriptions>
            </motion.div>
          )}

          {activeSection === 'studentCenter' && (
            <SchoolStudentCenter lang={lang} users={users} />
          )}

          {/* ===== TEACHERS ===== */}
          {activeSection === 'teachers' && (
            <TeachersAdmin lang={lang} students={users} onToast={showToast} />
          )}

          {/* ===== CONTENT & GRADES ===== */}
          {activeSection === 'content' && (
            <motion.div key="content" initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-20 }}
              className="admin-content">
              <TeacherContentPlanner lang={lang} users={users} onToast={showToast} disabled={contentBusy}
                onAssigned={ids => { if (ids.includes(contentUserRef.current)) setContentReload(value => value + 1); }} />
              <div className="admin-content__panel">
                <div ref={studentContentRef} className="admin-content__student-toolbar">
                  <ContentSelect label={t(lang, 'admin_select_student')} value={contentUserId}
                    onChange={selectContentStudent} disabled={contentBusy || !users.length} triggerRef={contentSelectRef}>
                    {users.map(user => <SelectItem key={user.id} value={user.id}>{user.name} · {user.email}</SelectItem>)}
                  </ContentSelect>
                  {contentUserId && !contentLoading && !contentLoadFailed && contentItems.length > 0 && (
                    <p className="admin-content__summary" aria-live="polite">
                      {contentItems.filter(item => item.unlocked).length}/{contentItems.length} {t(lang, 'admin_unlocked_of')}
                    </p>
                  )}
                </div>

                {!users.length && <p className="admin-content__notice">{contentCopy.noStudents}</p>}
                {contentLoading && <p className="admin-content__notice" role="status">{contentCopy.loading}</p>}
                {contentLoadFailed && (
                  <div className="admin-content__notice" role="alert">
                    {contentCopy.loadFailed}
                    <button type="button" className="admin-content__button" onClick={() => setContentReload(value => value + 1)}>
                      <RefreshCw size={14} />{contentCopy.retry}
                    </button>
                  </div>
                )}

                {contentUserId && !contentLoading && !contentLoadFailed && (
                  <>
                    <div className="admin-content__add-actions">
                      <button type="button" disabled={contentBusy} aria-expanded={showNewModule} title={contentCopy.blockHint}
                        onClick={() => { setShowNewExtra(false); setShowNewModule(!showNewModule); }}
                        className="admin-content__button admin-content__button--primary">
                        <Plus size={17} aria-hidden="true" />{contentCopy.addBlock}
                      </button>
                      {([
                        { type: 'grammar', emoji: '📝', label: contentCopy.addGrammar },
                        { type: 'listening', emoji: '🎧', label: contentCopy.addListening },
                        { type: 'checkpoint', emoji: '🏁', label: contentCopy.addCheckpoint },
                      ] as const).map(({ type, emoji, label }) => {
                        const expanded = showNewExtra && type === newExtraType;
                        return (
                          <button key={type} type="button" disabled={contentBusy} aria-expanded={expanded}
                            onClick={() => {
                              setShowNewModule(false);
                              setNewExtraType(type);
                              setNewExtraEmoji(emoji);
                              setShowNewExtra(!expanded);
                            }} className="admin-content__button">
                            {label}
                          </button>
                        );
                      })}
                    </div>
                    {/* Additional material form */}
                    <AnimatePresence>
                      {showNewExtra && (
                        <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-20 }}
                          className="admin-content__form">
                          <h4 className="admin-content__heading">
                            {newExtraType==='grammar' ? t(lang,'admin_new_grammar_title').replace('📝 ', '')
                              : newExtraType==='listening' ? t(lang,'admin_new_listening_title').replace('🎧 ', '')
                              : t(lang,'admin_new_checkpoint_title').replace('🏁 ', '')}
                          </h4>
                          {renderContentTargetPicker(contentTargetText.title, contentTargetMode, setContentTargetMode, contentSelectedIds, setContentSelectedIds)}
                          <div className="admin-content__form-card">
                            {newExtraType === 'checkpoint' && (
                              <AdminContentDateTimeField kind="due" lang={lang} value={newExtraDueDate}
                                onChange={setNewExtraDueDate} disabled={contentBusy} />
                            )}
                            <div className="admin-content__fields">
                              <label className="admin-content__field">
                                <span className="admin-content__field-label block">{t(lang,'admin_title_label')}</span>
                                <input type="text" value={newExtraTitle} onChange={e => setNewExtraTitle(e.target.value)} className="admin-content__input" />
                              </label>
                              <label className="admin-content__field">
                                <span className="admin-content__field-label block">{t(lang,'admin_emoji_label')}</span>
                                <input type="text" value={newExtraEmoji} onChange={e => setNewExtraEmoji(e.target.value)} className="admin-content__input" maxLength={4} />
                              </label>
                            </div>
                            <div className="admin-content__fields">
                              <AdminContentDateTimeField kind="date" lang={lang} value={newExtraSchedDate}
                                onChange={setNewExtraSchedDate} disabled={contentBusy} />
                              <AdminContentDateTimeField kind="time" lang={lang} value={newExtraSchedTime}
                                onChange={setNewExtraSchedTime} disabled={contentBusy} />
                            </div>
                            <div>
                              <span className="admin-content__field-label block mb-1">
                                {newExtraType==='listening' ? t(lang,'admin_file_audio_label').replace('🎵 ', '') : t(lang,'admin_file_label').replace('📎 ', '')}
                              </span>
                              <div className="space-y-2 mb-2">
                                <FileBtn id="extra-file-upload"
                                  accept={newExtraType==='listening'?'audio/*,image/*,application/pdf':'image/*,application/pdf,.doc,.docx'}
                                  label={newExtraType==='listening' ? t(lang,'admin_attach_audio_btn') : t(lang,'admin_attach_btn')}
                                  onFile={async file => { setNewExtraFile(await fileToDataUrl(file)); setNewExtraFileName(file.name); }} />
                                {newExtraFileName && (
                                  <div className="admin-content__attachment">
                                    <Paperclip size={13} className="shrink-0" aria-hidden="true" />
                                    <span>{newExtraFileName}</span>
                                    <button onClick={() => { setNewExtraFile(''); setNewExtraFileName(''); }} type="button" aria-label={contentCopy.removeFile}><X size={14} aria-hidden="true" /></button>
                                  </div>
                                )}
                              </div>
                              <input type="url" value={newExtraLink} onChange={e => setNewExtraLink(e.target.value)} aria-label={contentCopy.link} placeholder={linkPlaceholder}
                                className="admin-content__input" />
                            </div>
                          </div>
                          <div className="admin-content__actions">
                            <button onClick={addExtra} disabled={contentBusy} className="admin-content__button admin-content__button--primary">{contentSaving ? '...' : t(lang,'admin_add_btn').replace('✨ ', '')}</button>
                            <button onClick={() => setShowNewExtra(false)} disabled={contentBusy} className="admin-content__button">{t(lang,'admin_cancel_btn')}</button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* New module form */}
                    <AnimatePresence>
                      {showNewModule && (
                        <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-20 }}
                          className="admin-content__form">
                          <h4 className="admin-content__heading">{t(lang,'admin_new_module_title').replace('✨ ', '')}</h4>
                          {renderContentTargetPicker(contentTargetText.title, contentTargetMode, setContentTargetMode, contentSelectedIds, setContentSelectedIds)}
                          <div className="admin-content__module-fields">
                            {(['lesson','homework','practice'] as const).map(type => {
                              const [schedule, setSchedule] = ({
                                lesson: [newModSchedLesson, setNewModSchedLesson],
                                homework: [newModSchedHW, setNewModSchedHW],
                                practice: [newModSchedPractice, setNewModSchedPractice],
                              } as const)[type];
                              return (
                                <fieldset key={type} className="admin-content__form-card">
                                  <legend>{contentCopy[type]}</legend>
                                  <div className="admin-content__fields">
                                    <label className="admin-content__field">
                                      <span className="admin-content__field-label block">{t(lang,'admin_title_label')}</span>
                                      <input type="text" value={newModTitle[type]} onChange={e => setNewModTitle(p => ({ ...p, [type]:e.target.value }))} className="admin-content__input" />
                                    </label>
                                    <label className="admin-content__field">
                                      <span className="admin-content__field-label block">{t(lang,'admin_emoji_label')}</span>
                                      <input type="text" value={newModEmoji[type]} onChange={e => setNewModEmoji(p => ({ ...p, [type]:e.target.value }))} className="admin-content__input" maxLength={4} />
                                    </label>
                                  </div>
                                  {type === 'homework' && (
                                    <AdminContentDateTimeField kind="due" lang={lang} value={newModDue}
                                      onChange={setNewModDue} disabled={contentBusy} />
                                  )}
                                  <div className="admin-content__fields">
                                    <AdminContentDateTimeField kind="date" lang={lang} value={schedule.date} disabled={contentBusy}
                                      onChange={date => setSchedule(previous => ({ ...previous, date }))} />
                                    <AdminContentDateTimeField kind="time" lang={lang} value={schedule.time} disabled={contentBusy}
                                      onChange={time => setSchedule(previous => ({ ...previous, time }))} />
                                  </div>
                                  <div>
                                    <span className="admin-content__field-label block">{t(lang,'admin_file_label').replace('📎 ', '')}</span>
                                    <div className="space-y-2 mb-2">
                                      <FileBtn id={`new-mod-${type}-${contentUserId}`}
                                        accept="image/*,application/pdf,.doc,.docx,.ppt,.pptx,audio/*"
                                        label={t(lang,'admin_attach_btn')}
                                        onFile={async file => {
                                          const dataUrl = await fileToDataUrl(file);
                                          setNewModFile(p => ({ ...p, [type]: dataUrl }));
                                          setNewModFileName(p => ({ ...p, [type]: file.name }));
                                        }} />
                                      {newModFileName[type] && (
                                        <div className="admin-content__attachment">
                                          <Paperclip size={13} className="shrink-0" aria-hidden="true" />
                                          <span>{newModFileName[type]}</span>
                                        </div>
                                      )}
                                    </div>
                                    <input type="url" value={newModLink[type]} onChange={e => setNewModLink(p => ({ ...p, [type]: e.target.value }))} aria-label={contentCopy.link} placeholder={linkPlaceholder}
                                      className="admin-content__input" />
                                  </div>
                                </fieldset>
                              );
                            })}
                          </div>
                          <div className="admin-content__actions">
                            <button onClick={addModule} disabled={contentBusy} className="admin-content__button admin-content__button--primary">{contentSaving ? '...' : t(lang,'admin_create_module').replace('✨ ', '')}</button>
                            <button onClick={() => setShowNewModule(false)} disabled={contentBusy} className="admin-content__button">{t(lang,'admin_cancel_btn')}</button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                    {!moduleIds.length && <p className="admin-content__notice">{contentCopy.empty}</p>}
                    {moduleIds.length > 0 && (
                      <div className="admin-content__modules">
                        {moduleIds.map(moduleId => {
                          const items = contentItems.filter(item => item.moduleId === moduleId);
                          const moduleTitle = getModuleLabel(moduleId, items);
                          return (
                            <section key={moduleId} className="admin-content__module">
                              <div className="admin-content__module-header">
                                <h3>{moduleTitle}</h3>
                                <button type="button" disabled={contentBusy}
                                  onClick={() => setContentDelete({ type: 'module', id: moduleId, title: items.length === 1 ? items[0].title : moduleTitle })}
                                  className="admin-content__button admin-content__button--danger admin-trash-button admin-trash-button--label">
                                  <Trash2 size={14} aria-hidden="true" />{contentCopy.deleteBlock}
                                </button>
                              </div>
                              {items.map(item => {
                                const Icon = contentIcons[item.type] || Layers;
                                const editLabel = t(lang, 'admin_edit_btn').replace('✏️ ', '');
                                return (
                                  <div key={item.id} className="admin-content__material">
                                    <div className="admin-content__material-main">
                                      <span className="admin-content__material-icon" data-type={item.type} aria-hidden="true">
                                        {item.emoji || <Icon size={19} />}
                                      </span>
                                      <div>
                                        {moduleTitle !== contentCopy[item.type] && <div className="admin-content__material-type">{contentCopy[item.type]}</div>}
                                        <h4 className="admin-content__material-title">{item.title}</h4>
                                        {(item.fileName || item.dueDate || item.scheduledDate || !!item.starRating) && (
                                          <div className="admin-content__material-details">
                                            {item.fileName && <span><Paperclip size={13} aria-hidden="true" />{item.fileName}</span>}
                                            {item.dueDate && <span><Flag size={13} aria-hidden="true" />{t(lang, 'dash_due')} {new Date(`${item.dueDate}T00:00:00`).toLocaleDateString(lang === 'en' ? 'en-GB' : lang === 'ua' ? 'uk-UA' : 'ru-RU')}</span>}
                                            {item.scheduledDate && <span><CalendarDays size={13} aria-hidden="true" />{item.scheduledDate} {item.scheduledTime}</span>}
                                            {!!item.starRating && (
                                              <span aria-label={`${t(lang, 'admin_stars_label')} ${item.starRating}/5`}>
                                                <Star size={14} className="admin-content__rating-star" aria-hidden="true" />{item.starRating}/5
                                              </span>
                                            )}
                                          </div>
                                        )}
                                        {item.type === 'listening' && (
                                          <div className="admin-content__audio-actions">
                                            <button type="button" onClick={() => generateListeningAudio(item)} disabled={contentBusy} className="admin-content__button">
                                              {listeningAudioBusyId === item.id ? <Loader2 size={14} className="animate-spin" /> : item.fileUrl ? <RefreshCw size={14} /> : <Wand2 size={14} />}
                                              {item.fileUrl ? (lang === 'en' ? 'Regenerate audio' : lang === 'ua' ? 'Згенерувати аудіо повторно' : 'Сгенерировать аудио заново') : (lang === 'en' ? 'Generate audio' : lang === 'ua' ? 'Згенерувати аудіо' : 'Сгенерировать аудио')}
                                            </button>
                                            {item.fileUrl && (
                                              <button type="button" onClick={() => deleteListeningAudio(item)} disabled={contentBusy}
                                                className="admin-content__button admin-content__button--danger admin-trash-button admin-trash-button--label">
                                                {lang === 'en' ? 'Delete audio' : lang === 'ua' ? 'Видалити аудіо' : 'Удалить аудио'}
                                              </button>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                      <div className="admin-content__material-actions">
                                        <ContentAccessSwitch checked={item.unlocked} label={`${contentCopy.access} «${item.title}»`}
                                          status={t(lang, item.unlocked ? 'admin_open_btn' : 'admin_close_btn')}
                                          disabled={contentBusy} busy={accessSavingId === item.id} onToggle={() => toggleUnlock(item)} />
                                        <button type="button" disabled={contentBusy} aria-expanded={editingId === item.id}
                                          aria-label={`${editLabel} «${item.title}»`} title={editLabel}
                                          onClick={() => editingId === item.id ? setEditingId(null) : startEdit(item)}
                                          className="admin-content__button admin-content__button--icon">
                                          <Pencil size={15} aria-hidden="true" />
                                        </button>
                                        <button type="button" disabled={contentBusy}
                                          aria-label={`${t(lang, 'admin_do_delete')} «${item.title}»`} title={t(lang, 'admin_do_delete')}
                                          onClick={() => setContentDelete({ type: 'item', id: item.id, title: item.title })}
                                          className="admin-content__button admin-content__button--icon admin-content__button--danger admin-trash-button">
                                          <Trash2 size={15} aria-hidden="true" />
                                        </button>
                                      </div>
                                    </div>
                                    {/* Inline editor */}
                                    <AnimatePresence>
                                      {editingId === item.id && (
                                        <motion.div initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:'auto' }} exit={{ opacity:0, height:0 }}
                                          className="admin-content__form">
                                          {renderContentTargetPicker(contentTargetText.editTitle, editTargetMode, setEditTargetMode, editSelectedIds, setEditSelectedIds)}
                                          <div className="admin-content__fields">
                                            <label className="admin-content__field">
                                              <span className="admin-content__field-label block">{t(lang,'admin_title_label')}</span>
                                              <input type="text" value={editTitle} onChange={e => setEditTitle(e.target.value)} className="admin-content__input" />
                                            </label>
                                            <label className="admin-content__field">
                                              <span className="admin-content__field-label block">{t(lang,'admin_emoji_label')}</span>
                                              <input type="text" value={editEmoji} onChange={e => setEditEmoji(e.target.value)} className="admin-content__input" maxLength={4} />
                                            </label>
                                          </div>
                                          {(item.type === 'homework' || item.type === 'checkpoint') && (
                                            <AdminContentDateTimeField kind="due" lang={lang} value={editDueDate}
                                              onChange={setEditDueDate} disabled={contentBusy} />
                                          )}
                                          <div className="admin-content__fields">
                                            <AdminContentDateTimeField kind="date" lang={lang} value={editSchedDate}
                                              onChange={setEditSchedDate} disabled={contentBusy} />
                                            <AdminContentDateTimeField kind="time" lang={lang} value={editSchedTime}
                                              onChange={setEditSchedTime} disabled={contentBusy} />
                                          </div>
                                          <div>
                                            <span className="admin-content__field-label block mb-1">
                                              {item.type==='listening' ? t(lang,'admin_file_audio_label').replace('🎵 ', '') : t(lang,'admin_file_label').replace('📎 ', '')}
                                            </span>
                                            <div className="space-y-2 mb-2">
                                              <FileBtn id={`edit-${item.id}`}
                                                accept={item.type==='listening'?'audio/*,image/*,application/pdf':'image/*,application/pdf,.doc,.docx,.ppt,.pptx,audio/*'}
                                                label={item.type==='listening' ? t(lang,'admin_attach_audio_btn') : t(lang,'admin_attach_btn')}
                                                onFile={async file => { setEditFileDataUrl(await fileToDataUrl(file)); setEditFileName(file.name); }} />
                                              {editFileName && (
                                                <div className="admin-content__attachment">
                                                  <Paperclip size={13} className="shrink-0" aria-hidden="true" />
                                                  <span>{editFileName}</span>
                                                  <button onClick={() => { setEditFileDataUrl(''); setEditFileName(''); }} type="button" aria-label={contentCopy.removeFile}><X size={14} aria-hidden="true" /></button>
                                                </div>
                                              )}
                                            </div>
                                            <input type="url" value={editExternalLink} onChange={e => setEditExternalLink(e.target.value)} aria-label={contentCopy.link} placeholder={linkPlaceholder}
                                              className="admin-content__input" />
                                          </div>
                                          {isGradedContentType(item.type) && (
                                            <div>
                                              <span className="admin-content__field-label block">{t(lang,'admin_stars_label').replace('⭐ ', '')}</span>
                                              <StarPicker value={editStars} onChange={setEditStars} label={t(lang, 'admin_stars_label').replace('⭐ ', '')} />
                                            </div>
                                          )}
                                          <div className="admin-content__actions">
                                            <button onClick={() => saveEdit(item.id, item.type)} disabled={contentBusy} className="admin-content__button admin-content__button--primary">{contentSaving ? '...' : t(lang,'admin_save_changes')}</button>
                                            <button onClick={() => setEditingId(null)} disabled={contentBusy} className="admin-content__button">{t(lang,'admin_cancel_btn')}</button>
                                          </div>
                                        </motion.div>
                                      )}
                                    </AnimatePresence>
                                  </div>
                                );
                              })}
                            </section>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>

              {users.length > 0 && (
                <section className="admin-content__panel admin-content__directory" aria-labelledby="admin-content-directory-heading">
                  <h2 id="admin-content-directory-heading" className="admin-content__heading">{t(lang, 'admin_all_students').replace('📋 ', '')}</h2>
                  <ul className="admin-content__directory-list">
                    {users.map(user => {
                      const items = user.id === contentUserId ? contentItems : ensureStudentContent(user.id);
                      const unlocked = items.filter(item => item.unlocked).length;
                      const { avg } = getStudentRating(user.id);
                      return (
                        <li key={user.id} className="admin-content__directory-row" data-selected={user.id === contentUserId}>
                          <UserAvatar user={user} />
                          <div className="admin-content__directory-person">
                            <strong>{user.name}</strong>
                            <small>
                              {items.length ? `${unlocked}/${items.length} ${t(lang, 'admin_unlocked_of')}` : user.email}
                              {items.length > 0 && avg > 0 && (
                                <> · <span className="admin-content__directory-rating">
                                  <Star size={12} className="admin-content__rating-star" aria-hidden="true" />{avg}
                                </span></>
                              )}
                            </small>
                          </div>
                          <button type="button" disabled={contentBusy} onClick={() => openStudentContent(user.id)} className="admin-content__button">
                            <Pencil size={13} aria-hidden="true" />{t(lang, 'admin_edit_btn').replace('✏️ ', '')}
                          </button>
                          <button type="button" onClick={() => setProfileTarget(user)} className="admin-content__button">
                            <Eye size={14} aria-hidden="true" />{t(lang, 'admin_profile_btn').replace('👁️ ', '')}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
            </motion.div>
          )}

          {/* ===== SCHEDULE ===== */}
          {activeSection === 'schedule' && (
            <motion.div key="schedule" className="admin-schedule" initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-12 }}>
              <AdminSchedule lang={lang} users={users} onToast={showToast} revision={scheduleRevision} onChange={markScheduleChanged} />
            </motion.div>
          )}

          {activeSection === 'teacherReports' && (
            <AdminTeacherReports key="teacher-reports" lang={lang} users={users} />
          )}

          {/* ===== TRIAL LESSONS ===== */}
          {activeSection === 'trialLessons' && (
            <TrialLessonsAdmin lang={lang} />
          )}

          {/* ===== WORKBOOKS ===== */}
          {activeSection === 'workbooks' && (
            <motion.div key="workbooks" initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-20 }}>
              <WorkbookBuilder lang={lang} students={users} />
            </motion.div>
          )}

          {/* ===== LIVE LESSONS ===== */}
          {activeSection === 'live' && (
            <motion.div key="live" initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-20 }}>
              <LiveLessonMonitor users={users} lang={lang} />
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  );
}
