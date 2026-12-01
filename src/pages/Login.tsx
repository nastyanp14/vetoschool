import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { homePathForUser, login, signInWithGoogle } from '../lib/auth';
import { Lang, t } from '../lib/i18n';
import { AuthAlert, AuthFooterLink, AuthHeader, AuthPageShell, GoogleButton } from '../components/AuthCard';
import { useToast } from '@/hooks/use-toast';

const text = {
  ru: { google: 'Продолжить с Google', divider: 'или', forgot: 'Забыли пароль?', googleErrorTitle: 'Google-вход не запустился' },
  ua: { google: 'Продовжити з Google', divider: 'або', forgot: 'Забули пароль?', googleErrorTitle: 'Google-вхід не запустився' },
  en: { google: 'Continue with Google', divider: 'or', forgot: 'Forgot password?', googleErrorTitle: 'Google sign-in did not start' },
};

export default function Login({ lang }: { lang: Lang }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();
  const copy = text[lang] || text.ru;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    let result: Awaited<ReturnType<typeof login>>;
    try {
      result = await login(email, password);
    } catch (error) {
      result = { success: false, error: error instanceof Error ? error.message : 'Login failed' };
    } finally {
      setLoading(false);
    }

    if (result.success && result.data) {
      navigate(homePathForUser(result.data));
    } else {
      setError(result.error || 'Login failed');
    }
  };

  const handleGoogle = async () => {
    setError('');
    setGoogleLoading(true);
    const result = await signInWithGoogle('/dashboard');
    setGoogleLoading(false);
    if (!result.success) {
      const message = result.error || 'Google sign-in failed';
      setError(message);
      toast({ title: copy.googleErrorTitle, description: message, variant: 'destructive' });
    }
  };

  return (
      <AuthPageShell tone="pink">
      <AuthHeader icon="📖" iconSrc="/auth/login-vetoschool-sticker.png" title={t(lang, 'login_title')} subtitle={t(lang, 'login_sub')} />

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="font-body font-600 text-purple-600 text-sm mb-2 block">{t(lang, 'login_email')}</label>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" className="input-magic" required />
        </div>
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="font-body font-600 text-purple-600 text-sm block">{t(lang, 'login_pass')}</label>
            <Link to="/forgot-password" className="font-body text-xs font-700 text-pink-500 hover:text-purple-500">
              {copy.forgot}
            </Link>
          </div>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" className="input-magic" required />
        </div>

        {error && <AuthAlert>{error}</AuthAlert>}

        <button type="submit" disabled={loading} className="trial-booking-start-button inline-flex w-full items-center justify-center rounded-full py-4 text-center text-white font-display font-bold text-lg mt-2 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pink-200 disabled:opacity-70 disabled:hover:filter-none">
          {loading ? t(lang, 'login_loading') : t(lang, 'login_btn')}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-purple-100" />
        <span className="font-body text-xs text-purple-300">{copy.divider}</span>
        <div className="h-px flex-1 bg-purple-100" />
      </div>

      <GoogleButton onClick={handleGoogle} loading={googleLoading} label={copy.google} iconSrc="/auth/google-sticker.png" />

      <AuthFooterLink to="/register" muted={t(lang, 'login_no_account')} label={t(lang, 'login_join')} iconSrc="/auth/register-rocket-sticker.png" />
    </AuthPageShell>
  );
}
