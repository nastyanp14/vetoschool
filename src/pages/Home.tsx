import { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { Link } from 'react-router-dom';
import Footer from '../components/Footer';
import HomeIntro from '../components/HomeIntro';
import { Lang, t } from '../lib/i18n';

const HOME_STICKERS = {
  books: '/home/sticker-books.png',
  gamepad: '/home/sticker-gamepad.png',
  gift: '/home/hero-trial-gift.png',
  grammarBook: '/home/sticker-grammar-book.png',
  headphones: '/home/sticker-headphones.png',
  heart: '/home/sticker-heart.png',
  musicNote: '/home/sticker-music-note.png',
  pencil: '/home/sticker-pencil.png',
  phone: '/home/sticker-phone.png',
  progress: '/home/sticker-progress.png',
  puzzle: '/home/sticker-puzzle.png',
  rainbow: '/home/sticker-rainbow.png',
  rocket: '/home/hero-trial-rocket.png',
  teacherOwl: '/home/sticker-teacher-owl.png',
  telegramPlane: '/home/sticker-telegram-plane.png',
} as const;

function FadeIn({ children, delay = 0, className = '' }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.7, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface HomeProps { lang: Lang; }

export default function Home({ lang }: HomeProps) {
  const showcaseRef = useRef<HTMLDivElement>(null);
  const showcaseVideoRef = useRef<HTMLDivElement>(null);
  const showcaseAudioRef = useRef<HTMLAudioElement>(null);
  const [audioNeedsInteraction, setAudioNeedsInteraction] = useState(false);
  const { scrollYProgress } = useScroll({ target: showcaseRef, offset: ['start end', 'end start'] });
  const showcaseScale = useTransform(scrollYProgress, [0, 0.5], [0.85, 1]);
  const showcaseOpacity = useTransform(scrollYProgress, [0, 0.3], [0, 1]);

  useEffect(() => {
    const videoContainer = showcaseVideoRef.current;
    const audio = showcaseAudioRef.current;
    if (!videoContainer || !audio) return;

    let isInView = false;
    const syncAudioPlayback = () => {
      if (isInView && !document.hidden) {
        void audio.play().then(() => setAudioNeedsInteraction(false)).catch(() => setAudioNeedsInteraction(true));
      } else {
        audio.pause();
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      isInView = entry.isIntersecting && entry.intersectionRatio >= 0.2;
      syncAudioPlayback();
    }, { threshold: 0.2 });
    const handleVisibilityChange = () => syncAudioPlayback();

    observer.observe(videoContainer);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      audio.pause();
    };
  }, []);

  // Courses: Lessons, Practice, Homework, Listening, Grammar (no Speaking Club)
  const courses = [
    { image: HOME_STICKERS.books, titleKey: 'dash_lessons' as const, descKey: 'about_fun_desc' as const, color: 'from-pink-100 to-rose-100', border: 'border-pink-200' },
    { image: HOME_STICKERS.puzzle, titleKey: 'courses_interactive' as const, descKey: 'courses_interactive_desc' as const, color: 'from-pink-100 via-purple-100 to-blue-100', border: 'border-purple-200' },
    { image: HOME_STICKERS.gamepad, titleKey: 'courses_practice' as const, descKey: 'courses_practice_desc' as const, color: 'from-blue-100 to-cyan-100', border: 'border-blue-200' },
    { image: HOME_STICKERS.pencil, titleKey: 'courses_homework' as const, descKey: 'courses_homework_desc' as const, color: 'from-purple-100 to-violet-100', border: 'border-purple-200' },
    { image: HOME_STICKERS.headphones, titleKey: 'courses_listening' as const, descKey: 'courses_listening_desc' as const, color: 'from-green-100 to-teal-100', border: 'border-green-200' },
    { image: HOME_STICKERS.grammarBook, titleKey: 'courses_grammar' as const, descKey: 'courses_grammar_desc' as const, color: 'from-yellow-100 to-amber-100', border: 'border-yellow-200' },
  ];

  // About cards: Fun, Anywhere, Progress, Safe (no Expert Teacher, no Small Groups)
  const aboutCards = [
    { image: HOME_STICKERS.rainbow, titleKey: 'about_fun' as const, descKey: 'about_fun_desc' as const, color: 'from-pink-50 to-rose-50', border: 'border-pink-100' },
    { image: HOME_STICKERS.phone, titleKey: 'about_anywhere' as const, descKey: 'about_anywhere_desc' as const, color: 'from-blue-50 to-cyan-50', border: 'border-blue-100' },
    { image: HOME_STICKERS.progress, titleKey: 'about_progress' as const, descKey: 'about_progress_desc' as const, color: 'from-green-50 to-teal-50', border: 'border-green-100' },
    { image: HOME_STICKERS.heart, titleKey: 'about_safe' as const, descKey: 'about_safe_desc' as const, color: 'from-orange-50 to-pink-50', border: 'border-orange-100' },
  ];

  return (
    <div className="overflow-x-hidden">
      <HomeIntro lang={lang} />

      {/* ===== ABOUT ===== */}
      <section id="about" className="section-pink py-24 px-4 relative overflow-hidden">
        <div className="max-w-6xl mx-auto">
          <FadeIn className="text-center mb-16">
            <div className="inline-flex items-center gap-2 bg-pink-100 px-4 py-2 rounded-full mb-4">
              <span className="text-pink-400 font-body font-700 text-sm">{t(lang, 'about_badge')}</span>
            </div>
            <h2 className="font-display font-black text-4xl md:text-5xl text-purple-700 mb-6">
              {t(lang, 'about_title')}
              <span className="bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent">{t(lang, 'about_title2')}</span> ✨
            </h2>
            <p className="font-body text-lg text-purple-500 max-w-2xl mx-auto leading-relaxed">
              {t(lang, 'about_desc')}
            </p>
          </FadeIn>

          {/* 4 cards — no Expert Teacher, no Small Groups */}
          <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-6">
            {aboutCards.map((card, i) => (
              <FadeIn key={card.titleKey} delay={i * 0.1}>
                <div className={`card-hover bg-gradient-to-br ${card.color} border ${card.border} rounded-3xl p-6 h-full`}>
                  <img src={card.image} alt="" aria-hidden="true" className="mb-4 h-14 w-14 object-contain" />
                  <h3 className="font-display font-bold text-xl text-purple-700 mb-2">{t(lang, card.titleKey)}</h3>
                  <p className="font-body text-purple-500 text-sm leading-relaxed">
                    {/* Custom text for about_fun */}
                    {card.titleKey === 'about_fun'
                      ? (lang === 'ru' ? 'Яркие уроки, которые детям действительно нравятся' :
                         lang === 'ua' ? 'Яскраві уроки, які дітям дійсно подобаються' :
                         'Bright lessons that kids truly love')
                      : t(lang, card.descKey)}
                  </p>
                </div>
              </FadeIn>
            ))}
          </div>

          {/* Teacher block — NO name header, updated quote */}
          <FadeIn delay={0.3} className="mt-16">
            <div className="glass rounded-3xl p-8 md:p-12 text-center relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-pink-50/50 to-purple-50/50" />
              <div className="relative z-10">
                <img src={HOME_STICKERS.teacherOwl} alt="" aria-hidden="true" className="mx-auto mb-4 h-28 w-28 object-contain" />
                <p className="font-body text-purple-500 max-w-lg mx-auto leading-relaxed text-lg">
                  {lang === 'ru' && '«Мы создали Vetoschool, потому что верим: изучение языка должно приносить радость. Каждый урок создан с любовью, чтобы ваш ребёнок развивал настоящие знания английского, получая при этом удовольствие!» 💕'}
                  {lang === 'en' && '"We created Vetoschool because we believe: learning a language should bring joy. Every lesson is crafted with love so your child builds real English skills while having the time of their life!" 💕'}
                  {lang === 'ua' && '«Ми створили Vetoschool, тому що віримо: вивчення мови має приносити радість. Кожен урок створений з любов\'ю, щоб ваша дитина розвивала справжні знання англійської, отримуючи при цьому задоволення!» 💕'}
                </p>
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ===== COURSES ===== */}
      <section id="courses" className="section-blue py-24 px-4 relative overflow-hidden">
        <div className="max-w-6xl mx-auto">
          <FadeIn className="text-center mb-16">
            <div className="inline-flex items-center gap-2 bg-blue-100 px-4 py-2 rounded-full mb-4">
              <img src={HOME_STICKERS.books} alt="" aria-hidden="true" className="h-6 w-6 object-contain" />
              <span className="text-blue-500 font-body font-700 text-sm">{t(lang, 'courses_badge')}</span>
            </div>
            <h2 className="font-display font-black text-4xl md:text-5xl text-purple-700 mb-4">
              {t(lang, 'courses_title')}
              <span className="bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">{t(lang, 'courses_title2')}</span>
            </h2>
            <p className="font-body text-lg text-purple-500 max-w-xl mx-auto">{t(lang, 'courses_desc')}</p>
          </FadeIn>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((course, i) => (
              <FadeIn key={course.titleKey} delay={i * 0.1} className="h-full">
                <motion.div
                  className={`card-hover flex h-full min-h-[14.5rem] flex-col bg-gradient-to-br ${course.color} border ${course.border} rounded-3xl p-6 cursor-pointer`}
                  whileHover={{ scale: 1.03 }}
                >
                  <motion.div className="mb-4 flex h-16 items-center" whileHover={{ rotate: [0, -10, 10, 0], scale: 1.2 }} transition={{ duration: 0.4 }}>
                    <img src={course.image} alt="" aria-hidden="true" className="h-20 w-20 object-contain" />
                  </motion.div>
                  <h3 className="font-display font-bold text-xl text-purple-700 mb-2">{t(lang, course.titleKey)}</h3>
                  <p className="font-body text-purple-500 text-sm leading-relaxed flex-1">
                    {course.titleKey === 'dash_lessons'
                      ? (lang === 'ru' ? 'Яркие уроки, которые детям действительно нравятся' :
                         lang === 'ua' ? 'Яскраві уроки, які дітям дійсно подобаються' :
                         'Engaging lessons kids truly love')
                      : t(lang, course.descKey)}
                  </p>
                </motion.div>
              </FadeIn>
            ))}
          </div>

          {/* Free trial CTA */}
          <FadeIn delay={0.3} className="mt-10">
            <div className="glass rounded-3xl p-6 flex flex-col sm:flex-row items-center gap-4 border border-pink-100">
              <img src={HOME_STICKERS.gift} alt="" aria-hidden="true" className="h-12 w-12 shrink-0 object-contain" />
              <div className="flex-1 text-center sm:text-left">
                <h4 className="font-display font-bold text-xl text-purple-700 mb-1">
                  {lang === 'ru' && 'Запишитесь на бесплатный пробный урок!'}
                  {lang === 'en' && 'Sign up for a free trial lesson!'}
                  {lang === 'ua' && 'Запишіться на безкоштовний пробний урок!'}
                </h4>
                <p className="font-body text-sm text-purple-500">
                  {lang === 'ru' && 'Заполните короткую заявку — мы подберём удобное время и подтвердим детали'}
                  {lang === 'en' && 'Complete a short request — we will find a convenient time and confirm the details'}
                  {lang === 'ua' && 'Заповніть коротку заявку — ми підберемо зручний час і підтвердимо деталі'}
                </p>
              </div>
              <Link to="/trial-booking"
                className="btn-magic px-6 py-3 text-white font-display font-bold text-sm flex-shrink-0"
                style={{ backgroundImage: 'linear-gradient(90deg, #b54df2, #9742f5, #7040ed)' }}>
                {lang === 'ru' ? 'Записаться бесплатно' : lang === 'ua' ? 'Записатися безкоштовно' : 'Book for free'}
              </Link>
            </div>
          </FadeIn>

          {/* CTA banner */}
          <FadeIn delay={0.4} className="mt-8">
            <div className="rounded-3xl p-8 md:p-12 text-center text-white relative overflow-hidden"
              style={{ background: 'linear-gradient(135deg, #FF8DC7 0%, #C8B3FF 50%, #7EC8FF 100%)' }}>
              <div className="absolute inset-0 opacity-10">
                {[...Array(20)].map((_, i) => (
                  <div key={i} className="absolute text-white text-2xl" style={{ left: `${(i * 5.3) % 100}%`, top: `${(i * 7.1) % 100}%`, opacity: 0.3 }}>✨</div>
                ))}
              </div>
              <div className="relative z-10">
                <h3 className="mb-4 flex items-center justify-center gap-2 font-display text-3xl font-black md:text-4xl">
                  <span>{t(lang, 'courses_cta_title')}</span>
                  <img src={HOME_STICKERS.rocket} alt="" aria-hidden="true" className="h-10 w-10 object-contain" />
                </h3>
                <p className="font-body text-white/90 text-lg mb-8 max-w-md mx-auto">{t(lang, 'courses_cta_desc')}</p>
                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                  <Link to="/trial-booking"
                    className="bg-white text-purple-600 font-display font-bold px-8 py-4 rounded-full hover:scale-105 transition-transform shadow-lg inline-flex items-center gap-2 justify-center">
                    {t(lang, 'courses_telegram')}
                  </Link>
                  <a href="https://t.me/vetoschool_bot" target="_blank" rel="noopener noreferrer"
                    className="bg-white/20 border-2 border-white text-white font-display font-bold px-8 py-4 rounded-full hover:bg-white/30 transition-all inline-flex items-center justify-center">
                    {t(lang, 'hero_contact')}
                  </a>
                </div>
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ===== SHOWCASE ===== */}
      <section className="section-purple py-24 px-4 relative overflow-hidden" ref={showcaseRef}>
        <div className="max-w-6xl mx-auto">
          <FadeIn className="text-center mb-20">
            <h2 className="font-display font-black text-4xl md:text-5xl text-purple-700 mb-4">
              {t(lang, 'showcase_title')}
              <span className="bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">{t(lang, 'showcase_title2')}</span>
              <br />{t(lang, 'showcase_title3')}
            </h2>
          </FadeIn>

          <motion.div style={{ scale: showcaseScale, opacity: showcaseOpacity }} className="grid md:grid-cols-2 gap-8 items-center">
            <div className="space-y-6">
              {[
                { image: HOME_STICKERS.rainbow, tk: 'showcase_visual' as const, dk: 'showcase_visual_desc' as const },
                { image: HOME_STICKERS.musicNote, tk: 'showcase_music' as const, dk: 'showcase_music_desc' as const },
                { image: HOME_STICKERS.gamepad, tk: 'showcase_game' as const, dk: 'showcase_game_desc' as const },
              ].map((item, i) => (
                <motion.div key={item.tk} initial={{ opacity: 0, x: -40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}
                  transition={{ delay: i * 0.15, duration: 0.6 }} className="flex items-start gap-4 glass rounded-2xl p-5 card-hover">
                  <img src={item.image} alt="" aria-hidden="true" className="h-16 w-16 shrink-0 object-contain" />
                  <div>
                    <h4 className="font-display font-bold text-purple-700 text-lg">{t(lang, item.tk)}</h4>
                    <p className="font-body text-purple-500 text-sm mt-1">{t(lang, item.dk)}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            <motion.div initial={{ opacity: 0, x: 40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.8 }}>
              <div ref={showcaseVideoRef} className="relative h-[23rem] overflow-hidden rounded-3xl bg-purple-950">
                <audio ref={showcaseAudioRef} preload="auto">
                  <source src="/home/welcome-to-vetoschool.mp3" type="audio/mpeg" />
                </audio>
                <video
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="auto"
                  className="absolute inset-0 h-full w-full object-cover"
                  aria-label="Vetoschool learning preview"
                >
                  <source src="/home/showcase-loop.m4v" type="video/x-m4v" />
                </video>
                {audioNeedsInteraction && (
                  <button
                    type="button"
                    onClick={() => {
                      const audio = showcaseAudioRef.current;
                      if (audio) void audio.play().then(() => setAudioNeedsInteraction(false)).catch(() => setAudioNeedsInteraction(true));
                    }}
                    className="absolute bottom-4 right-4 z-10 rounded-full bg-white/90 px-4 py-2 font-body text-sm font-semibold text-purple-700 shadow-lg backdrop-blur transition hover:bg-white"
                  >
                    {lang === 'ru' ? 'Включить музыку' : lang === 'ua' ? 'Увімкнути музику' : 'Turn on music'}
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ===== CTA ===== */}
      <section className="py-24 px-4 relative overflow-hidden">
        <div className="absolute inset-0 animate-gradient"
          style={{ background: 'linear-gradient(135deg, #FFB3D1, #C8B3FF, #B3D9FF, #B3F0E0)', backgroundSize: '300% 300%' }} />
        <div className="relative z-10 max-w-3xl mx-auto text-center">
          <FadeIn>
            <motion.div animate={{ rotate: [0, 10, -10, 0], scale: [1, 1.1, 1] }} transition={{ duration: 4, repeat: Infinity }} className="mb-6">
              <img src={HOME_STICKERS.rocket} alt="" aria-hidden="true" className="mx-auto h-24 w-24 object-contain md:h-28 md:w-28" />
            </motion.div>
            <h2 className="font-display font-black text-4xl md:text-6xl text-white mb-6" style={{ textShadow: '0 2px 20px rgba(150,100,200,0.3)' }}>
              {t(lang, 'cta_title')}
            </h2>
            <p className="font-body text-white/90 text-xl mb-2 leading-relaxed">{t(lang, 'cta_desc')}</p>
            <p className="font-body text-white/80 text-lg mb-10">{t(lang, 'cta_desc2')}</p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to="/trial-booking">
                <button className="bg-white text-purple-600 font-display font-black text-xl px-12 py-5 rounded-full hover:scale-105 transition-transform shadow-2xl">
                  {t(lang, 'cta_free')}
                </button>
              </Link>
              <a href="https://t.me/vetoschool_bot" target="_blank" rel="noopener noreferrer"
                className="bg-white/20 border-2 border-white text-white font-display font-bold text-xl px-12 py-5 rounded-full hover:bg-white/30 transition-all inline-flex items-center gap-2 justify-center">
                <img src={HOME_STICKERS.telegramPlane} alt="" aria-hidden="true" className="h-8 w-8 object-contain" />
                <span>{t(lang, 'cta_telegram')}</span>
              </a>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ===== FOOTER ===== */}
      <Footer lang={lang} />
    </div>
  );
}
