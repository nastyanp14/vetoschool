import { motion } from 'framer-motion';
import { t, type Lang } from '@/lib/i18n';

const titles = { ru: 'Панель администратора', ua: 'Панель адміністратора', en: 'Admin Dashboard' };
const bannerImageClassName = 'pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-right md:left-auto md:w-auto md:max-w-none md:object-contain md:[mask-image:linear-gradient(to_right,transparent_0%,black_38%)] md:[-webkit-mask-image:linear-gradient(to_right,transparent_0%,black_38%)]';

interface AdminWelcomeBannerProps {
  lang: Lang;
  totalStudents: number;
  activeStudents: number;
  pendingStudents: number;
}

export default function AdminWelcomeBanner({ lang, totalStudents, activeStudents, pendingStudents }: AdminWelcomeBannerProps) {
  return (
    <motion.section initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
      className="relative mb-6 overflow-hidden rounded-3xl bg-[#c7a5e6] px-6 py-6 text-white dark:bg-[linear-gradient(115deg,#24155c_0%,#1b174f_46%,#21185b_100%)] md:aspect-[4.8/1] md:min-h-[250px] md:px-0 md:py-8">
      <img src="/dashboard/admin-welcome-banner.png" alt="" aria-hidden="true" draggable={false}
        className={`${bannerImageClassName} dark:hidden`} />
      <img src="/dashboard/admin-welcome-banner-dark-neon.png" alt="" aria-hidden="true" draggable={false}
        className={`${bannerImageClassName} hidden dark:block`} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(174,123,223,0.92)_0%,rgba(174,123,223,0.65)_36%,transparent_80%)] dark:bg-[linear-gradient(90deg,rgba(29,21,80,0.94)_0%,rgba(29,21,80,0.7)_36%,transparent_80%)] md:bg-[linear-gradient(90deg,rgba(174,123,223,0.9)_0%,rgba(174,123,223,0.6)_30%,transparent_48%)] dark:md:hidden" />
      <div className="relative z-10 flex min-h-[118px] items-center md:absolute md:inset-0 md:min-h-0">
        <div className="w-full min-w-0 md:ml-[4.4%] md:w-[57%]">
          <h1 className="font-display max-w-[80%] text-3xl font-black md:max-w-none leading-tight drop-shadow-[0_2px_5px_rgba(77,35,130,0.25)] md:text-4xl">{titles[lang]}</h1>
          <p className="mt-2 max-w-[80%] break-words md:max-w-none font-body text-base leading-snug text-white/95 drop-shadow-[0_2px_5px_rgba(77,35,130,0.25)]">{t(lang, 'admin_sub')}</p>
          <dl className="mt-5 flex w-fit max-w-full items-stretch divide-x divide-white/30 rounded-2xl border border-white/25 bg-white/10 py-3 backdrop-blur-md md:mt-6">
            {[
              { label: t(lang, 'admin_total'), value: totalStudents, dot: 'bg-[#ffffff]' },
              { label: t(lang, 'admin_active'), value: activeStudents, dot: 'bg-emerald-300' },
              { label: t(lang, 'admin_pending'), value: pendingStudents, dot: 'bg-amber-200' },
            ].map(stat => (
              <div key={stat.label} className="min-w-0 px-3 first:pl-4 last:pr-4 sm:px-6">
                <dt className="flex items-center gap-1.5 font-body text-[11px] leading-snug text-white/90 sm:text-xs">
                  <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${stat.dot}`} />
                  {stat.label}
                </dt>
                <dd className="mt-1 font-display text-2xl font-black leading-none tabular-nums text-white sm:text-3xl">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </motion.section>
  );
}
