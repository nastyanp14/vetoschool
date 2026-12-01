import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Activity, Eye, RefreshCw } from 'lucide-react';
import { useLiveEventTasks } from '@/hooks/useLiveEventTasks';
import LiveEventDetails from './LiveEventDetails';
import {
  LiveEvent, LiveSession, listLiveEvents, listLiveSessions,
  subscribeLiveSessionEvents, subscribeLiveSessions,
} from '../lib/live';
import { Lang } from '../lib/i18n';
import './teacher/TeacherLiveLessons.css';

const copyByLang = {
  ru: {
    lang: 'ru' as Lang,
    activeSessions: 'Активные сессии',
    activityLog: 'Журнал действий',
    noLiveSessions: 'Пока никто не проходит интерактивный урок.',
    noLiveEvents: 'Событий пока нет.',
    refresh: 'Обновить',
    liveNeedsDb: 'Live-режим ждёт доступ к таблицам Supabase.',
    student: 'Ученик',
  },
  ua: {
    lang: 'ua' as Lang,
    activeSessions: 'Активні сесії',
    activityLog: 'Журнал дій',
    noLiveSessions: 'Поки ніхто не проходить інтерактивний урок.',
    noLiveEvents: 'Подій поки немає.',
    refresh: 'Оновити',
    liveNeedsDb: 'Live-режим очікує доступ до таблиць Supabase.',
    student: 'Учень',
  },
  en: {
    lang: 'en' as Lang,
    activeSessions: 'Active sessions',
    activityLog: 'Activity log',
    noLiveSessions: 'No one is taking an interactive lesson yet.',
    noLiveEvents: 'No events yet.',
    refresh: 'Refresh',
    liveNeedsDb: 'Live mode is waiting for Supabase table access.',
    student: 'Student',
  },
};

function formatLiveEvent(event: LiveEvent, lang: Lang) {
  const dict = {
    ru: {
      lesson_opened: 'открыл урок',
      task_opened: 'перешёл к заданию',
      choice_selected: 'выбрал вариант',
      answer_correct: 'ответил правильно',
      answer_wrong: 'ошибся',
      undo: 'отменил действие',
      lesson_completed: 'завершил урок',
      teacher_hint: 'учитель отправил подсказку',
      hint_requested: 'попросил подсказку', reset_requested: 'начал задание заново', speech_started: 'начал говорить', speech_error: 'не удалось распознать речь',
    },
    ua: {
      lesson_opened: 'відкрив урок',
      task_opened: 'перейшов до завдання',
      choice_selected: 'обрав варіант',
      answer_correct: 'відповів правильно',
      answer_wrong: 'помилився',
      undo: 'скасував дію',
      lesson_completed: 'завершив урок',
      teacher_hint: 'учитель надіслав підказку',
      hint_requested: 'попросив підказку', reset_requested: 'почав завдання заново', speech_started: 'почав говорити', speech_error: 'не вдалося розпізнати мовлення',
    },
    en: {
      lesson_opened: 'opened the lesson',
      task_opened: 'opened a task',
      choice_selected: 'selected an option',
      answer_correct: 'answered correctly',
      answer_wrong: 'made a mistake',
      undo: 'undid an action',
      lesson_completed: 'completed the lesson',
      teacher_hint: 'teacher sent a hint',
      hint_requested: 'requested a hint', reset_requested: 'restarted the task', speech_started: 'started speaking', speech_error: 'speech recognition failed',
    },
  }[lang];
  return dict[event.event_type as keyof typeof dict] || event.event_type;
}


export default function LiveLessonMonitor({ users, lang = 'ru', restrictToUsers = false }: {
  users: readonly { id: string; name: string }[];
  lang?: Lang;
  /** Teachers see their assigned students; administrators see every visible session. */
  restrictToUsers?: boolean;
}) {
  const copy = copyByLang[lang];
  const [sessions, setSessions] = useState<LiveSession[]>([]);
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const studentIds = useMemo(() => restrictToUsers ? new Set(users.map(student => student.id)) : null, [users, restrictToUsers]);
  const activeSessions = useMemo(
    () => sessions.filter(session => session.status === 'active' && (!studentIds || studentIds.has(session.student_id))),
    [sessions, studentIds],
  );
  const activeSession = activeSessions.find(session => session.id === activeSessionId) || activeSessions[0] || null;
  const activeSessionEventId = activeSession?.id || null;
  const liveTasks = useLiveEventTasks(activeSession?.lesson_id, events);

  const loadSessions = useCallback(async () => {
    try {
      setError('');
      const list = await listLiveSessions();
      setSessions(list);
      const first = list.find(session => session.status === 'active' && (!studentIds || studentIds.has(session.student_id)));
      setActiveSessionId(current => {
        if (!first) return null;
        return current && list.some(session => session.id === current && session.status === 'active' && (!studentIds || studentIds.has(session.student_id))) ? current : first.id;
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      setError(message ? `${copy.liveNeedsDb} (${message})` : copy.liveNeedsDb);
    } finally {
      setLoading(false);
    }
  }, [copy.liveNeedsDb, studentIds]);

  const loadEvents = useCallback(async (sessionId: string) => {
    try {
      setEvents(await listLiveEvents(sessionId));
    } catch {
      setEvents([]);
    }
  }, []);

  useEffect(() => {
    void loadSessions();
    const unsubscribe = subscribeLiveSessions(() => void loadSessions());
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void loadSessions();
    };
    window.addEventListener('focus', refreshWhenVisible);
    return () => { window.removeEventListener('focus', refreshWhenVisible); unsubscribe(); };
  }, [loadSessions]);

  useEffect(() => {
    if (!activeSessionEventId) {
      setEvents([]);
      return;
    }
    void loadEvents(activeSessionEventId);
    const unsubscribe = subscribeLiveSessionEvents(activeSessionEventId, event => {
      setEvents(prev => [event, ...prev.filter(item => item.id !== event.id)].slice(0, 80));
    });
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void loadEvents(activeSessionEventId);
    };
    window.addEventListener('focus', refreshWhenVisible);
    return () => { window.removeEventListener('focus', refreshWhenVisible); unsubscribe(); };
  }, [activeSessionEventId, loadEvents]);

  const nameFor = (session: LiveSession) => {
    const student = users.find(item => item.id === session.student_id);
    return session.student_name || student?.name || copy.student;
  };

  return (
    <section className="teacher-live overflow-hidden rounded-[26px] border border-white/80 bg-white/75 p-0 shadow-[0_14px_40px_rgba(126,87,194,0.07)] backdrop-blur-xl dark-panel-soft">
      {error ? (
        <div className="teacher-live__error m-5 rounded-3xl border border-yellow-200 bg-yellow-50 p-4 font-body text-sm font-700 text-yellow-800">
          <div className="mb-3">{error}</div>
          <button type="button" onClick={() => void loadSessions()} className="inline-flex items-center justify-center gap-1.5 rounded-full border border-amber-100 bg-white/80 px-3 py-1.5 font-body text-xs font-900 text-amber-600 shadow-sm transition hover:border-amber-200 hover:bg-amber-50/80"><RefreshCw className="h-4 w-4" />{copy.refresh}</button>
        </div>
      ) : (
        <div className="teacher-live__grid grid gap-4 p-5 lg:grid-cols-[330px_1fr]">
          <div className="teacher-live__panel rounded-3xl border border-purple-100 bg-white/65 p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="font-display text-xl font-black text-purple-700">{copy.activeSessions}</h3>
              <button type="button" onClick={() => void loadSessions()} className="teacher-live__refresh rounded-2xl bg-purple-100 p-2 text-purple-500 transition hover:bg-purple-200" title={copy.refresh}>
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
            {loading ? (
              <div className="teacher-live__empty"><SmallMessage text="..." /></div>
            ) : activeSessions.length ? (
              <div className="space-y-2">
                {activeSessions.map(session => {
                  const active = activeSession?.id === session.id;
                  return (
                    <button
                      key={session.id}
                      type="button"
                      onClick={() => setActiveSessionId(session.id)}
                      aria-pressed={active}
                      className={`teacher-live__session w-full rounded-3xl border p-3 text-left transition-colors ${active ? 'border-purple-400 bg-purple-100 shadow-sm' : 'border-purple-100 bg-white/80 hover:border-purple-300 hover:bg-purple-50/60'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-body text-sm font-900 text-purple-700">{nameFor(session)}</div>
                        <span className="teacher-live__status rounded-full bg-green-100 px-2.5 py-1 font-body text-[11px] font-900 text-green-600">{session.status}</span>
                      </div>
                      <div className="mt-1 truncate font-body text-xs text-purple-400">{session.lesson_title || session.lesson_id}</div>
                      <div className="mt-2 font-body text-[11px] text-purple-300">{new Date(session.last_seen_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>
                    </button>
                  );
                })}
              </div>
            ) : <div className="teacher-live__empty"><SmallMessage text={copy.noLiveSessions} /></div>}
          </div>
          <div className="space-y-4">
            <div className="teacher-live__panel rounded-3xl border border-purple-100 bg-white/65 p-4">
              <div className="mb-3 flex items-center gap-2">
                <Activity className="h-5 w-5 text-pink-400" />
                <h3 className="font-display text-xl font-black text-purple-700">{copy.activityLog}</h3>
              </div>
              {events.length ? (
                <div className="teacher-live__events max-h-80 space-y-2 overflow-y-auto pr-1">
                  {events.map(event => (
                    <motion.div
                      key={event.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      whileHover={{ x: 3, transition: { duration: 0.1 } }}
                      data-tone={event.actor_role === 'teacher' ? 'hint' : event.event_type === 'answer_wrong' ? 'wrong' : event.event_type === 'answer_correct' ? 'correct' : 'default'}
                      className={`teacher-live__event rounded-3xl border px-4 py-3 ${event.actor_role === 'teacher' ? 'border-yellow-200 bg-yellow-50' : event.event_type === 'answer_wrong' ? 'border-rose-200 bg-rose-50' : event.event_type === 'answer_correct' ? 'border-emerald-200 bg-emerald-50' : 'border-purple-100 bg-white/80'}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-2">
                          <Eye className="mt-0.5 h-4 w-4 shrink-0 text-purple-400" />
                          <div className="min-w-0">
                            <div className="font-body text-sm font-900 text-purple-700">{formatLiveEvent(event, copy.lang)}</div>
                            <LiveEventDetails event={event} lang={copy.lang} tasks={liveTasks} />
                          </div>
                        </div>
                        <div className="shrink-0 font-body text-[11px] text-purple-300">{new Date(event.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              ) : <div className="teacher-live__empty"><SmallMessage text={copy.noLiveEvents} /></div>}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function SmallMessage({ text }: { text: string }) {
  return <div className="rounded-2xl border border-purple-100 bg-white/65 p-4 font-body text-sm text-purple-400 shadow-sm">{text}</div>;
}
