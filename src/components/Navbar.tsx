import { useCallback, useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { getCurrentUser, logout } from '../lib/auth';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Lang, t } from '../lib/i18n';
import ThemeToggle from './ThemeToggle';
import './Navbar.css';

const sectionIds = ['about', 'courses', 'contact'];

interface NavbarProps {
  lang: Lang;
  setLang: (l: Lang) => void;
}

export default function Navbar({ lang, setLang }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const reduceMotion = useReducedMotion();
  const user = getCurrentUser();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    let frame = 0;
    const update = () => {
      setScrolled(window.scrollY > 20);
      const section = location.pathname === '/' && sectionIds.find(id => {
        const rect = document.getElementById(id)?.getBoundingClientRect();
        return rect && rect.top <= 100 && rect.bottom > 100;
      });
      // The footer may be shorter than the viewport, so its top cannot always reach the header.
      const atContact = location.pathname === '/' && window.scrollY > 0
        && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      setActiveSection(atContact ? 'contact' : section || null);
    };
    const handleScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [location.pathname]);

  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
  }, []);

  useEffect(() => {
    const state = location.state as { scrollTo?: string } | null;
    if (location.pathname !== '/' || !state?.scrollTo) return;

    const timer = window.setTimeout(() => {
      scrollToSection(state.scrollTo as string);
      navigate('/', { replace: true, state: {} });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [location.pathname, location.state, navigate, scrollToSection]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
    window.location.reload();
  };

  const navigateToSection = (id: string) => {
    setMenuOpen(false);
    if (location.pathname === '/') {
      scrollToSection(id);
      return;
    }

    navigate('/', { state: { scrollTo: id } });
  };

  const langs: Lang[] = ['ru', 'en', 'ua'];

  const navigation = () => (
    <>
      {[
        [t(lang, 'nav_about'), 'about'],
        [t(lang, 'nav_courses'), 'courses'],
        [t(lang, 'nav_contact'), 'contact'],
      ].map(([label, id]) => (
        <button
          key={id}
          onClick={() => navigateToSection(id)}
          className="site-navbar__link"
          aria-current={activeSection === id ? 'location' : undefined}
        >
          {label}
        </button>
      ))}
      <Link
        to="/pricing"
        onClick={() => setMenuOpen(false)}
        className="site-navbar__link"
        aria-current={location.pathname === '/pricing' ? 'page' : undefined}
      >
        {t(lang, 'nav_pricing')}
      </Link>
    </>
  );

  const languages = () => (
    <div className="site-navbar__languages">
      {langs.map(l => (
        <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l} lang={l === 'ua' ? 'uk' : l}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );

  const account = () => user ? (
    <>
      <Link
        to={user.role === 'admin' ? '/admin' : '/dashboard'}
        className="site-navbar__button site-navbar__button--account"
        onClick={() => setMenuOpen(false)}
      >
        {user.role === 'admin' && (
          <img className="site-navbar__admin-sticker" src="/home/admin-crown-sticker.png" alt="" aria-hidden="true" />
        )}
        {user.role === 'admin' ? t(lang, 'nav_admin') : t(lang, 'nav_dashboard')}
      </Link>
      <button onClick={handleLogout} className="site-navbar__logout">
        {t(lang, 'nav_logout')}
      </button>
    </>
  ) : (
    <>
      <Link to="/login" className="site-navbar__button" onClick={() => setMenuOpen(false)}>
        {t(lang, 'nav_signin')}
      </Link>
      <Link
        to="/register"
        className="site-navbar__button site-navbar__button--register button-auto-animate"
        onClick={() => setMenuOpen(false)}
      >
        {t(lang, 'footer_register')}
      </Link>
    </>
  );

  return (
    <motion.nav
      className={`site-navbar${scrolled ? ' site-navbar--scrolled' : ''}${location.pathname === '/' ? ' site-navbar--above-hero' : ''}`}
      initial={reduceMotion ? false : { y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.6, ease: 'easeOut' }}
      onKeyDown={event => {
        if (event.key === 'Escape' && menuOpen) {
          setMenuOpen(false);
          menuButton.current?.focus();
        }
      }}
    >
      <div className="site-navbar__inner">
        {/* Logo */}
        <Link to="/" className="site-navbar__logo group">
          <span className="font-display font-black text-2xl bg-gradient-to-r from-pink-400 via-purple-400 to-blue-400 bg-clip-text text-transparent">
            Vetoschool
          </span>
        </Link>

        {/* Desktop nav */}
        <div className="site-navbar__desktop site-navbar__links">{navigation()}</div>

        {/* Right side */}
        <div className="site-navbar__desktop site-navbar__actions">
          <ThemeToggle className="site-navbar__theme" />
          {languages()}
          {account()}
        </div>

        {/* Mobile menu button */}
        <div className="site-navbar__compact">
          <ThemeToggle className="site-navbar__theme" />
          <button
            ref={menuButton}
            className="site-navbar__menu-toggle"
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
            aria-controls="site-navbar-menu"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <span aria-hidden="true" /><span aria-hidden="true" /><span aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            id="site-navbar-menu"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.2 }}
            className="site-navbar__mobile"
          >
            <div className="site-navbar__mobile-inner">
              <div className="site-navbar__mobile-links">{navigation()}</div>
              {languages()}
              <div className="site-navbar__mobile-account">{account()}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
}
