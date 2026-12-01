import { UserPortrait } from '@/components/UserPortrait';
import { useRef, useState } from 'react';
import { CalendarDays, CheckCircle2, ChevronRight, Clock3, Copy, Eye, MoreHorizontal, Pencil, Play, Plus, Search, Users, XCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { conferenceError } from '@/lib/conferences';
import ClassroomPreview from '@/components/meet/ClassroomPreview';
import OnlineClassDetailsHero from '@/components/meet/OnlineClassDetailsHero';
import OnlineClassLessonCard from '@/components/meet/OnlineClassLessonCard';
import { localizeTeacherName } from '@/lib/teacherNames';
import type { Lang } from '@/lib/i18n';
import ConferenceForm from './ConferenceForm';
import { managerCopy } from './copy';
import { canManageConference, conferenceLink, isEditable, transitionConference, type Conference, type ConferenceDraft, type ConferenceStatus, type ManagerRole, type Person } from './model';
import './management.css';
import './teacher-management.css';
import './teacher-classroom.css';
import './admin-conferences.css';

type Props = { lang: Lang; role: ManagerRole; teacherId?: string; teachers: Person[]; students: Person[]; conferences: Conference[]; onChange?: (rows: Conference[]) => void;
  remote?: { save: (draft: ConferenceDraft, initial?: Conference | null) => Promise<string>; transition: (row: Conference, status: ConferenceStatus) => Promise<void>; refresh: () => Promise<void> };
  loading?: boolean; error?: string };
export default function ConferenceManager({ lang, role, teacherId='', teachers, students, conferences, onChange, remote, loading=false, error }: Props) {
  const c=managerCopy[lang];
  const teacherView=role==='teacher';
  const busyRef=useRef(false);
  const [busy,setBusy]=useState(false);
  const editable=(row:Conference)=>remote ? row.status==='scheduled' : isEditable(row);
  const [filter,setFilter]=useState('all');
  const [search,setSearch]=useState('');
  const [form,setForm]=useState<{initial:Conference|null}|null>(null);
  const [detailsId,setDetailsId]=useState<string|null>(null);
  const [confirmation,setConfirmation]=useState<{id:string;status:'cancelled'|'completed'}|null>(null);
  const [roomId,setRoomId]=useState<string|null>(null);
  const [notice,setNotice]=useState('');
  const rows=conferences.filter(row=>canManageConference(row,role,teacherId));
  const details=rows.find(row=>row.id===detailsId);
  const room=rows.find(row=>row.id===roomId && row.status==='active');
  const teacherName=(id:string)=>localizeTeacherName(teachers.find(person=>person.id===id)?.name || conferences.find(row=>row.teacherId===id)?.teacherName || '',lang) || '—';
  const teacherAvatar=(id:string)=>teachers.find(person=>person.id===id)?.avatarUrl || conferences.find(row=>row.teacherId===id)?.teacherAvatarUrl;
  const studentAvatar=(id:string)=>students.find(person=>person.id===id)?.avatarId || details?.studentAvatars?.[id];
  const studentName=(id:string,row?:Conference)=>students.find(person=>person.id===id)?.name || row?.studentNames?.[id] || details?.studentNames?.[id] || '—';
  const query=teacherView?'':search.trim().toLocaleLowerCase();
  const visible=rows.filter(row=>(filter==='all' ? !teacherView || !['completed','cancelled'].includes(row.status) : filter==='history' ? ['completed','cancelled'].includes(row.status) : row.status===filter) && `${row.title} ${teacherName(row.teacherId)}`.toLocaleLowerCase().includes(query));
  const next=rows.find(row=>row.status==='active') || rows.filter(row=>row.status==='scheduled').sort((a,b)=>`${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`))[0];
  const status=(row:Conference)=><span className={`conf-badge conf-${row.status}`}><span />{c[row.status]}</span>;
  const dateText=(row:Conference)=>new Date(`${row.date}T12:00:00`).toLocaleDateString(lang==='ua'?'uk-UA':lang,{day:'numeric',month:'long',year:'numeric'});
  const meta=(row: Conference) => (
    <div className="meet-meta">
      <span><CalendarDays size={18} />{dateText(row)}, {row.time}</span>
      <span><Clock3 size={18} />{row.duration} {c.minutes}</span>
      {!teacherView && <span><UserPortrait name={teacherName(row.teacherId)} src={teacherAvatar(row.teacherId)} size={27} />{teacherName(row.teacherId)}</span>}
      <span><Users size={18} />{teacherView ? `${c.students}: ${row.studentIds.map(id=>studentName(id,row)).join(', ') || '—'}` : `${row.studentIds.length} / ${row.type==='individual'?1:4} · ${c[row.type]}`}</span>
    </div>
  );
  const lessonStatus=(row:Conference)=><span className={`meet-status meet-status-${row.status==='active'?'ready':row.status==='scheduled'?'planned':row.status}`}>{c[row.status]}</span>;
  const updateStatus=async(id:string,target:ConferenceStatus)=>{
    if(busyRef.current)return false;
    const row=conferences.find(item=>item.id===id);if(!row)return false;
    busyRef.current=true;setBusy(true);
    try {
      if(remote){await remote.transition(row,target);await remote.refresh();}
      else onChange?.(conferences.map(item=>item.id===id?transitionConference(item,target,role,teacherId):item));
      setNotice(target==='cancelled'?'Конференцію скасовано.':target==='completed'?'Конференцію завершено.':'Конференцію розпочато.');
      return true;
    }catch(e){setNotice(conferenceError(e));await remote?.refresh();return false;}
    finally{busyRef.current=false;setBusy(false);}
  };
  const copy=async(row:Conference,code=false)=>{
    try { await navigator.clipboard.writeText(code ? row.code : conferenceLink(row)); setNotice(remote ? (code ? c.codeCopied : c.linkCopied) : c.copied); }
    catch { setNotice(c.copyFailed); setDetailsId(row.id); }
  };
  const edit=(row:Conference)=>{if(!editable(row))return;setDetailsId(null);setForm({initial:row});};
  const save=async(draft:ConferenceDraft)=>{
    if(remote){
      const id=await remote.save(draft,form?.initial);
      setForm(null);setDetailsId(id);setNotice(form?.initial?'Зміни збережено.':'Конференцію успішно створено!');setFilter('all');setSearch('');
      await remote.refresh();return;
    }
    if(form?.initial){
      const current=conferences.find(row=>row.id===form.initial?.id);
      if(!current || !isEditable(current) || !canManageConference(current,role,teacherId))return;
      onChange?.(conferences.map(row=>row.id===current.id?{...row,...draft}:row));setDetailsId(current.id);setNotice(c.saved);
    } else {
      const id=crypto.randomUUID();
      const created:Conference={...draft,id,code:`DEMO-${id.slice(0,8).toUpperCase()}`,status:'scheduled'};
      onChange?.([...conferences,created]);setDetailsId(id);setNotice(c.created);setFilter('all');setSearch('');
    }
    setForm(null);
  };
  const start=async(row:Conference)=>{
    if(!canManageConference(row,role,teacherId)||!isEditable(row))return;
    if(row.status==='scheduled' && !(await updateStatus(row.id,'active')))return;
    if(remote){window.location.assign(conferenceLink(row));return;}
    setDetailsId(null);setRoomId(row.id);
  };
  const primaryAction=(row:Conference)=>isEditable(row) && (remote || teacherView || row.status==='active')
    ? <button disabled={busy} className="meet-button meet-lesson-action trial-booking-start-button shop-button-static-gradient" type="button" onClick={()=>void start(row)}><Play size={16}/>{row.status==='active'?c.join:c.start}<ChevronRight size={20}/></button>
    : <button className="meet-button meet-lesson-action meet-secondary" type="button" onClick={()=>setDetailsId(row.id)}>{isEditable(row)?c.view:c.details}<ChevronRight size={20}/></button>;
  const createButton = (
    <button className="meet-button meet-teacher-create trial-booking-start-button shop-button-static-gradient" type="button" disabled={loading || busy || !!error} onClick={()=>setForm({initial:null})}>
      <Plus size={19}/>{c.create}
    </button>
  );
  const extraActions=(row:Conference)=><DropdownMenu><DropdownMenuTrigger asChild><button type="button" className="conf-more" aria-label={`${c.more}: ${row.title}`}><MoreHorizontal size={21}/></button></DropdownMenuTrigger><DropdownMenuContent align="end" sideOffset={8} collisionPadding={16} className="conf-ui conf-menu">
    <DropdownMenuItem onSelect={()=>setDetailsId(row.id)}><Eye size={16}/>{c.view}</DropdownMenuItem>
    {editable(row)&&<DropdownMenuItem onSelect={()=>edit(row)}><Pencil size={15}/>{c.edit}</DropdownMenuItem>}
    <DropdownMenuItem onSelect={()=>void copy(row)}><Copy size={15}/>{c.copy}</DropdownMenuItem>
    {isEditable(row) && <DropdownMenuSeparator className="conf-menu-separator"/>}
    {(remote||role==='admin')&&isEditable(row)&&<DropdownMenuItem className="conf-menu-danger" onSelect={()=>{setNotice('');setConfirmation({id:row.id,status:'cancelled'});}}><XCircle size={15}/>{c.cancel}</DropdownMenuItem>}
    {(remote||role==='teacher')&&row.status==='active'&&<DropdownMenuItem onSelect={()=>{setNotice('');setConfirmation({id:row.id,status:'completed'});}}><CheckCircle2 size={15}/>{c.end}</DropdownMenuItem>}
  </DropdownMenuContent></DropdownMenu>;
  const tabs=role==='admin'?[['all',c.all],['scheduled',c.scheduledPlural],['active',c.activePlural],['completed',c.completedPlural],['cancelled',c.cancelledPlural]]:[['all',c.mine],['scheduled',c.scheduledPlural],['history',c.history]];
  return <section className={teacherView ? 'meet-section meet-teacher-manager' : 'meet-section meet-teacher-manager conf-ui admin-conferences'} aria-label={teacherView ? c.teacherTitle : c.title}>
    {!remote&&<p className="meet-demo-note"><strong>{c.demo}.</strong> {c.demoHint}</p>}
    {loading&&<p role="status" className="conf-notice">Завантаження конференцій…</p>}
    {error&&<p role="alert" className="conf-error">{error} <button type="button" className="conf-button conf-secondary" onClick={()=>void remote?.refresh()}>Оновити</button></p>}
    {notice&&<p role="status" className="conf-notice">{notice}</p>}
    {teacherView && !loading && !error && <OnlineClassLessonCard nextLabel={c.next} title={next?.title||c.noNext} meta={next?meta(next):<p className="meet-muted">{c.emptyHint}</p>} action={next&&primaryAction(next)} />}
    <Tabs value={filter} onValueChange={setFilter} className="meet-tabs">
      <div className="meet-teacher-toolbar">
        <div className="meet-tabs-scroll">
          <TabsList aria-label={c.nav} className="meet-tab-list">
            {tabs.map(([value,label])=><TabsTrigger key={value} value={value} className="meet-tab">{label}</TabsTrigger>)}
          </TabsList>
        </div>
        {!teacherView && <label className="conf-search"><Search size={18} aria-hidden="true"/><input type="search" aria-label={c.search} placeholder={c.search} value={search} onChange={event=>setSearch(event.target.value)}/></label>}
        {createButton}
      </div>
      <TabsContent value={filter} className="meet-list" aria-live="polite" aria-busy={loading}>
        {visible.map(row=>(
          <OnlineClassLessonCard key={row.id} title={row.title} status={lessonStatus(row)} meta={meta(row)}
            action={<div className="meet-teacher-actions">{primaryAction(row)}{extraActions(row)}</div>} />
        ))}
        {!visible.length && !loading && !error && (
          <div className="meet-empty"><span className="meet-empty-icon"><img src="/dashboard/meet/camera.png" alt="" className="h-full w-full object-contain"/></span>
            <h3>{rows.length?c.noResults:c.empty}</h3><p>{rows.length?c.noResultsHint:c.emptyHint}</p>
          </div>
        )}
      </TabsContent>
    </Tabs>
    {form&&<ConferenceForm lang={lang} role={role} teacherId={teacherId} teachers={teachers} students={students} initial={form.initial} live={!!remote} onConflict={()=>void remote?.refresh()} onClose={()=>setForm(null)} onSave={save}/>}
    <Dialog open={!!details} onOpenChange={open=>{if(!open)setDetailsId(null);}}>
      <DialogContent className="conf-ui meet-dialog conf-teacher-dialog" overlayClassName="meet-details-overlay">
        <div className="conf-teacher-details-scroll">
          <OnlineClassDetailsHero title={c.lessonDetails} subtitle={teacherView ? c.teacherSubtitle : c.subtitle} />
          {details&&<div className="meet-details-body">
            <div className="meet-details-summary">{status(details)}<DialogTitle>{details.title}</DialogTitle>{['completed','cancelled'].includes(details.status)&&<p className="conf-help">{c.readOnly}</p>}</div>
            <dl className="meet-details-grid">
              <div className="meet-details-field meet-details-date"><span className="meet-details-icon" aria-hidden="true"><CalendarDays size={23}/></span><div><dt>{c.date} · {c.time}</dt><dd>{dateText(details)}<span className="meet-details-time">{details.time}</span></dd></div></div>
              <div className="meet-details-field"><span className="meet-details-icon" aria-hidden="true"><Clock3 size={23}/></span><div><dt>{c.duration}</dt><dd>{details.duration} {c.minutes}</dd></div></div>
              <div className="meet-details-field meet-details-teacher"><UserPortrait name={teacherName(details.teacherId)} src={teacherAvatar(details.teacherId)} size={46} /><div><dt>{c.teacher}</dt><dd>{teacherName(details.teacherId)}</dd></div></div>
            </dl>
            <section className="conf-teacher-participants"><div className="conf-section-heading"><h3>{c.participants}<span>{details.studentIds.length+1}</span></h3><span className="conf-badge conf-scheduled">{c[details.type]}</span></div>
              <div className="conf-participant-grid"><div className="conf-participant"><UserPortrait name={teacherName(details.teacherId)} src={teacherAvatar(details.teacherId)} size={36} /><div><strong>{teacherName(details.teacherId)}</strong><small>{c.teacher}</small></div></div>{details.studentIds.map(id=><div className="conf-participant" key={id}><UserPortrait name={studentName(id)} avatarId={studentAvatar(id)} size={36} /><strong>{studentName(id)}</strong></div>)}</div>
            </section>
            {details.description&&<p className="conf-description conf-teacher-description">{details.description}</p>}
            <div className="conf-link-box conf-teacher-link-box">
              <label>{c.code}<span className="conf-copy-field"><input readOnly value={details.code}/><button className="conf-copy-icon" type="button" aria-label={c.copyCode} onClick={()=>void copy(details,true)}><Copy size={18}/></button></span></label>
              <label>{c.conferenceLink}<span className="conf-copy-field"><input readOnly value={conferenceLink(details)} onFocus={e=>e.target.select()}/><button className="conf-copy-icon" type="button" aria-label={c.copy} onClick={()=>void copy(details)}><Copy size={18}/></button></span></label>
              {notice&&<p role="status" className="conf-help">{notice}</p>}
            </div>
          </div>}
        </div>
        <div className="conf-teacher-footer">{details&&<>
          {editable(details)&&<button className="conf-button conf-secondary" type="button" onClick={()=>edit(details)}><Pencil size={16}/>{c.edit}</button>}
          {isEditable(details) && (!teacherView || details.status !== 'active') &&
            <button className="conf-button conf-danger" type="button" onClick={()=>{setDetailsId(null);setNotice('');setConfirmation({id:details.id,status:'cancelled'});}}>{c.cancel}</button>}
          {details.status === 'active' && (remote || teacherView) &&
            <button className="conf-button conf-danger" type="button" onClick={()=>{setDetailsId(null);setNotice('');setConfirmation({id:details.id,status:'completed'});}}>{c.end}</button>}
          {isEditable(details) && (remote || teacherView || details.status === 'active')
            ? primaryAction(details)
            : <button className="meet-button trial-booking-start-button shop-button-static-gradient" type="button" onClick={()=>setDetailsId(null)}>{c.backToLessons}<ChevronRight size={19}/></button>}
        </>}</div>
      </DialogContent>
    </Dialog>
    <Dialog open={!!confirmation} onOpenChange={open=>{if(!open)setConfirmation(null);}}><DialogContent className={`conf-ui conference-dialog conf-confirm conf-teacher-confirm`} overlayClassName="meet-details-overlay"><DialogTitle>{confirmation?.status==='completed'?c.confirmEnd:c.confirmCancel}</DialogTitle><DialogDescription>{rows.find(row=>row.id===confirmation?.id)?.title}. {remote?c.cannotRestart:`${c.terminalHint} ${c.localHint}.`}</DialogDescription>{notice&&<p role="alert" className="conf-error">{notice}</p>}<div className="conf-dialog-actions"><button className="conf-button conf-secondary" type="button" onClick={()=>setConfirmation(null)}>{c.back}</button><button className="conf-button conf-danger" type="button" disabled={busy} onClick={async()=>{if(confirmation && await updateStatus(confirmation.id,confirmation.status))setConfirmation(null);}}>{c.confirm}</button></div></DialogContent></Dialog>
    <Dialog open={!!room} onOpenChange={open=>{if(!open)setRoomId(null);}}><DialogContent className="meet-room-dialog"><DialogTitle className="sr-only">{room?.title}</DialogTitle><DialogDescription className="sr-only">{c.demoHint}</DialogDescription>{room&&<ClassroomPreview lang={lang} title={room.title} onExit={()=>setRoomId(null)}/>}</DialogContent></Dialog>
  </section>;
}
