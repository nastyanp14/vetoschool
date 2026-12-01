import { LoaderCircle } from 'lucide-react';
import type { Lang } from '../lib/i18n';

const loadingLabel: Record<Lang, string> = {
  ru: 'Загрузка…',
  en: 'Loading…',
  ua: 'Завантаження…',
};

export default function AppLoadingScreen({ lang }: { lang: Lang }) {
  return (
    <main
      className="app-loading-screen"
      role="status"
      aria-live="polite"
      aria-label={loadingLabel[lang]}
    >
      <section className="app-loader-card">
        <h1 className="app-loader-brand">Vetoschool</h1>
        <LoaderCircle className="app-loader-spinner" aria-hidden="true" />
        <p className="app-loader-label">{loadingLabel[lang]}</p>
      </section>
    </main>
  );
}
