import { useState } from 'react';
import { InteractiveHeader, InteractiveUnits, type InteractiveProgress } from '../components/InteractiveLessonMap';
import type { Unit, Lesson } from '../lib/workbooks';
import type { Lang } from '../lib/i18n';
const units: Unit[] = ['English Start', 'My Family', 'My Day', 'Food', 'My Home', 'Animals'].map((title, i) => ({ id: `unit-${i}`, workbook_id: 'preview', title, unit_number: i + 1 }));
const titles = ['Hello!', 'Letters', 'Numbers', 'Colors', 'My Things', 'Review'];
const types: Lesson['type'][] = ['class_task', 'grammar', 'practice', 'practice', 'homework', 'checkpoint'];
const lessons = Object.fromEntries(units.map(unit => [unit.id, titles.map((title, i) => ({ id: `${unit.id}-${i}`, unit_id: unit.id, title: unit.id === 'unit-0' ? title : `${unit.title} ${i + 1}`, lesson_number: i + 1, order: i, type: types[i], stars_reward: 5 }))]));
const progress: InteractiveProgress = Object.fromEntries([5, 4, 5, 4].map((stars, i) => [`unit-0-${i}`, { completed_at: '2026-10-13', stars_awarded: stars }]));
export default function InteractivePreview() {
  const [lang, setLang] = useState<Lang>('ua');
  const [message, setMessage] = useState('');
  const [dark, setDark] = useState(false);
  return <div className={dark ? 'dark' : ''}><div className="min-h-screen bg-gradient-to-br from-pink-50 via-purple-50 to-indigo-50 dark:from-slate-950 dark:via-purple-950 dark:to-slate-900">
    <header className="border-b border-white/70 bg-white/50 dark:bg-slate-900/60"><div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-5"><b className="text-xl text-purple-600">Vetoschool</b><div className="flex gap-3 text-sm text-purple-500"><button onClick={() => setDark(!dark)}>☀ / ☾</button>{(['ru', 'en', 'ua'] as const).map(value => <button key={value} onClick={() => setLang(value)}>{value.toUpperCase()}</button>)}<span>⭐ 33 · Nastya</span></div></div></header>
    <main className="mx-auto max-w-7xl px-4 py-6">
      <InteractiveHeader lang={lang} />
      <nav className="mb-8 flex gap-2 overflow-x-auto pb-1" aria-label="Preview navigation">
        {['overview', 'interactive', 'lessons', 'homework', 'schedule', 'practice', 'grammar', 'listening'].map((tab, i) => <div key={tab} className={`flex shrink-0 items-center gap-2 rounded-2xl px-4 py-3 ${i === 1 ? 'bg-gradient-to-r from-pink-300 to-purple-400 text-white' : 'bg-white/70 text-purple-500 dark:bg-white/10'}`}><img className="h-7 w-7 object-contain" src={`/dashboard/menu-icons/${tab}.png`} alt=""/>{({overview:'Огляд',interactive:'Інтерактив',lessons:'Уроки',homework:'Домашні завдання',schedule:'Розклад',practice:'Практика',grammar:'Граматика',listening:'Аудіювання'})[tab]}</div>)}
      </nav>
      <InteractiveUnits units={units} lessons={lessons} progress={progress} hasAccess lang={lang} onOpen={lesson => setMessage(`Preview: ${lesson.title}`)}/>
      <p className="mt-5 text-center text-xs text-purple-400">Local preview · sample data · {message}</p>
    </main>
  </div></div>;
}
