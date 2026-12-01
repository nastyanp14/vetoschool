import { t, type Lang } from '@/lib/i18n';
import './AdminStudentOverview.css';

interface AdminStudentOverviewProps {
  lang: Lang;
  totalStudents: number;
  activeStudents: number;
}

export default function AdminStudentOverview({ lang, totalStudents, activeStudents }: AdminStudentOverviewProps) {
  const activationRate = totalStudents > 0 ? (activeStudents / totalStudents) * 100 : 0;

  return (
    <section className="admin-student-overview" aria-labelledby="admin-overview-title">
      <div className="admin-student-overview__header">
        <h3 id="admin-overview-title" className="admin-student-overview__title">
          <img className="admin-student-overview__sticker" src="/dashboard/admin-overview-chart.png" alt="" aria-hidden="true" draggable={false} />
          {t(lang, 'admin_overview').replace('📊 ', '')}
        </h3>
      </div>
      <div className="admin-student-overview__metric">
        <span id="admin-activation-label" className="admin-student-overview__label">{t(lang, 'admin_activation_label')}</span>
        <span className="admin-student-overview__value">{Math.round(activationRate)}%</span>
      </div>
      <div className="admin-student-overview__track" role="progressbar" aria-labelledby="admin-activation-label"
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(activationRate)}>
        <div className="admin-student-overview__fill" style={{ width: `${activationRate}%` }} />
      </div>
      <p className="admin-student-overview__caption">
        <strong>{activeStudents}</strong> {t(lang, 'admin_students_have')} <strong>{totalStudents}</strong> {t(lang, 'admin_students_access')}
      </p>
    </section>
  );
}
