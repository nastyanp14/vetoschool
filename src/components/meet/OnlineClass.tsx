import { UserPortrait } from '@/components/UserPortrait';
import { useState } from 'react';
import { CalendarDays, Check, ChevronRight, Clock3, Video, XCircle } from 'lucide-react';
import type { Lang } from '@/lib/i18n';
import { localizeTeacherName } from '@/lib/teacherNames';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useConferences } from '@/hooks/useConferences';
import { meetCopy } from './copy';
import ClassroomPreview from './ClassroomPreview';
import OnlineClassBanner from './OnlineClassBanner';
import OnlineClassLessonCard from './OnlineClassLessonCard';
import OnlineClassDetailsHero from './OnlineClassDetailsHero';
import './meet.css';

// Fixtures are passed only by the separate development preview. No database data is implied.
export type MeetLesson = {
  id: string; title: string; date: string; time: string; duration: number;
  teacher: string; avatar?: string | null; icon: string; status: 'ready' | 'planned' | 'completed' | 'cancelled'; roomId?: string;
};

type Props = { lang: Lang; demoLessons?: MeetLesson[]; showBanner?: boolean };

export default function OnlineClass({ lang, demoLessons, showBanner = true }: Props) {
  const c = meetCopy[lang];
  const [details, setDetails] = useState<MeetLesson | null>(null);
  const [room, setRoom] = useState<MeetLesson | null>(null);
  const data=useConferences({enabled:demoLessons===undefined});
  const sourceLessons:MeetLesson[]=demoLessons ?? data.rows.map(row=>({
    id:row.id,title:row.title,date:new Date(`${row.date}T12:00:00`).toLocaleDateString(lang==='ua'?'uk-UA':lang,{day:'numeric',month:'long',year:'numeric'}),
    time:row.time,duration:row.duration,teacher:row.teacherName||'—',avatar:row.teacherAvatarUrl,roomId:row.roomId,
    icon:'/dashboard/meet/camera.png',status:row.status==='active'?'ready':row.status==='scheduled'?'planned':row.status,
  }));
  const lessons = sourceLessons.map(lesson => ({ ...lesson, teacher: localizeTeacherName(lesson.teacher, lang) || '—' }));
  const next = lessons.find(lesson => lesson.status==='ready') || lessons.find(lesson => !['completed','cancelled'].includes(lesson.status));
  const demo = demoLessons !== undefined;
  const selectedDetails=details ? lessons.find(lesson=>lesson.id===details.id) : null;

  const meta = (lesson: MeetLesson) => (
    <div className="meet-meta">
      <span><CalendarDays size={18} />{lesson.date === 'today' ? c.today : lesson.date}, {lesson.time}</span>
      <span><Clock3 size={18} />{lesson.duration} {c.minutes}</span>
      <span><UserPortrait name={lesson.teacher} src={lesson.avatar} size={27} />{c.teacher}: {lesson.teacher}</span>
    </div>
  );
  const action = (lesson: MeetLesson) => (
    <button type="button" className={`meet-button meet-lesson-action ${lesson.status === 'ready' ? 'meet-primary' : 'meet-secondary'}`} onClick={() => lesson.status === 'ready' ? (lesson.roomId ? window.location.assign(`/classroom/${encodeURIComponent(lesson.roomId)}`) : setRoom(lesson)) : setDetails(lesson)}>
      {lesson.status === 'ready' && <Video size={20} fill="currentColor" />}
      {lesson.status === 'ready' ? c.join : c.details}<ChevronRight size={20} />
    </button>
  );

  return (
    <section className="meet-section" aria-label={c.title}>
      {showBanner && <OnlineClassBanner lang={lang} />}
      {demo && <p className="meet-demo-note"><strong>{c.demo}.</strong> {c.demoHint}</p>}
      {!demo&&data.loading&&<p role="status" className="meet-muted">Завантаження конференцій…</p>}
      {!demo&&(data.error||data.syncError)&&<p role="alert">{data.error||data.syncError} <button type="button" className="meet-button meet-secondary" onClick={()=>void data.refresh()}>Оновити</button></p>}
      <OnlineClassLessonCard nextLabel={c.next} title={next ? next.title : c.empty} meta={next ? meta(next) : <p className="meet-muted">{c.emptyHint}</p>} action={next && action(next)} />
      <Tabs defaultValue="mine" className="meet-tabs">
        <div className="meet-tabs-scroll"><TabsList className="meet-tab-list" aria-label={c.title}>
          <TabsTrigger className="meet-tab" value="mine">{c.mine}</TabsTrigger>
          <TabsTrigger className="meet-tab" value="scheduled">{c.scheduled}</TabsTrigger>
          <TabsTrigger className="meet-tab" value="history">{c.history}</TabsTrigger>
        </TabsList></div>
        {(['mine', 'scheduled', 'history'] as const).map(tab => {
          const visible = lessons.filter(lesson => tab === 'history' ? ['completed','cancelled'].includes(lesson.status) : tab === 'scheduled' ? lesson.status === 'planned' : !['completed','cancelled'].includes(lesson.status));
          return <TabsContent key={tab} value={tab} className="meet-list">
            {visible.length ? visible.map(lesson => <OnlineClassLessonCard key={lesson.id} title={lesson.title} icon={lesson.icon} meta={meta(lesson)} status={<span className={`meet-status meet-status-${lesson.status}`}>{lesson.status==='cancelled'?'Скасована':c[lesson.status]}</span>} action={action(lesson)} />) : <div className="meet-empty"><span className="meet-empty-icon"><img src="/dashboard/meet/camera.png" alt="" aria-hidden="true" className="h-full w-full object-contain" /></span><h3>{tab === 'history' ? c.historyEmpty : c.empty}</h3><p>{tab === 'history' ? c.historyHint : c.emptyHint}</p></div>}
          </TabsContent>;
        })}
      </Tabs>
      <Dialog open={!!selectedDetails} onOpenChange={open => { if (!open) setDetails(null); }}>
        <DialogContent className="meet-dialog" overlayClassName="meet-details-overlay">
          <OnlineClassDetailsHero title={c.lessonDetails} subtitle={demo ? c.demo : c.subtitle} />
          {selectedDetails && <div className="meet-details-body">
            <div className="meet-details-summary">
              <span className={`meet-details-status meet-details-status-${selectedDetails.status}`}>
                {selectedDetails.status === 'completed' ? <Check size={15} /> : selectedDetails.status === 'cancelled' ? <XCircle size={15} /> : <CalendarDays size={15} />}
                {c[selectedDetails.status]}
              </span>
              <DialogTitle>{selectedDetails.title}</DialogTitle>
            </div>
            <dl className="meet-details-grid">
              <div className="meet-details-field meet-details-date">
                <span className="meet-details-icon" aria-hidden="true"><CalendarDays size={23} /></span>
                <div><dt>{c.date}</dt><dd>{selectedDetails.date === 'today' ? c.today : selectedDetails.date}<span className="meet-details-time">{selectedDetails.time}</span></dd></div>
              </div>
              <div className="meet-details-field meet-details-duration">
                <span className="meet-details-icon" aria-hidden="true"><Clock3 size={23} /></span>
                <div><dt>{c.duration}</dt><dd>{selectedDetails.duration} {c.minutes}</dd></div>
              </div>
              <div className="meet-details-field meet-details-teacher">
                <UserPortrait name={selectedDetails.teacher} src={selectedDetails.avatar} size={46} />
                <div><dt>{c.teacher}</dt><dd>{selectedDetails.teacher}</dd></div>
              </div>
            </dl>
            <DialogClose className="meet-details-close">{c.back}<ChevronRight size={19} aria-hidden="true" /></DialogClose>
          </div>}
        </DialogContent>
      </Dialog>
      <Dialog open={!!room} onOpenChange={open => { if (!open) setRoom(null); }}>
        <DialogContent className="meet-room-dialog">
          <DialogTitle className="sr-only">{room?.title}</DialogTitle><DialogDescription className="sr-only">{c.demoHint}</DialogDescription>
          {room && <ClassroomPreview lang={lang} title={room.title} onExit={() => setRoom(null)} />}
        </DialogContent>
      </Dialog>
    </section>
  );
}
