import { useEffect, useState, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { BarChart3, BookOpen, Check, LockKeyhole, Star, X } from 'lucide-react';
import type { User } from '@/lib/auth';
import { ensureStudentContent, getStudentRating, isGradedContentType, loadStudentContent } from '@/lib/content';
import { getStudentSchedule, isActiveScheduleSlot, loadStudentSchedule, scheduleSlotTimeValue } from '@/lib/schedule';
import { giftStars, loadStarProfile } from '@/lib/stars';
import { t, type Lang } from '@/lib/i18n';
import AdminDictionary from '@/components/AdminDictionary';
import BonusStarsForm from './BonusStarsForm';
import './AdminSubscriptions.css';
import './StudentProfileModal.css';

type Props = { user: User; users: User[]; lang: Lang; avatar: ReactNode; onClose: () => void; onOpenAnalytics: () => void };

export default function StudentProfileModal({ user, users, lang, avatar, onClose, onOpenAnalytics }: Props) {
  const [tab, setTab] = useState<'profile' | 'dict'>('profile');
  const [, refresh] = useState(0);
  const [balance, setBalance] = useState(0);
  const [loadingStars, setLoadingStars] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const copy = (ru: string, ua: string, en: string) => lang === 'en' ? en : lang === 'ua' ? ua : ru;
  useEffect(() => {
    let active = true;
    Promise.all([loadStudentContent(user.id), loadStudentSchedule(user.id)]).then(() => { if (active) refresh(value => value + 1); }).catch(() => { if (active) setLoadError(true); });
    loadStarProfile(user.id).then(profile => { if (active) { setBalance(profile.starBalance); setLoadingStars(false); } }).catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, [user.id]);
  const content = ensureStudentContent(user.id);
  const schedule = getStudentSchedule(user.id);
  const upcoming = schedule.filter(isActiveScheduleSlot).sort((a, b) => scheduleSlotTimeValue(a) - scheduleSlotTimeValue(b));
  const { avg, count } = getStudentRating(user.id);
  const unlocked = content.filter(item => item.unlocked).length;
  const gradable = content.filter(item => isGradedContentType(item.type));
  const graded = gradable.filter(item => item.starRating && item.starRating > 0).length;
  const accessLabel = user.hasAccess ? copy('Активен', 'Активний', 'Active') : copy('Ожидает', 'Очікує', 'Pending');
  const stars = (value: number) => <span className="student-profile__stars" aria-label={`${value} / 5`}>{[1, 2, 3, 4, 5].map(star => <Star key={star} size={14} data-filled={star <= Math.round(value)} aria-hidden="true" />)}</span>;
  const groups = [
    { type: 'lesson', label: copy('Уроки', 'Уроки', 'Lessons') },
    { type: 'homework', label: copy('Домашние задания', 'Домашні завдання', 'Homework') },
    { type: 'practice', label: copy('Практика', 'Практика', 'Practice') },
    { type: 'grammar', label: copy('Грамматика', 'Граматика', 'Grammar') },
    { type: 'listening', label: copy('Аудирование', 'Аудіювання', 'Listening') },
  ];

  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="app-modal-backdrop student-profile__overlay" />
      <Dialog.Content className="app-modal-surface admin-subscriptions student-profile">
        <header className="student-profile__header">
          <div className="student-profile__identity"><div className="student-profile__avatar">{avatar}</div><div><Dialog.Title>{user.name}</Dialog.Title><Dialog.Description>{user.email}</Dialog.Description><div className="student-profile__meta"><span className="student-profile__status" data-active={user.hasAccess}><i />{accessLabel}</span>{avg > 0 && <span className="student-profile__header-rating">{stars(avg)}<small>{avg}/5</small></span>}</div></div></div>
          <Dialog.Close className="subscription-history__close" aria-label={copy('Закрыть профиль', 'Закрити профіль', 'Close profile')}><X size={20} aria-hidden="true" /></Dialog.Close>
        </header>
        <div className="student-profile__tabs" role="tablist" aria-label={copy('Разделы профиля', 'Розділи профілю', 'Profile sections')}>
          {(['profile', 'dict'] as const).map(id => <button type="button" role="tab" id={`student-tab-${id}`} aria-controls={`student-panel-${id}`} aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} key={id} onClick={() => setTab(id)} onKeyDown={event => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) { event.preventDefault(); const next = event.key === 'Home' ? 'profile' : event.key === 'End' ? 'dict' : tab === 'profile' ? 'dict' : 'profile'; setTab(next); document.getElementById(`student-tab-${next}`)?.focus(); } }}>{id === 'profile' ? copy('Профиль', 'Профіль', 'Profile') : t(lang, 'dict_tab')}</button>)}
        </div>
        <div className="student-profile__body" role="tabpanel" id={`student-panel-${tab}`} aria-labelledby={`student-tab-${tab}`} key={tab} tabIndex={0}>
          {loadError && <p className="student-profile__error" role="alert">{copy('Часть данных не загрузилась. Откройте профиль заново.', 'Частина даних не завантажилася. Відкрийте профіль знову.', 'Some data could not be loaded. Please reopen the profile.')}</p>}
          {tab === 'dict' ? <AdminDictionary userId={user.id} users={users} lang={lang} /> : <>
            <dl className="student-profile__stats">{[
              [copy('Контент', 'Контент', 'Content'), `${unlocked}/${content.length}`],
              [copy('Оценка', 'Оцінка', 'Rating'), avg > 0 ? `${avg} / 5` : '—'],
              [copy('Оценено', 'Оцінено', 'Graded'), `${graded}/${gradable.length}`],
              [copy('Расписание', 'Розклад', 'Schedule'), String(schedule.length)],
            ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            {avg > 0 && <section className="student-profile__panel student-profile__rating">{stars(avg)}<div><strong>{avg} / 5</strong><p className="student-profile__muted">{copy('На основе', 'На основі', 'Based on')} {count} {copy('оценок', 'оцінок', 'grades')}</p></div></section>}
            <section className="student-profile__panel student-profile__access"><div><h3>{copy('Доступ к обучению', 'Доступ до навчання', 'Learning access')}</h3><p className="student-profile__muted">{copy('Текущий статус доступа ученика.', 'Поточний статус доступу учня.', 'The student’s current access status.')}</p></div><span className="student-profile__status" data-active={user.hasAccess}><i />{accessLabel}</span></section>
            <BonusStarsForm lang={lang} balance={balance} loading={loadingStars} onBalanceChange={setBalance} onGrant={async amount => {
              const current = await loadStarProfile(user.id);
              await giftStars(user.id, amount, current.starBalance, current.totalEarned, current.pendingCelebration);
              return (await loadStarProfile(user.id)).starBalance;
            }} />
            {groups.map(group => {
              const items = content.filter(item => item.type === group.type);
              if (items.length === 0) return null;
              return <section className="student-profile__group" key={group.type}><div className="student-profile__section-heading"><h3>{group.label}</h3><span>{items.length}</span></div><div className="student-profile__list">{items.map(item => <article key={item.id} className="student-profile__item"><span className="student-profile__item-icon" aria-hidden="true">{item.emoji || <BookOpen size={18} />}</span><div><h4>{item.title}</h4>{item.dueDate && <p>{copy('До:', 'До:', 'Due:')} {new Date(item.dueDate).toLocaleDateString(lang === 'en' ? 'en-GB' : lang === 'ua' ? 'uk-UA' : 'ru-RU', { day: 'numeric', month: 'long' })}</p>}{item.scheduledDate && <p>{item.scheduledDate} {item.scheduledTime}</p>}{(item.starRating ?? 0) > 0 && stars(item.starRating!)}</div><span className="student-profile__content-state" title={item.unlocked ? copy('Доступен', 'Доступний', 'Available') : copy('Закрыт', 'Закрито', 'Locked')} aria-label={item.unlocked ? copy('Доступен', 'Доступний', 'Available') : copy('Закрыт', 'Закрито', 'Locked')}>{item.unlocked ? <Check size={16} /> : <LockKeyhole size={15} />}</span></article>)}</div></section>;
            })}
            {upcoming.length > 0 && <section className="student-profile__group"><div className="student-profile__section-heading"><h3>{copy('Ближайшие занятия', 'Найближчі заняття', 'Upcoming lessons')}</h3></div><div className="student-profile__list">{upcoming.map(slot => <article className="student-profile__item" key={slot.id}><span className="student-profile__time">{slot.time}</span><div><h4>{slot.topic}</h4><p>{slot.day}</p></div></article>)}</div></section>}
          </>}
        </div>
        {tab === 'profile' && <footer className="student-profile__footer"><button type="button" className="admin-subscriptions__refresh student-profile__gradient-button student-profile__analytics" onClick={onOpenAnalytics}><BarChart3 size={18} aria-hidden="true" />{copy('Аналитика ученика', 'Аналітика учня', 'Student analytics')}</button></footer>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
