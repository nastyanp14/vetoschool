import '@/components/admin/AdminTrashButton.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Edit3, GraduationCap, Mail, Phone, Plus, Trash2, Users, UserCheck, Search, X, ChevronRight, Loader2, Power, Check } from 'lucide-react';
import { Lang } from '../lib/i18n';
import { User } from '../lib/auth';
import ConfirmActionModal from './ConfirmActionModal';
import { UserPortrait } from './UserPortrait';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from './ui/select';
import TeacherMultiSelect from './admin/TeacherMultiSelect';
import { joinTeacherPhone, phoneCountries, splitTeacherPhone, teacherLevelOptions, teachingLanguageOptions } from './admin/teacherFormOptions';
import './admin/AdminTeachers.css';

import {
  createStudentGroupForAdmin,
  createTeacher,
  deleteStudentGroupForAdmin,
  deleteTeacher,
  listTeacherDirectory,
  setTeacherGroups,
  setTeacherStatus,
  setTeacherStudents,
  StudentGroup,
  TeacherDirectoryItem,
  TeacherInput,
  TeacherStatus,
  updateTeacher,
} from '../lib/teachers';

const emptyForm: TeacherInput = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  teachingLanguages: [],
  levels: [],
  description: '',
  adminNote: '',
  status: 'active',
};

const texts = {
  ru: {
    noStudents: 'Нет учеников для назначения',
    noGroups: 'Групп пока нет',
    search: 'Поиск по имени или email',
    allStatuses: 'Все статусы',
    noMatches: 'Ничего не найдено',
    searchHint: 'Попробуйте изменить поиск или статус',
    resetFilters: 'Сбросить фильтры',
    loading: 'Загрузка преподавателей…',
    loadError: 'Не удалось загрузить преподавателей',
    retry: 'Попробовать снова',
    closeForm: 'Закрыть форму',
    unsaved: 'Изменения не сохранены',
    formHint: 'Контакты, языки и уровни — всё для нового профиля',
    editHint: 'Обновите контакты и настройки преподавания',
    contacts: 'Личные данные',
    teaching: 'Преподавание',
    details: 'Дополнительно',
    chooseLanguages: 'Выберите языки',
    chooseLevels: 'Выберите уровни',
    multiHint: 'Можно выбрать несколько вариантов',
    countryCode: 'Код страны',
    international: 'Другая страна · полный номер',
    number: 'Номер телефона',
    optionSearch: 'Найти вариант',
    descriptionHint: 'Опыт, образование и подход к обучению',
    noteHint: 'Внутренняя заметка для администратора',
    requiredFields: 'Поля со звёздочкой обязательны',

    add: 'Добавить учителя',
    edit: 'Редактировать',
    save: 'Сохранить',
    cancel: 'Отмена',
    delete: 'Удалить',
    activate: 'Активировать',
    disable: 'Отключить',
    firstName: 'Имя',
    lastName: 'Фамилия',
    email: 'Email',
    phone: 'Телефон',
    languages: 'Языки преподавания',
    levels: 'Уровни',
    description: 'Описание',
    note: 'Заметка',
    status: 'Статус',
    students: 'Ученики',
    groups: 'Группы',
    today: 'Уроков сегодня',
    week: 'Уроков за неделю',
    lastLogin: 'Последний вход',
    registered: 'Дата регистрации',
    lessons: 'Уроков',
    attendance: 'Средняя посещаемость',
    assignedStudents: 'Назначить учеников',
    assignedGroups: 'Назначить группы',
    createGroup: 'Создать группу',
    groupName: 'Название группы',
    groupLevel: 'Уровень группы',
    groupCourse: 'Курс',
    groupMembers: 'Ученики группы',
    groupCreated: 'Группа создана',
    groupDeleted: 'Группа удалена',
    deleteGroup: 'Удалить группу',
    deleteGroupConfirm: 'Удалить эту группу? Ученики останутся в системе.',
    chooseMembers: 'Выберите учеников для группы',
    studentsInGroup: 'Ученики в группе',
    noGroupStudents: 'В группе пока нет учеников',
    profile: 'Профиль',
    empty: 'Учителей пока нет',
    saved: 'Учитель сохранён',
    assignmentsSaved: 'Назначения сохранены',
    deleted: 'Учитель удалён',
    active: 'Активен',
    inactive: 'Неактивен',
    vacation: 'В отпуске',
    blocked: 'Заблокирован',
  },
  ua: {
    noStudents: 'Немає учнів для призначення',
    noGroups: 'Груп поки немає',
    search: 'Пошук за імʼям або email',
    allStatuses: 'Усі статуси',
    noMatches: 'Нічого не знайдено',
    searchHint: 'Спробуйте змінити пошук або статус',
    resetFilters: 'Скинути фільтри',
    loading: 'Завантаження викладачів…',
    loadError: 'Не вдалося завантажити викладачів',
    retry: 'Спробувати ще',
    closeForm: 'Закрити форму',
    unsaved: 'Зміни не збережено',
    formHint: 'Контакти, мови та рівні — усе для нового профілю',
    editHint: 'Оновіть контакти та налаштування викладання',
    contacts: 'Особисті дані',
    teaching: 'Викладання',
    details: 'Додатково',
    chooseLanguages: 'Оберіть мови',
    chooseLevels: 'Оберіть рівні',
    multiHint: 'Можна обрати кілька варіантів',
    countryCode: 'Код країни',
    international: 'Інша країна · повний номер',
    number: 'Номер телефону',
    optionSearch: 'Знайти варіант',
    descriptionHint: 'Досвід, освіта та підхід до навчання',
    noteHint: 'Внутрішня нотатка для адміністратора',
    requiredFields: 'Поля із зірочкою обов’язкові',

    add: 'Додати вчителя',
    edit: 'Редагувати',
    save: 'Зберегти',
    cancel: 'Скасувати',
    delete: 'Видалити',
    activate: 'Активувати',
    disable: 'Вимкнути',
    firstName: 'Імʼя',
    lastName: 'Прізвище',
    email: 'Email',
    phone: 'Телефон',
    languages: 'Мови викладання',
    levels: 'Рівні',
    description: 'Опис',
    note: 'Нотатка',
    status: 'Статус',
    students: 'Учні',
    groups: 'Групи',
    today: 'Уроків сьогодні',
    week: 'Уроків за тиждень',
    lastLogin: 'Останній вхід',
    registered: 'Дата реєстрації',
    lessons: 'Уроків',
    attendance: 'Середня відвідуваність',
    assignedStudents: 'Призначити учнів',
    assignedGroups: 'Призначити групи',
    createGroup: 'Створити групу',
    groupName: 'Назва групи',
    groupLevel: 'Рівень групи',
    groupCourse: 'Курс',
    groupMembers: 'Учні групи',
    groupCreated: 'Групу створено',
    groupDeleted: 'Групу видалено',
    deleteGroup: 'Видалити групу',
    deleteGroupConfirm: 'Видалити цю групу? Учні залишаться в системі.',
    chooseMembers: 'Оберіть учнів для групи',
    studentsInGroup: 'Учні в групі',
    noGroupStudents: 'У групі поки немає учнів',
    profile: 'Профіль',
    empty: 'Учителів поки немає',
    saved: 'Учителя збережено',
    assignmentsSaved: 'Призначення збережено',
    deleted: 'Учителя видалено',
    active: 'Активний',
    inactive: 'Неактивний',
    vacation: 'У відпустці',
    blocked: 'Заблокований',
  },
  en: {
    noStudents: 'No students available to assign',
    noGroups: 'No groups yet',
    search: 'Search by name or email',
    allStatuses: 'All statuses',
    noMatches: 'No matches found',
    searchHint: 'Try a different search or status',
    resetFilters: 'Reset filters',
    loading: 'Loading teachers…',
    loadError: 'Unable to load teachers',
    retry: 'Try again',
    closeForm: 'Close form',
    unsaved: 'Unsaved changes',
    formHint: 'Contact details, languages and levels for a new profile',
    editHint: 'Update contact details and teaching preferences',
    contacts: 'Personal details',
    teaching: 'Teaching',
    details: 'Additional details',
    chooseLanguages: 'Choose languages',
    chooseLevels: 'Choose levels',
    multiHint: 'You can select multiple options',
    countryCode: 'Country code',
    international: 'Other country · full number',
    number: 'Phone number',
    optionSearch: 'Find an option',
    descriptionHint: 'Experience, education and teaching approach',
    noteHint: 'Internal note for the administrator',
    requiredFields: 'Fields marked with an asterisk are required',

    add: 'Add teacher',
    edit: 'Edit',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    activate: 'Activate',
    disable: 'Disable',
    firstName: 'First name',
    lastName: 'Last name',
    email: 'Email',
    phone: 'Phone',
    languages: 'Teaching languages',
    levels: 'Levels',
    description: 'Description',
    note: 'Note',
    status: 'Status',
    students: 'Students',
    groups: 'Groups',
    today: 'Lessons today',
    week: 'Lessons this week',
    lastLogin: 'Last login',
    registered: 'Registered',
    lessons: 'Lessons',
    attendance: 'Average attendance',
    assignedStudents: 'Assign students',
    assignedGroups: 'Assign groups',
    createGroup: 'Create group',
    groupName: 'Group name',
    groupLevel: 'Group level',
    groupCourse: 'Course',
    groupMembers: 'Group students',
    groupCreated: 'Group created',
    groupDeleted: 'Group deleted',
    deleteGroup: 'Delete group',
    deleteGroupConfirm: 'Delete this group? Students stay in the system.',
    chooseMembers: 'Choose students for the group',
    studentsInGroup: 'Students in group',
    noGroupStudents: 'No students in this group yet',
    profile: 'Profile',
    empty: 'No teachers yet',
    saved: 'Teacher saved',
    assignmentsSaved: 'Assignments saved',
    deleted: 'Teacher deleted',
    active: 'Active',
    inactive: 'Inactive',
    vacation: 'On vacation',
    blocked: 'Blocked',
  },
};

type TextField = 'firstName' | 'lastName' | 'email';
const textFields: Array<{ key: TextField; getLabel: (labels: typeof texts.ru) => string; required: boolean; type?: string }> = [
  { key: 'firstName', getLabel: labels => labels.firstName, required: true },
  { key: 'lastName', getLabel: labels => labels.lastName, required: true },
  { key: 'email', getLabel: labels => labels.email, required: true, type: 'email' },
];

function formatDate(value: string | null, lang: Lang) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(lang === 'en' ? 'en-GB' : lang === 'ua' ? 'uk-UA' : 'ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function nameOf(teacher: TeacherDirectoryItem) {
  return `${teacher.firstName} ${teacher.lastName}`.trim() || teacher.email;
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export default function TeachersAdmin({ lang, students, onToast }: { lang: Lang; students: User[]; onToast: (msg: string, type?: 'success' | 'error') => void }) {
  const labels = texts[lang] || texts.ru;
  const [teachers, setTeachers] = useState<TeacherDirectoryItem[]>([]);
  const [groups, setGroups] = useState<StudentGroup[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<TeacherInput>(emptyForm);
  const [phoneCountry, setPhoneCountry] = useState('UA');
  const [studentSelection, setStudentSelection] = useState<string[]>([]);
  const [groupSelection, setGroupSelection] = useState<string[]>([]);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupLevel, setNewGroupLevel] = useState('');
  const [newGroupCourse, setNewGroupCourse] = useState('');
  const [newGroupStudents, setNewGroupStudents] = useState<string[]>([]);
  const [deleteGroupTarget, setDeleteGroupTarget] = useState<StudentGroup | null>(null);
  const [deleteTeacherTarget, setDeleteTeacherTarget] = useState<TeacherDirectoryItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TeacherStatus | 'all'>('all');
  const [activeTab, setActiveTab] = useState<'profile' | 'students' | 'groups'>('profile');
  const visibleTeachers = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return teachers.filter(teacher => (statusFilter === 'all' || teacher.status === statusFilter)
      && `${nameOf(teacher)} ${teacher.email}`.toLocaleLowerCase().includes(query));
  }, [teachers, search, statusFilter]);

  const selectedTeacher = useMemo(() => teachers.find(teacher => teacher.id === selectedId) || null, [teachers, selectedId]);
  const countryNames = useMemo(() => new Intl.DisplayNames([lang === 'ua' ? 'uk' : lang], { type: 'region' }), [lang]);
  const languageOptions = useMemo(() => [
    ...teachingLanguageOptions.map(option => ({ value: option.value, label: option[lang], flag: option.flag })),
    ...Array.from(new Set(teachers.flatMap(teacher => teacher.teachingLanguages)))
      .filter(value => !teachingLanguageOptions.some(option => option.value === value)).map(value => ({ value, label: value })),
  ], [lang, teachers]);
  const levelOptions = useMemo(() => Array.from(new Set([...teacherLevelOptions, ...teachers.flatMap(teacher => teacher.levels)]))
    .map(value => ({ value, label: value })), [teachers]);

  const refresh = useCallback(async () => {
    const data = await listTeacherDirectory(students);
    setTeachers(data.teachers);
    setGroups(data.groups);
    setLoadError(false);
  }, [students]);

  useEffect(() => {
    setLoading(true);
    refresh().catch(() => setLoadError(true)).finally(() => setLoading(false));
  }, [refresh]);

  useEffect(() => {
    setSelectedId(current => visibleTeachers.some(teacher => teacher.id === current) ? current : visibleTeachers[0]?.id || null);
  }, [visibleTeachers]);

  useEffect(() => { setActiveTab('profile'); }, [selectedId]);

  useEffect(() => {
    if (!selectedTeacher) {
      setStudentSelection([]);
      setGroupSelection([]);
      return;
    }
    setStudentSelection(selectedTeacher.assignedStudentIds);
    setGroupSelection(selectedTeacher.assignedGroupIds);
    setNewGroupName('');
    setNewGroupLevel('');
    setNewGroupCourse('');
    setNewGroupStudents([]);
  }, [selectedTeacher]);

  useEffect(() => {
    if (!showForm) return;
    const formElement = formRef.current?.closest('form');
    formElement?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    formElement?.querySelector('input')?.focus({ preventScroll: true });
  }, [showForm, editingId]);

  const startCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setPhoneCountry('UA');
    setShowForm(true);
  };

  const startEdit = (teacher: TeacherDirectoryItem) => {
    const phone = splitTeacherPhone(teacher.phone || '');
    setPhoneCountry(phone.country);
    setEditingId(teacher.id);
    setForm({
      firstName: teacher.firstName,
      lastName: teacher.lastName,
      email: teacher.email,
      phone: phone.number,
      avatarUrl: teacher.avatarUrl || '',
      teachingLanguages: teacher.teachingLanguages,
      levels: teacher.levels,
      description: teacher.description || '',
      adminNote: teacher.adminNote || '',
      status: teacher.status,
    });
    setShowForm(true);
  };

  const saveTeacher = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, phone: joinTeacherPhone(phoneCountry, form.phone || '') };
      const saved = editingId ? await updateTeacher(editingId, payload) : await createTeacher(payload);
      await refresh();
      setSearch('');
      setStatusFilter('all');
      setSelectedId(saved.id);
      setShowForm(false);
      onToast(`✅ ${labels.saved}`);
    } catch (error: unknown) {
      onToast(errorMessage(error, labels.saved), 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteTeacher = async () => {
    if (!deleteTeacherTarget) return;
    setSaving(true);
    try {
      await deleteTeacher(deleteTeacherTarget.id);
      setDeleteTeacherTarget(null);
      await refresh();
      onToast(`🗑️ ${labels.deleted}`);
    } catch (error: unknown) {
      onToast(errorMessage(error, labels.deleted), 'error');
    } finally {
      setSaving(false);
    }
  };

  const saveAssignments = async () => {
    if (!selectedTeacher) return;
    setSaving(true);
    try {
      await setTeacherStudents(selectedTeacher.id, studentSelection);
      await setTeacherGroups(selectedTeacher.id, groupSelection);
      await refresh();
      onToast(`✅ ${labels.assignmentsSaved}`);
    } catch (error: unknown) {
      onToast(errorMessage(error, labels.assignmentsSaved), 'error');
    } finally {
      setSaving(false);
    }
  };

  const createGroup = async () => {
    if (!selectedTeacher) return;
    if (!newGroupName.trim()) {
      onToast(labels.groupName, 'error');
      return;
    }
    if (!newGroupStudents.length) {
      onToast(labels.chooseMembers, 'error');
      return;
    }
    setSaving(true);
    try {
      const group = await createStudentGroupForAdmin({
        name: newGroupName,
        level: newGroupLevel,
        course: newGroupCourse,
        teacherId: selectedTeacher.id,
        studentIds: newGroupStudents,
      });
      setNewGroupName('');
      setNewGroupLevel('');
      setNewGroupCourse('');
      setNewGroupStudents([]);
      setGroupSelection(prev => Array.from(new Set([...prev, group.id])));
      await refresh();
      onToast(`✅ ${labels.groupCreated}`);
    } catch (error: unknown) {
      onToast(errorMessage(error, labels.groupCreated), 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteGroup = async () => {
    if (!deleteGroupTarget) return;
    setSaving(true);
    try {
      await deleteStudentGroupForAdmin(deleteGroupTarget.id);
      setGroupSelection(prev => prev.filter(id => id !== deleteGroupTarget.id));
      setDeleteGroupTarget(null);
      await refresh();
      onToast(`🗑️ ${labels.groupDeleted}`);
    } catch (error: unknown) {
      onToast(errorMessage(error, labels.groupDeleted), 'error');
    } finally {
      setSaving(false);
    }
  };

  const quickStatus = async (teacher: TeacherDirectoryItem, status: TeacherStatus) => {
    setSaving(true);
    try {
      await setTeacherStatus(teacher.id, status);
      await refresh();
      onToast(`✅ ${labels.saved}`);
    } catch (error: unknown) {
      onToast(errorMessage(error, labels.saved), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div key="teachers" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="admin-teachers">
      <AnimatePresence>
        {deleteTeacherTarget && (
          <ConfirmActionModal
            title={labels.delete}
            message={`${labels.delete}: ${nameOf(deleteTeacherTarget)}?`}
            confirmLabel={labels.delete}
            cancelLabel={labels.cancel}
            onConfirm={confirmDeleteTeacher}
            onCancel={() => setDeleteTeacherTarget(null)}
            busy={saving}
          />
        )}
        {deleteGroupTarget && (
          <ConfirmActionModal
            title={labels.deleteGroup}
            message={`${labels.deleteGroupConfirm} ${deleteGroupTarget.name}`}
            confirmLabel={labels.deleteGroup}
            cancelLabel={labels.cancel}
            onConfirm={confirmDeleteGroup}
            onCancel={() => setDeleteGroupTarget(null)}
            busy={saving}
          />
        )}
      </AnimatePresence>

      <div className="admin-teachers__toolbar">
        <label className="admin-teachers__search">
          <Search size={18} aria-hidden="true" />
          <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={`${labels.search}...`} aria-label={labels.search} />
          {search && <button type="button" onClick={() => setSearch('')} aria-label={labels.resetFilters}><X size={15} /></button>}
        </label>
        <div className="admin-teachers__filter-wrap">
          <Select value={statusFilter} onValueChange={value => setStatusFilter(value as TeacherStatus | 'all')}>
            <SelectTrigger className="admin-teachers__filter" aria-label={labels.status}><SelectValue /></SelectTrigger>
            <SelectContent className="admin-teachers__options">
              <SelectItem value="all">{labels.allStatuses}</SelectItem>
              {(['active', 'inactive', 'vacation', 'blocked'] as const).map(status => <SelectItem key={status} value={status}>{labels[status]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <button onClick={startCreate} className="admin-teachers__primary"><Plus size={17} aria-hidden="true" />{labels.add}</button>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.form onSubmit={saveTeacher} initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
            className="admin-teachers__form" aria-label={editingId ? labels.edit : labels.add}>
            <div ref={formRef} className="admin-teachers__form-heading">
              <button type="button" onClick={() => setShowForm(false)} aria-label={labels.closeForm}><X size={19} /></button>
            </div>
            <div className="admin-teachers__form-content">
              <h4 className="admin-teachers__form-section-title admin-teachers__form-section-title--contacts">{labels.contacts}</h4>
              <h4 className="admin-teachers__form-section-title admin-teachers__form-section-title--teaching">{labels.teaching}</h4>
              {textFields.map(field => (
                <label key={field.key} className={`admin-teachers__form-field admin-teachers__form-field--${field.key}`}>
                  <span>{field.getLabel(labels)}{field.required && <i aria-hidden="true"> *</i>}</span>
                  <input
                    value={form[field.key] || ''}
                    onChange={event => setForm(prev => ({ ...prev, [field.key]: event.target.value }))}
                    required={field.required}
                    type={field.type || 'text'}
                    autoComplete={field.key === 'firstName' ? 'given-name' : field.key === 'lastName' ? 'family-name' : 'email'}
                    className="input-magic"
                  />
                </label>
              ))}
              <div className="admin-teachers__form-field admin-teachers__form-field--phone">
                <label htmlFor="teacher-phone">{labels.phone}</label>
                <div className="admin-teachers__phone">
                  <Select value={phoneCountry} onValueChange={setPhoneCountry}>
                    <SelectTrigger className="admin-teachers__phone-code" aria-label={labels.countryCode}>
                      <span>{phoneCountries.find(country => country.value === phoneCountry)?.flag || '🌐'} <b>{phoneCountries.find(country => country.value === phoneCountry)?.code || '+'}</b></span>
                    </SelectTrigger>
                    <SelectContent className="admin-teachers__options admin-teachers__country-options">
                      {phoneCountries.map(country => <SelectItem key={country.value} value={country.value}>{country.flag} {countryNames.of(country.value)} <span className="admin-teachers__country-prefix">{country.code}</span></SelectItem>)}
                    </SelectContent>
                  </Select>
                  <input id="teacher-phone" type="tel" autoComplete="tel-national" value={form.phone || ''} placeholder={phoneCountry === 'international' ? '+…' : labels.number}
                    onChange={event => {
                      const value = event.target.value;
                      if (/^\s*(\+|00)/.test(value)) {
                        const parsed = splitTeacherPhone(value);
                        setPhoneCountry(parsed.country);
                        setForm(prev => ({ ...prev, phone: parsed.number }));
                      } else setForm(prev => ({ ...prev, phone: value }));
                    }} />
                </div>
              </div>
              <TeacherMultiSelect className="admin-teachers__form-field--languages" label={labels.languages} placeholder={labels.chooseLanguages} hint={labels.multiHint} removeLabel={labels.delete}
                options={languageOptions} value={form.teachingLanguages || []} onChange={teachingLanguages => setForm(prev => ({ ...prev, teachingLanguages }))} />
              <TeacherMultiSelect className="admin-teachers__form-field--levels" label={labels.levels} placeholder={labels.chooseLevels} hint={labels.multiHint} removeLabel={labels.delete}
                options={levelOptions} value={form.levels || []} onChange={levels => setForm(prev => ({ ...prev, levels }))} />
              <div className="admin-teachers__form-field admin-teachers__status-field">
                <span>{labels.status}</span>
                <Select value={form.status} onValueChange={value => setForm(prev => ({ ...prev, status: value as TeacherStatus }))}>
                  <SelectTrigger className="input-magic admin-teachers__form-status" aria-label={labels.status}><span className="admin-teachers__status" data-status={form.status}>{labels[form.status || 'active']}</span></SelectTrigger>
                  <SelectContent className="admin-teachers__options">
                    {(['active', 'inactive', 'vacation', 'blocked'] as const).map(status => <SelectItem key={status} value={status}>{labels[status]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <label className="admin-teachers__form-field admin-teachers__form-field--description">
                <span>{labels.description}</span>
                <textarea value={form.description || ''} onChange={event => setForm(prev => ({ ...prev, description: event.target.value }))} placeholder={labels.descriptionHint} className="input-magic" rows={3} />
              </label>
              <label className="admin-teachers__form-field admin-teachers__form-field--note">
                <span>{labels.note}</span>
                <textarea value={form.adminNote || ''} onChange={event => setForm(prev => ({ ...prev, adminNote: event.target.value }))} placeholder={labels.noteHint} className="input-magic" rows={3} />
              </label>
            </div>
            <div className="admin-teachers__form-actions">
              <span>{labels.requiredFields}</span>
              <button type="button" onClick={() => setShowForm(false)} className="admin-teachers__secondary">{labels.cancel}</button>
              <button type="submit" disabled={saving} className="admin-teachers__primary">{saving ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}{labels.save}</button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {loading ? (
        <div className="admin-teachers__empty" role="status"><Loader2 className="animate-spin" size={26} /><p>{labels.loading}</p></div>
      ) : loadError ? (
        <div className="admin-teachers__empty" role="alert"><p>{labels.loadError}</p><button className="admin-teachers__secondary" onClick={() => { setLoading(true); refresh().catch(() => setLoadError(true)).finally(() => setLoading(false)); }}>{labels.retry}</button></div>
      ) : teachers.length === 0 ? (
        <div className="admin-teachers__empty"><GraduationCap size={32} /><h3>{labels.empty}</h3><button className="admin-teachers__primary" onClick={startCreate}><Plus size={16} />{labels.add}</button></div>
      ) : (
      <div className="admin-teachers__layout">
        <nav className="admin-teachers__directory" aria-label={labels.profile}>
          <div className="admin-teachers__directory-meta"><span>{labels.profile}</span><span>{visibleTeachers.length} / {teachers.length}</span></div>
          <div className="admin-teachers__list">
            {visibleTeachers.map(teacher => (
              <button key={teacher.id} className="admin-teachers__teacher" onClick={() => setSelectedId(teacher.id)} aria-pressed={selectedId === teacher.id}>
                <span className="admin-teachers__identity">
                  <span className="admin-teachers__avatar"><UserPortrait src={teacher.avatarUrl} name={nameOf(teacher)} size="inherit" /></span>
                  <span className="admin-teachers__teacher-copy"><strong>{nameOf(teacher)}</strong><small>{teacher.email}</small></span>
                  <ChevronRight size={16} aria-hidden="true" />
                </span>
                <span className="admin-teachers__status" data-status={teacher.status}>{labels[teacher.status]}</span>
                <span className="admin-teachers__teacher-metrics"><span><Users size={13} />{labels.students}<b>{teacher.studentsCount}</b></span><span><GraduationCap size={14} />{labels.groups}<b>{teacher.groupsCount}</b></span></span>
              </button>
            ))}
            {!visibleTeachers.length && <div className="admin-teachers__list-empty">{labels.noMatches}</div>}
          </div>
        </nav>
        {!selectedTeacher ? (
          <div className="admin-teachers__empty"><Search size={28} /><h3>{labels.noMatches}</h3><p>{labels.searchHint}</p><button className="admin-teachers__secondary" onClick={() => { setSearch(''); setStatusFilter('all'); }}>{labels.resetFilters}</button></div>
        ) : (
          <section className="admin-teachers__profile" aria-label={nameOf(selectedTeacher)}>
            <header className="admin-teachers__profile-header">
              <div className="admin-teachers__identity">
                <span className="admin-teachers__avatar" data-large="true"><UserPortrait src={selectedTeacher.avatarUrl} name={nameOf(selectedTeacher)} size="inherit" /></span>
                <div className="admin-teachers__profile-name"><span className="admin-teachers__status" data-status={selectedTeacher.status}>{labels[selectedTeacher.status]}</span><h3>{nameOf(selectedTeacher)}</h3><p>{selectedTeacher.email}</p></div>
              </div>
              <div className="admin-teachers__actions">
                <button className="admin-teachers__secondary" onClick={() => startEdit(selectedTeacher)}><Edit3 size={15} />{labels.edit}</button>
                <button className="admin-teachers__icon" data-active={selectedTeacher.status === 'active'} disabled={saving} onClick={() => quickStatus(selectedTeacher, selectedTeacher.status === 'active' ? 'inactive' : 'active')} aria-label={selectedTeacher.status === 'active' ? labels.disable : labels.activate} title={selectedTeacher.status === 'active' ? labels.disable : labels.activate}><Power size={16} /></button>
                <button className="admin-teachers__icon admin-trash-button" data-danger="true" disabled={saving} onClick={() => setDeleteTeacherTarget(selectedTeacher)} aria-label={labels.delete} title={labels.delete}><Trash2 size={16} /></button>
              </div>
            </header>
            <dl className="admin-teachers__metrics">
              {[
                { label: labels.today, value: selectedTeacher.lessonsToday },
                { label: labels.week, value: selectedTeacher.lessonsWeek },
                { label: labels.lessons, value: selectedTeacher.totalLessons },
                { label: labels.attendance, value: `${selectedTeacher.averageAttendance}%` },
              ].map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}
            </dl>
            <div className="admin-teachers__tabs" role="tablist" aria-label={labels.profile}>
              {(['profile', 'students', 'groups'] as const).map(tab => <button key={tab} id={`teacher-tab-${tab}`} role="tab" aria-selected={activeTab === tab} aria-controls="teacher-panel" tabIndex={activeTab === tab ? 0 : -1} onKeyDown={event => {
                const tabs = ['profile', 'students', 'groups'] as const;
                const index = tabs.indexOf(tab);
                const next = event.key === 'ArrowRight' ? (index + 1) % 3 : event.key === 'ArrowLeft' ? (index + 2) % 3 : event.key === 'Home' ? 0 : event.key === 'End' ? 2 : null;
                if (next === null) return;
                event.preventDefault();
                setActiveTab(tabs[next]);
                document.getElementById(`teacher-tab-${tabs[next]}`)?.focus();
              }} onClick={() => setActiveTab(tab)}>{labels[tab]}{tab !== 'profile' && <span>{tab === 'students' ? studentSelection.length : groupSelection.length}</span>}</button>)}
            </div>
            <div className="admin-teachers__body" id="teacher-panel" role="tabpanel" aria-labelledby={`teacher-tab-${activeTab}`}>
              {activeTab === 'profile' && <>
                <dl className="admin-teachers__details">
                  {[
                    { label: labels.email, value: selectedTeacher.email, icon: Mail },
                    { label: labels.phone, value: selectedTeacher.phone || '—', icon: Phone },
                    { label: labels.languages, value: selectedTeacher.teachingLanguages.join(', ') || '—' },
                    { label: labels.levels, value: selectedTeacher.levels.join(', ') || '—' },
                    { label: labels.registered, value: formatDate(selectedTeacher.createdAt, lang) },
                    { label: labels.lastLogin, value: formatDate(selectedTeacher.lastLoginAt, lang) },
                  ].map(item => <div key={item.label}><dt>{item.icon && <item.icon size={14} aria-hidden="true" />}{item.label}</dt><dd>{item.value}</dd></div>)}
                </dl>
                {selectedTeacher.description && <section className="admin-teachers__note"><h4>{labels.description}</h4><p>{selectedTeacher.description}</p></section>}
                {selectedTeacher.adminNote && <section className="admin-teachers__note"><h4>{labels.note}</h4><p>{selectedTeacher.adminNote}</p></section>}
              </>}
              <section className="admin-teachers__assignment admin-teachers__assignment--students" hidden={activeTab !== 'students'}>
                <h4 className="font-display font-bold text-purple-700 mb-3">{labels.assignedStudents}</h4>
                {!students.length && <p className="admin-teachers__list-empty">{labels.noStudents}</p>}
                <div className="admin-teachers__student-choices">
                  {students.map(student => (
                    <label key={student.id} className="admin-teachers__student-choice">
                      <input
                        type="checkbox"
                        checked={studentSelection.includes(student.id)}
                        onChange={event => setStudentSelection(prev => event.target.checked ? [...prev, student.id] : prev.filter(id => id !== student.id))}
                        className="admin-teachers__round-check"
                      />
                      <span className="truncate">{student.name}</span>
                    </label>
                  ))}
                </div>
              </section>
              <section className="admin-teachers__assignment" hidden={activeTab !== 'groups'}>
                <h4 className="font-display font-bold text-purple-700 mb-3">{labels.assignedGroups}</h4>
                <details className="admin-teachers__new-group">
                  <summary><Plus size={16} />{labels.createGroup}<ChevronRight size={16} /></summary>
                  <div className="admin-teachers__group-form">
                    <label className="admin-teachers__group-field">
                      <span>{labels.groupName}</span>
                      <input value={newGroupName} onChange={event => setNewGroupName(event.target.value)}
                        aria-label={labels.groupName} className="input-magic" />
                    </label>
                    <div className="admin-teachers__group-fields">
                      <label className="admin-teachers__group-field">
                        <span>{labels.groupLevel}</span>
                        <input value={newGroupLevel} onChange={event => setNewGroupLevel(event.target.value)}
                          aria-label={labels.groupLevel} className="input-magic" />
                      </label>
                      <label className="admin-teachers__group-field">
                        <span>{labels.groupCourse}</span>
                        <input value={newGroupCourse} onChange={event => setNewGroupCourse(event.target.value)}
                          aria-label={labels.groupCourse} className="input-magic" />
                      </label>
                    </div>
                    <fieldset className="admin-teachers__group-students">
                      <legend>{labels.groupMembers}</legend>
                      <div className="admin-teachers__student-choices">
                        {students.map(student => (
                          <label key={student.id} className="admin-teachers__student-choice">
                            <input type="checkbox" checked={newGroupStudents.includes(student.id)}
                              onChange={event => setNewGroupStudents(prev => event.target.checked ? [...prev, student.id] : prev.filter(id => id !== student.id))}
                              className="admin-teachers__round-check" />
                            <span className="truncate">{student.name}</span>
                          </label>
                        ))}
                        {!students.length && <p className="admin-teachers__list-empty">{labels.noStudents}</p>}
                      </div>
                    </fieldset>
                    <div className="admin-teachers__group-form-actions">
                      <button type="button" onClick={createGroup} disabled={saving} className="admin-teachers__primary">
                        {saving ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
                        {labels.createGroup}
                      </button>
                    </div>
                  </div>
                </details>
                <div className="space-y-2">
                  {!groups.length && <p className="admin-teachers__list-empty">{labels.noGroups}</p>}
                  {groups.map(group => {
                    const groupStudents = students.filter(student => group.studentIds.includes(student.id));
                    const checked = groupSelection.includes(group.id);
                    return (
                      <div key={group.id} className="admin-teachers__group-card" data-selected={checked}>
                        <div className="admin-teachers__group-row">
                          <label className="admin-teachers__group-toggle">
                            <input type="checkbox" checked={checked}
                              onChange={event => setGroupSelection(prev => event.target.checked ? [...prev, group.id] : prev.filter(id => id !== group.id))}
                              className="admin-teachers__round-check" />
                            <span className="admin-teachers__group-copy">
                              <strong>{group.name}</strong>
                              <small>{labels.studentsInGroup}: {groupStudents.length}</small>
                            </span>
                          </label>
                          <button type="button" onClick={() => setDeleteGroupTarget(group)}
                            className="admin-teachers__icon admin-teachers__group-delete admin-trash-button admin-trash-button--glass" data-danger="true"
                            title={labels.deleteGroup} aria-label={labels.deleteGroup}>
                            <Trash2 size={16} aria-hidden="true" />
                          </button>
                        </div>
                        <div className="admin-teachers__group-members">
                          {groupStudents.length === 0 ? <span>{labels.noGroupStudents}</span> : groupStudents.map(student => (
                            <span key={student.id}>{student.name}</span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

            </div>
            {activeTab !== 'profile' && <footer className="admin-teachers__save"><span>{(studentSelection.slice().sort().join() !== selectedTeacher.assignedStudentIds.slice().sort().join() || groupSelection.slice().sort().join() !== selectedTeacher.assignedGroupIds.slice().sort().join()) ? labels.unsaved : ''}</span><button onClick={saveAssignments} disabled={saving} className="admin-teachers__primary">{saving ? '...' : labels.save}</button></footer>}
          </section>
        )}
      </div>
      )}
    </motion.div>
  );
}
