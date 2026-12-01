import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Lang } from '@/lib/i18n';
import ThemeToggle from './ThemeToggle';
import StudentAccountMenu from './StudentAccountMenu';

export default function DashboardHeader({ lang, name, avatar, notifications, onLangChange, onLogout }: {
  lang: Lang;
  name: string;
  avatar: ReactNode;
  notifications: ReactNode;
  onLangChange: (lang: Lang) => void;
  onLogout: () => void;
}) {
  return (
    <header className="student-dashboard-header sticky top-0 z-40 glass border-b border-pink-100">
      <div className="relative mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:flex-nowrap">
        <Link to="/" className="flex shrink-0 items-center gap-2">
          <span className="student-dashboard-brand bg-gradient-to-r from-pink-400 via-purple-400 to-blue-400 bg-clip-text font-display text-2xl font-black text-transparent">Vetoschool</span>
        </Link>
        <div className="ml-auto flex min-w-0 shrink-0 flex-nowrap items-center gap-2 whitespace-nowrap sm:gap-3 [&>*]:shrink-0">
          {notifications}
          <ThemeToggle className="student-dashboard-theme" />
          <div className="student-dashboard-languages flex gap-1 rounded-full px-1 py-1">
            {(['ru', 'en', 'ua'] as Lang[]).map(item => (
              <button key={item} type="button" onClick={() => onLangChange(item)} aria-pressed={lang === item} className="px-2.5 py-1 font-body text-xs font-700 uppercase transition-colors">
                {item}
              </button>
            ))}
          </div>
          <div className="hidden items-center gap-2 rounded-full bg-purple-100 px-3 py-1.5 sm:flex">
            {avatar}
            <span className="max-w-[170px] truncate font-body text-sm font-600 text-purple-700">{name}</span>
          </div>
          <StudentAccountMenu lang={lang} onLogout={onLogout} />
        </div>
      </div>
    </header>
  );
}
