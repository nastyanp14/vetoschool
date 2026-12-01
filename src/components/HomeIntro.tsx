import { Check, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Lang, t } from '../lib/i18n';
import { useTheme } from '../lib/theme';
import './HomeIntro.css';

const copy = {
  ru: {
    description: 'Увлекательные уроки, заботливые преподаватели и современная платформа. Здесь дети говорят на английском с первого урока!',
    courses: 'Наши курсы', years: 'лет',
    courseDescriptions: ['Первые шаги в английском через игру и творчество', 'Увлекательные уроки и уверенное развитие', 'Глубже в язык, больше возможностей', 'Уверенный уровень A1\nи первые диалоги', 'Больше практики,\nуверенное общение'],
    why: 'Почему дети выбирают',
    reasons: ['Интересные и современные уроки', 'Дружелюбная атмосфера без стресса', 'Развитие уверенности в себе', 'Поддержка и мотивация на каждом этапе'],
    testTitle: 'Узнайте уровень ребёнка',
    testDescription: 'Пройдите короткий тест по английскому — найдём подходящую точку старта!',
    testButton: 'Пройти тест на уровень',
  },
  ua: {
    description: 'Цікаві уроки, турботливі викладачі та сучасна платформа. Тут діти говорять англійською з першого уроку!',
    courses: 'Наші курси', years: 'років',
    courseDescriptions: ['Перші кроки в англійській через гру та творчість', 'Захопливі уроки та впевнений розвиток', 'Глибше в мову, більше можливостей', 'Впевнений рівень A1 і перші діалоги', 'Більше практики, впевнене спілкування'],
    why: 'Чому діти обирають',
    reasons: ['Цікаві та сучасні уроки', 'Дружня атмосфера без стресу', 'Розвиток впевненості в собі', 'Підтримка й мотивація на кожному етапі'],
    testTitle: 'Дізнайтеся рівень дитини',
    testDescription: 'Пройдіть короткий тест з англійської — знайдемо відповідну точку старту!',
    testButton: 'Пройти тест на рівень',
  },
  en: {
    description: 'Engaging lessons, caring teachers, and a modern platform. Here, children speak English from their very first lesson!',
    courses: 'Our courses', years: 'years',
    courseDescriptions: ['First steps in English through play and creativity', 'Engaging lessons and confident progress', 'Deeper learning, more possibilities', 'Build confidence at A1 and start conversations', 'More practice, confident communication'],
    why: 'Why children choose',
    reasons: ['Engaging, modern lessons', 'A friendly, stress-free atmosphere', 'Building confidence', 'Support and motivation at every step'],
    testTitle: 'Find your child’s level',
    testDescription: 'Take a short English test — let’s find the right place to start!',
    testButton: 'Take the level test',
  },
} satisfies Record<Lang, object>;

const courses = [
  { name: 'Mini', age: '5–6', image: 'course-mini.png', darkImage: 'course-mini-dark.png' },
  { name: 'Kids', age: '7–9', image: 'course-kids.png', darkImage: 'course-kids-dark.png' },
  { name: 'Junior', age: '10–12', image: 'course-junior.png', darkImage: 'course-junior-dark.png' },
  { name: 'Kids A1', age: '7–9', image: 'course-kids-a1.png', darkImage: 'course-kids-a1-dark.png', width: 1185, height: 1327 },
  { name: 'Junior A1', age: '10–12', image: 'course-junior-a1.png', darkImage: 'course-junior-a1-dark.png', width: 1171, height: 1343 },
];
const asset = (name: string) => `/home/redesign/${name}`;

/** The illustrated introduction ends before the existing About section. */
export default function HomeIntro({ lang }: { lang: Lang }) {
  const text = copy[lang];
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <div className="home-intro">
      <section id="hero" className="home-intro__hero" aria-labelledby="home-intro-title">
        <img className="home-intro__scene" src={asset(isDark ? 'hero-dark.png' : 'hero.png')} alt="" aria-hidden="true" width="1977" height="795" fetchPriority="high" />
        <div className="home-intro__hero-inner">
          <div className="home-intro__copy">
            <p className="home-intro__badge">
              <img src="/home/hero-graduation-cap.png" alt="" width="32" height="32" />
              <span>{t(lang, 'hero_subtitle').replace(/✨/g, '').trim()}</span>
            </p>
            <h1 id="home-intro-title" className="home-intro__title">Vetoschool</h1>
            <p className="home-intro__description font-body text-purple-500">{text.description}</p>
            <div className="home-intro__actions">
              <Link to="/trial-booking" className="home-intro__button home-intro__button--primary button-auto-animate">
                <img src="/home/hero-trial-rocket.png" alt="" width="32" height="32" />
                <span>{t(lang, 'hero_cta').replace(/🚀/g, '').replace(/✨/g, '').trim()}</span>
              </Link>
              <a href="https://t.me/vetoschool_bot" target="_blank" rel="noopener noreferrer" className="home-intro__button home-intro__button--telegram">
                <img src="/home/telegram-button-icon.png" alt="" width="30" height="30" />
                <span>{t(lang, 'hero_contact').replace(/✨/g, '').trim()}</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="home-intro__course-panel" aria-labelledby="home-intro-courses">
        <div className="home-intro__courses">
          <h2 id="home-intro-courses">{text.courses}</h2>
          <div className="home-intro__course-grid">
            {courses.map((course, index) => (
              <Link to="/trial-booking" className={`home-intro__course home-intro__course--${course.name.toLowerCase().replace(/ /g, '-')}`} key={course.name}>
                <img className="home-intro__course-image" src={asset(isDark ? course.darkImage : course.image)} alt="" width={course.width ?? (index === 0 ? 1319 : 1198)} height={course.height ?? (index === 0 ? 1192 : 1313)} />
                <span className="home-intro__age">{course.age} {text.years}</span>
                <div className="home-intro__course-copy">
                  <h3>{course.name}</h3>
                  <p className="text-purple-700">{text.courseDescriptions[index]}</p>
                </div>
                <span className="home-intro__course-arrow"><ChevronRight size={20} aria-hidden="true" /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="home-intro__why" aria-labelledby="home-intro-why">
        <div className="home-intro__why-copy">
          <h2 id="home-intro-why" className="text-purple-700">{text.why}<br /><span>Vetoschool?</span></h2>
          <ul>
            {text.reasons.map(reason => <li key={reason}><span className="home-intro__check"><Check size={17} strokeWidth={3} aria-hidden="true" /></span><span>{reason}</span></li>)}
          </ul>
        </div>
        <img className="home-intro__why-art" src={asset(isDark ? 'why-owls-dark.png' : 'why-owls.png')} alt="" aria-hidden="true" width="1536" height="1024" />
        <div className="home-intro__test">
          <h3><span aria-hidden="true"><img src={asset('level-blocks.png')} alt="" width="30" height="30" /></span>{text.testTitle}</h3>
          <p>{text.testDescription}</p>
          <a href="https://vetoschool.eu/trial-booking" className="home-intro__button home-intro__button--primary">
            <span>{text.testButton}</span>
          </a>
        </div>
      </section>
    </div>
  );
}
