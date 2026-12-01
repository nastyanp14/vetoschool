import { Link } from 'react-router-dom';
import { LockKeyhole, LogOut } from 'lucide-react';
import { Lang, t } from '@/lib/i18n';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import './StudentAccountMenu.css';

export default function StudentAccountMenu({ lang, onLogout }: { lang: Lang; onLogout: () => void }) {
  const menuLabel = lang === 'en' ? 'Account menu' : lang === 'ua' ? 'Меню профілю' : 'Меню профиля';

  return (
    <div className="student-account-menu">
      {/* Reserve the previous action column's width so the avatar stays in place. */}
      <span className="student-account-menu__sizer" aria-hidden="true">{t(lang, 'nav_logout')}</span>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button type="button" className="student-account-menu__trigger" aria-label={menuLabel}>
            <span aria-hidden="true" />
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={12} collisionPadding={12} className="student-account-menu__panel z-[70]" aria-label={menuLabel}>
          <DropdownMenuItem className="student-account-menu__item" onSelect={onLogout}>
            <LogOut aria-hidden="true" />
            {t(lang, 'nav_logout')}
          </DropdownMenuItem>
          <DropdownMenuItem asChild className="student-account-menu__item">
            <Link to="/account/security">
              <LockKeyhole aria-hidden="true" />
              {lang === 'en' ? 'Password' : 'Пароль'}
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
