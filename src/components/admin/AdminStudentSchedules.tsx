import '@/components/admin/AdminTrashButton.css';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { AnimatePresence } from 'framer-motion';
import { CalendarDays, Check, CheckCircle2, ChevronDown, ChevronRight, Clock3, Loader2, Plus, Trash2, Users } from 'lucide-react';
import ConfirmActionModal from '@/components/ConfirmActionModal';
import { DatePicker } from '@/components/ui/date-picker';
import { ConferenceTime } from '@/components/meet-management/ConferenceFields';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { friendlyActionError, type User } from '@/lib/auth';
import { t, type Lang } from '@/lib/i18n';
import { deleteScheduleSlot, loadStudentSchedule, saveStudentSchedule, setSlotConducted, type ScheduleSlot } from '@/lib/schedule';
import { scheduleDate, scheduleLocale, scheduleTime } from '@/lib/studentSchedule';
import { adminScheduleCopy, adminWeekday, weekdays } from './adminScheduleCopy';

export default function AdminStudentSchedules({ lang, users, query, renderAvatar, onToast, revision, onChange }: {
  lang: Lang;
  users: User[];
  query: string;
  renderAvatar: (user: User) => ReactNode;
  onToast: (message: string, type?: 'success' | 'error') => void;
  revision: number;
  onChange: () => void;
}) {
  const copy = adminScheduleCopy[lang];
  const dateLabel = lang === 'en' ? 'Date' : 'Дата';
  const [selectedId, setSelectedId] = useState('');
  const [loaded, setLoaded] = useState<{ id: string; slots: ScheduleSlot[] }>();
  const [edits, setEdits] = useState<Record<string, ScheduleSlot[]>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'save' | 'delete' | 'conducted' | null>(null);
  const [reload, setReload] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<ScheduleSlot>();
  const editorRef = useRef<HTMLElement>(null);
  const selected = users.find(user => user.id === selectedId);
  const search = query.trim().toLocaleLowerCase();
  const matches = users.filter(user => `${user.name} ${user.email}`.toLocaleLowerCase().includes(search));
  const persistedSlots = loaded?.id === selectedId ? loaded.slots : undefined;
  const draft = edits[selectedId];
  const draftById = new Map(draft?.map(slot => [slot.id, slot]));
  const persistedIds = new Set(persistedSlots?.map(slot => slot.id));
  const slots = [...(persistedSlots || []).map(slot => draftById.get(slot.id) || slot), ...(draft || []).filter(slot => !persistedIds.has(slot.id))];
  const upcoming = slots.filter(slot => !slot.isConducted);
  const conducted = slots.filter(slot => slot.isConducted);

  useEffect(() => {
    if (!selectedId || !selected) return;
    let active = true;
    loadStudentSchedule(selectedId, { force: true, throwOnError: true })
      .then(slots => { if (active) { setLoaded({ id: selectedId, slots }); setError(''); } })
      .catch(error => { if (active) setError(friendlyActionError(error)); });
    return () => { active = false; };
  }, [selectedId, selected, revision, reload]);

  const selectStudent = (id: string) => {
    setSelectedId(id);
    setError('');
    if (window.matchMedia('(max-width: 760px)').matches) {
      window.requestAnimationFrame(() => editorRef.current?.scrollIntoView({ block: 'start' }));
    }
  };

  const updateDraft = (slot: ScheduleSlot) => {
    setEdits(current => ({
      ...current,
      [selectedId]: [...(current[selectedId] || []).filter(item => item.id !== slot.id), slot],
    }));
  };
  const removeDraft = (id: string) => {
    setEdits(current => ({ ...current, [selectedId]: (current[selectedId] || []).filter(item => item.id !== id) }));
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !draft?.length || !persistedSlots) return;
    setBusy('save');
    setError('');
    try {
      const saved = await saveStudentSchedule(selectedId, slots, new Set(draft.map(slot => slot.id)));
      setLoaded({ id: selectedId, slots: saved });
      setEdits(current => ({ ...current, [selectedId]: [] }));
      onChange();
      onToast(t(lang, 'admin_schedule_saved'));
    } catch (error) {
      setError(friendlyActionError(error));
    } finally {
      setBusy(null);
    }
  };

  const toggleConducted = async (slot: ScheduleSlot) => {
    const next = { ...slot, isConducted: !slot.isConducted };
    if (!persistedIds.has(slot.id)) {
      updateDraft(next);
      return;
    }
    setBusy('conducted');
    setError('');
    try {
      await setSlotConducted(slot.id, next.isConducted, selectedId);
      setLoaded(current => current && ({ ...current, slots: current.slots.map(item => item.id === slot.id ? { ...item, isConducted: next.isConducted } : item) }));
      if (draftById.has(slot.id)) updateDraft(next);
      onChange();
    } catch (error) {
      setError(friendlyActionError(error));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!deleteTarget || busy) return;
    setBusy('delete');
    setError('');
    try {
      await deleteScheduleSlot(deleteTarget.id, selectedId);
      removeDraft(deleteTarget.id);
      setLoaded(current => current && ({ ...current, slots: current.slots.filter(slot => slot.id !== deleteTarget.id) }));
      setDeleteTarget(undefined);
      onChange();
      onToast(copy.deleted);
    } catch (error) {
      setDeleteTarget(undefined);
      setError(friendlyActionError(error));
    } finally {
      setBusy(null);
    }
  };

  const renderSlot = (slot: ScheduleSlot) => {
    const fieldsDisabled = !!busy || slot.isConducted;
    const date = scheduleDate(slot.date)?.toLocaleDateString(scheduleLocale(lang), { dateStyle: 'medium' });
    if (slot.groupId) {
      return <li key={slot.id} className="admin-schedule-group-slot">
        <CalendarDays size={18} aria-hidden="true" />
        <div><strong>{slot.topic || t(lang, 'admin_topic')}</strong><small>{date || adminWeekday(slot.day, lang)} · {scheduleTime(slot.time)}{slot.teacherName && ` · ${slot.teacherName}`}</small></div>
        <span className="admin-schedule-format">{copy.group}</span>
      </li>;
    }
    return (
      <li key={slot.id} className="admin-schedule-slot">
        <div className="admin-schedule-field">
          <label htmlFor={`student-schedule-day-${slot.id}`}>{date ? dateLabel : t(lang, 'admin_day')}</label>
          {date ? (
            <DatePicker id={`student-schedule-day-${slot.id}`} label={dateLabel} value={slot.date || ''} lang={lang} compact clearable={false} disabled={fieldsDisabled}
              className="admin-schedule-input admin-schedule-picker-trigger" popoverClassName="admin-schedule admin-schedule-picker-popup"
              onChange={value => {
                const selectedDate = scheduleDate(value);
                if (selectedDate) updateDraft({ ...slot, date: value, day: weekdays[(selectedDate.getDay() + 6) % 7] });
              }} />
          ) : (
            <Select value={slot.day} disabled={fieldsDisabled} onValueChange={day => updateDraft({ ...slot, day })}>
              <SelectTrigger id={`student-schedule-day-${slot.id}`} aria-label={t(lang, 'admin_day')} className="admin-schedule-input"><SelectValue /></SelectTrigger>
              <SelectContent smoothScroll className="admin-schedule-options admin-schedule-dialog-options" position="popper" sideOffset={5}>
                {!weekdays.includes(slot.day) && <SelectItem value={slot.day}>{adminWeekday(slot.day, lang)}</SelectItem>}
                {weekdays.map(day => <SelectItem key={day} value={day}>{adminWeekday(day, lang)}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </div>
        <div className="admin-schedule-field">
          <label htmlFor={`student-schedule-time-${slot.id}`}>{t(lang, 'admin_time')}</label>
          <ConferenceTime id={`student-schedule-time-${slot.id}`} label={t(lang, 'admin_time')} value={slot.time} lang={lang} disabled={fieldsDisabled}
            onChange={time => updateDraft({ ...slot, time })} triggerClassName="admin-schedule-input admin-schedule-picker-trigger"
            popoverClassName="admin-schedule admin-schedule-picker-popup" optionsClassName="admin-schedule-options admin-schedule-time-options" />
        </div>
        <label className="admin-schedule-field admin-schedule-slot-topic">{t(lang, 'admin_topic')}
          <input className="admin-schedule-input" value={slot.topic} disabled={fieldsDisabled} onChange={event => updateDraft({ ...slot, topic: event.target.value })} placeholder="Colors & Shapes" />
        </label>
        <div className="admin-schedule-slot-actions">
          <label className="admin-schedule-slot-check" title={t(lang, 'sched_conducted_label')}>
            <input className="admin-schedule-checkbox" type="checkbox" checked={slot.isConducted} disabled={slot.status === 'completed'}
              aria-label={t(lang, 'sched_conducted_label')} onChange={() => void toggleConducted(slot)} />
            <Check size={14} strokeWidth={3} aria-hidden="true" />
          </label>
          <button type="button" className="admin-schedule-icon-button admin-schedule-danger admin-trash-button" aria-label={t(lang, 'admin_remove')} title={t(lang, 'admin_remove')}
            onClick={() => persistedIds.has(slot.id) ? setDeleteTarget(slot) : removeDraft(slot.id)}><Trash2 size={16} /></button>
        </div>
      </li>
    );
  };

  return (
    <div className="admin-schedule-students">
      <section className="admin-schedule-panel admin-schedule-directory" aria-label={copy.students}>
        <header className="admin-schedule-title">
          <span className="admin-schedule-icon"><Users size={19} aria-hidden="true" /></span><h3>{copy.students}</h3><span className="admin-schedule-count">{matches.length}</span>
        </header>
        <ul className="admin-schedule-student-list">
          {matches.map(user => <li key={user.id}>
            <button type="button" disabled={!!busy} aria-pressed={selectedId === user.id} onClick={() => selectStudent(user.id)}>
              {renderAvatar(user)}<span className="admin-schedule-student-copy"><strong>{user.name}</strong><small>{user.email}</small></span><ChevronRight size={17} aria-hidden="true" />
            </button>
          </li>)}
        </ul>
        {!matches.length && <p className="admin-schedule-empty">{copy.noMatches}</p>}
      </section>
      <section ref={editorRef} className="admin-schedule-panel admin-schedule-editor" aria-label={t(lang, 'admin_schedule_title').replace('📅 ', '')}>
        {!selected ? <div className="admin-schedule-empty admin-schedule-prompt">
          <p>{copy.pickStudent}</p>
        </div> : <>
          <header className="admin-schedule-panel-heading">
            <div className="admin-schedule-title">{renderAvatar(selected)}<h3>{selected.name}</h3>
              {persistedSlots && <span className="admin-schedule-count">{slots.length}</span>}
            </div>
            {persistedSlots && <button type="button" className="admin-schedule-button admin-schedule-add-slot" disabled={!!busy}
              onClick={() => updateDraft({ id: crypto.randomUUID(), day: 'Monday', time: '15:00', topic: '', isConducted: false })}>
              <Plus size={17} />{t(lang, 'admin_add_slot').replace(/^\+ /, '')}
            </button>}
          </header>
          {error && <div className="admin-schedule-error" role="alert">{error}{!persistedSlots && <button type="button" className="admin-schedule-button" onClick={() => { setError(''); setReload(value => value + 1); }}>{copy.retry}</button>}</div>}
          {!persistedSlots && !error && <p className="admin-schedule-empty" role="status">{copy.loading}</p>}
          {persistedSlots && <form onSubmit={save}>
            <fieldset disabled={!!busy} className="admin-schedule-slot-editor">
              <h4><Clock3 size={17} aria-hidden="true" />{t(lang, 'sched_upcoming')} <span className="admin-schedule-count">{upcoming.length}</span></h4>
              {upcoming.length ? <ul>{upcoming.map(renderSlot)}</ul> : <p className="admin-schedule-empty">{t(lang, 'admin_no_slots')}</p>}
              {conducted.length > 0 && <details>
                <summary><CheckCircle2 size={17} aria-hidden="true" />{t(lang, 'sched_conducted')} <span className="admin-schedule-count">{conducted.length}</span><ChevronDown size={17} aria-hidden="true" /></summary>
                <ul>{conducted.map(renderSlot)}</ul>
              </details>}
            </fieldset>
            <footer className="admin-schedule-editor-footer">
              {Boolean(draft?.length) && <button type="button" className="admin-schedule-button" disabled={!!busy} onClick={() => setEdits(current => ({ ...current, [selectedId]: [] }))}>{t(lang, 'admin_cancel')}</button>}
              <button type="submit" className="admin-schedule-button admin-schedule-primary" disabled={!!busy || !draft?.length}>
                {busy === 'save' ? <Loader2 size={17} className="animate-spin" /> : <CheckCircle2 size={17} />}{t(lang, 'admin_save_schedule')}
              </button>
            </footer>
          </form>}
        </>}
      </section>
      <AnimatePresence>
        {deleteTarget && <ConfirmActionModal title={t(lang, 'admin_remove')} message={`${deleteTarget.topic || t(lang, 'admin_topic')} · ${scheduleTime(deleteTarget.time)}`}
          confirmLabel={t(lang, 'admin_remove')} cancelLabel={t(lang, 'admin_cancel')} onConfirm={() => void remove()} onCancel={() => setDeleteTarget(undefined)} busy={busy === 'delete'} />}
      </AnimatePresence>
    </div>
  );
}
