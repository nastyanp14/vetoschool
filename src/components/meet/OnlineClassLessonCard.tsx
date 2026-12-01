import type { ReactNode } from 'react';
import './meet.css';

type Props = {
  title: string;
  meta?: ReactNode;
  action?: ReactNode;
  status?: ReactNode;
  icon?: string;
  nextLabel?: string;
};

/** Shared lesson layout for the student and teacher online classrooms. */
export default function OnlineClassLessonCard({ title, meta, action, status, icon = '/dashboard/meet/camera.png', nextLabel }: Props) {
  const content = <>
    <div className={`meet-lesson-icon${nextLabel ? ' meet-calendar' : ''}`}><img src={nextLabel ? '/dashboard/menu-icons/schedule.png' : icon} alt="" /></div>
    <div className="meet-lesson-copy">
      {nextLabel ? <><p className="meet-eyebrow">{nextLabel}</p><h3>{title}</h3></> : <div className="meet-card-heading"><h3>{title}</h3>{status}</div>}
      {meta}
    </div>
    {action}
  </>;

  return nextLabel ? <section className="meet-next" aria-label={nextLabel}>{content}</section> : <article className="meet-card">{content}</article>;
}
