import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, BookOpen, Brain, Check, Clock3, GraduationCap, Lightbulb, Menu, MessageCircle, Mic, Mic2, Pencil, Plus, RotateCcw, Send, Sparkles, Square, Trash2, X } from 'lucide-react';
import type { Lang } from '@/lib/i18n';
import ConfirmActionModal from '@/components/ConfirmActionModal';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { aiTutorCopy, type AiTutorCopyKey } from './copy';
import { AITutorService, buildStudentContext, checkTutorExercise, TutorConnectionError, deleteServerConversation, loadConversations, loadServerConversations, saveConversations, saveServerConversations, type TutorRequest, type TutorScenario } from './service';
import type { Conversation, Exercise, TutorBlock, TutorMessage } from './types';
import { useVoiceInput } from './useVoiceInput';
import './AiTutor.css';

type Props = { userId: string; userName: string; lang: Lang };
const service = new AITutorService();
const vitoAvatarSrc = '/ai-tutor/vito-avatar-ring.png';

function VitoAvatar({ className }: { className: string }) {
  return <span className={className} aria-hidden="true"><img className="ai-tutor__avatar-light" src={vitoAvatarSrc} alt="" /><img className="ai-tutor__avatar-dark" src="/ai-tutor/vito-avatar-dark-ring.png" alt="" /></span>;
}

const makeMessage = (role: TutorMessage['role'], blocks: TutorBlock[]): TutorMessage => ({ id: crypto.randomUUID(), role, blocks, createdAt: new Date().toISOString() });
const cards = [
  { key: 'explain', icon: BookOpen, tone: 'lavender', scenario: 'there_is' }, { key: 'practice', icon: Brain, tone: 'mint', scenario: 'present_simple' },
  { key: 'talk', icon: MessageCircle, tone: 'peach', scenario: 'family' }, { key: 'homework', icon: Lightbulb, tone: 'butter', scenario: 'present_simple' },
  { key: 'vocabulary', icon: GraduationCap, tone: 'blue', scenario: 'animals' }, { key: 'test', icon: Sparkles, tone: 'pink', scenario: 'colors' },
] as const;
const starterTopics: { scenario: TutorScenario; key: AiTutorCopyKey }[] = [
  { scenario: 'there_is', key: 'there' }, { scenario: 'present_simple', key: 'simple' }, { scenario: 'animals', key: 'animals' }, { scenario: 'family', key: 'family' }, { scenario: 'colors', key: 'colors' },
];

export default function AiTutor({ userId, userName, lang }: Props) {
  const copy = aiTutorCopy[lang];
  const [conversations, setConversations] = useState<Conversation[]>(() => loadConversations(userId));
  const [activeId, setActiveId] = useState<string | null>(() => loadConversations(userId)[0]?.id ?? null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [historyUserId, setHistoryUserId] = useState(userId);
  const [serverReady, setServerReady] = useState(false);
  const [chatAction, setChatAction] = useState<{ type: 'rename' | 'delete'; conversation: Conversation } | null>(null);
  const [chatTitle, setChatTitle] = useState('');
  const [actionOpen, setActionOpen] = useState(false);
  const threadRef = useRef<HTMLDivElement>(null);
  const revisionRef = useRef(0);
  const serverQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const controllerRef = useRef<AbortController | null>(null);
  const active = conversations.find(item => item.id === activeId) ?? null;
  const voice = useVoiceInput({ lang, scope: `${userId}:${activeId}`, disabled: busy || !active, input, setInput });
  const topicNames = useMemo(() => Object.fromEntries(starterTopics.map(item => [item.scenario, copy[item.key]])) as Record<TutorScenario, string>, [copy]);
  const conversationGroups = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
    const groups: { key: 'today' | 'yesterday' | 'earlier'; conversations: Conversation[] }[] = [
      { key: 'today', conversations: [] }, { key: 'yesterday', conversations: [] }, { key: 'earlier', conversations: [] },
    ];
    [...conversations].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)).forEach(item => {
      const updated = Date.parse(item.updatedAt);
      groups[updated >= today.getTime() ? 0 : updated >= yesterday.getTime() ? 1 : 2].conversations.push(item);
    });
    return groups.filter(group => group.conversations.length > 0);
  }, [conversations]);


  useEffect(() => {
    let alive = true;
    // A late history response must not replace edits made while it was loading.
    const revision = revisionRef.current;
    const local = loadConversations(userId);
    setHistoryUserId(userId); setConversations(local); setActiveId(local[0]?.id ?? null); setServerReady(false);
    void loadServerConversations(userId).then(result => {
      if (!alive) return;
      if (result.available && result.conversations.length > 0 && revisionRef.current === revision) {
        setConversations(result.conversations); setActiveId(result.conversations[0]?.id ?? null);
      }
      setServerReady(result.available);
    }).catch(() => { if (alive) setServerReady(false); });
    return () => { alive = false; controllerRef.current?.abort(); };
  }, [userId]);
  useEffect(() => {
    if (historyUserId !== userId) return;
    try { saveConversations(userId, conversations); setSaveError(false); }
    catch { setSaveError(true); }
  }, [userId, historyUserId, conversations]);
  useEffect(() => {
    if (!serverReady || busy || historyUserId !== userId) return;
    const timer = window.setTimeout(() => {
      serverQueueRef.current = serverQueueRef.current.catch(() => undefined).then(() => saveServerConversations(userId, conversations)).catch(() => setSaveError(true));
    }, 450);
    return () => window.clearTimeout(timer);
  }, [userId, historyUserId, conversations, serverReady, busy]);
  useEffect(() => {
    const thread = threadRef.current;
    if (thread) thread.scrollTo({ top: thread.scrollHeight, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }, [activeId, active?.messages, busy]);

  const updateConversation = (id: string, updater: (conversation: Conversation) => Conversation) => {
    revisionRef.current += 1;
    setConversations(current => current.map(item => item.id === id ? updater(item) : item));
  };
  const errorText = (error: unknown) => {
    if (error instanceof TutorConnectionError) {
      if (['UNAUTHORIZED', 'STUDENT_REQUIRED'].includes(error.code)) return copy.authError;
      if (['RATE_LIMIT', 'QUEUE_FULL', 'ALREADY_GENERATING'].includes(error.code)) return copy.rateError;
      if (['INVALID_MODEL_RESPONSE', 'CONTENT_BLOCKED', 'UNEXPECTED_THINKING', 'INCOMPLETE_MODEL_RESPONSE', 'INVALID_RESPONSE'].includes(error.code)) return copy.generationError;
      if (error.code === 'EXERCISE_EXPIRED') return copy.exerciseExpired;
    }
    return copy.connectionError;
  };
  const generate = async (id: string, text: string, history: TutorMessage[], scenario?: TutorScenario, kind?: TutorRequest['kind']) => {
    const controller = new AbortController(); controllerRef.current = controller; setBusy(true);
    const reply = makeMessage('tutor', []);
    const putReply = (blocks: TutorBlock[]) => updateConversation(id, current => ({ ...current,
      messages: current.messages.some(m => m.id === reply.id) ? current.messages.map(m => m.id === reply.id ? { ...reply, blocks } : m) : [...current.messages, { ...reply, blocks }],
      updatedAt: new Date().toISOString(),
    }));
    try {
      for await (const blocks of service.stream({ text, scenario, kind, history, context: buildStudentContext(lang), signal: controller.signal })) {
        if (controller.signal.aborted) return;
        putReply(blocks);
      }
    } catch (error) {
      if (!controller.signal.aborted) putReply([{ type: 'text', text: errorText(error) }]);
    } finally {
      if (controllerRef.current === controller) { controllerRef.current = null; setBusy(false); }
    }
  };
  const launch = async (scenario: TutorScenario, title?: string, kind?: TutorRequest['kind']) => {
    if (busy || controllerRef.current) return;
    const promptByScenario: Record<TutorScenario, string> = { there_is: 'Please explain There is and There are.', present_simple: 'Please help me practice Present Simple.', animals: 'Let’s review animal vocabulary.', family: 'Let’s talk about my family.', colors: 'Test my knowledge of colors.' };
    const now = new Date().toISOString();
    const text = promptByScenario[scenario];
    const conversation: Conversation = { id: crypto.randomUUID(), title: title ?? topicNames[scenario], createdAt: now, updatedAt: now, messages: [makeMessage('student', [{ type: 'text', text }])] };
    revisionRef.current += 1;
    setConversations(current => [conversation, ...current]); setActiveId(conversation.id); setDrawerOpen(false);
    await generate(conversation.id, text, [], scenario, kind);
  };
  const createBlankChat = () => {
    stopGeneration(); revisionRef.current += 1;
    const now = new Date().toISOString(); const item: Conversation = { id: crypto.randomUUID(), title: copy.newChat, createdAt: now, updatedAt: now, messages: [] };
    setConversations(current => [item, ...current]); setActiveId(item.id); setInput(''); setDrawerOpen(false);
  };
  const sendMessage = async (text = input, scenario?: TutorScenario) => {
    if (!active || !text.trim() || busy || controllerRef.current || text.trim().length > 1000) return;
    voice.cancel();
    const message = text.trim(); setInput('');
    updateConversation(active.id, current => ({ ...current, title: current.title === copy.newChat ? message.slice(0, 42) : current.title, messages: [...current.messages, makeMessage('student', [{ type: 'text', text: message }])], updatedAt: new Date().toISOString() }));
    await generate(active.id, message, active.messages, scenario);
  };
  const regenerateLast = async () => {
    if (!active || busy || controllerRef.current) return;
    const lastTutorIndex = active.messages.map(message => message.role).lastIndexOf('tutor');
    const studentIndex = active.messages.slice(0, lastTutorIndex).map(message => message.role).lastIndexOf('student');
    const prompt = active.messages[studentIndex]?.blocks.find(block => block.type === 'text');
    if (!prompt || prompt.type !== 'text') return;
    const exercise = active.messages[lastTutorIndex]?.blocks.find(block => block.type === 'exercise');
    const kind = exercise?.type === 'exercise' ? exercise.exercise.kind : 'text';
    updateConversation(active.id, current => ({ ...current, messages: current.messages.filter((_, index) => index !== lastTutorIndex) }));
    await generate(active.id, prompt.text, active.messages.slice(0, studentIndex), undefined,
      kind === 'multiple_choice' || kind === 'fill_blanks' || kind === 'true_false' ? kind : 'text');
  };
  const stopGeneration = () => { controllerRef.current?.abort(); controllerRef.current = null; setBusy(false); };
  const submitExercise = async (exercise: Exercise, answer: string) => {
    answer = answer.trim(); if (!answer || !active || busy || controllerRef.current || exercise.completed) return;
    const controller = new AbortController(); controllerRef.current = controller; setBusy(true);
    try {
      const result = await checkTutorExercise(exercise, answer, controller.signal);
      if (controller.signal.aborted) return;
      const audio = new Audio(result.correct ? '/sounds/correct-answer.mp3' : '/sounds/incorrect-answer.mp3'); void audio.play().catch(() => undefined);
      updateConversation(active.id, current => ({ ...current,
        messages: [...current.messages.map(message => ({ ...message, blocks: message.blocks.map(block => block.type === 'exercise' && block.exercise.id === exercise.id ? { ...block, exercise: result.exercise } : block) })), makeMessage('tutor', [{ type: 'feedback', text: result.feedback }])], updatedAt: new Date().toISOString(),
      }));
    } catch (error) {
      if (!controller.signal.aborted) updateConversation(active.id, current => ({ ...current, messages: [...current.messages, makeMessage('tutor', [{ type: 'text', text: errorText(error) }])], updatedAt: new Date().toISOString() }));
    } finally {
      if (controllerRef.current === controller) { controllerRef.current = null; setBusy(false); }
    }
  };
  const deleteConversation = (id: string) => {
    revisionRef.current += 1;
    if (activeId === id) stopGeneration();
    const remaining = conversations.filter(item => item.id !== id); setConversations(remaining);
    // Finish older saves before deletion so an in-flight upsert cannot restore it.
    serverQueueRef.current = serverQueueRef.current.catch(() => undefined).then(() => deleteServerConversation(userId, id)).catch(() => undefined);
    if (activeId === id) setActiveId(remaining[0]?.id ?? null);
    setActionOpen(false);
  };
  const renameConversation = () => {
    const title = chatTitle.trim();
    if (!title || chatAction?.type !== 'rename') return;
    updateConversation(chatAction.conversation.id, current => ({ ...current, title: title.slice(0, 64), updatedAt: new Date().toISOString() }));
    setActionOpen(false);
  };

  return <section className="ai-tutor" aria-label={copy.nav}>
    <aside className={`ai-tutor__history ${drawerOpen ? 'is-open' : ''}`} aria-label={copy.history}>
      <div className="ai-tutor__history-top"><button className="ai-tutor__icon-button ai-tutor__mobile-close" onClick={() => setDrawerOpen(false)} aria-label={copy.close}><X size={19} /></button></div>
      <button type="button" className="ai-tutor__new-chat" onClick={createBlankChat}><Plus size={17} />{copy.newChat}</button>
      <div className="ai-tutor__conversation-list">
        {conversations.length === 0 && <p className="ai-tutor__history-empty">{copy.emptyHistory}</p>}
        {conversationGroups.map(group => <section className="ai-tutor__history-group" key={group.key} aria-label={copy[group.key]}>
          <h3 className="ai-tutor__history-label">{copy[group.key]}</h3>
          {group.conversations.map(item => <div className={`ai-tutor__conversation ${activeId === item.id ? 'is-active' : ''}`} key={item.id}>
          <button className="ai-tutor__conversation-open" onClick={() => { if (activeId !== item.id) stopGeneration(); setActiveId(item.id); setInput(''); setDrawerOpen(false); }} title={item.title} aria-current={activeId === item.id ? 'true' : undefined}><span>{item.title}</span></button>
          <div className="ai-tutor__conversation-actions"><button title={copy.rename} aria-label={`${copy.rename}: ${item.title}`} onClick={() => { setChatTitle(item.title); setChatAction({ type: 'rename', conversation: item }); setActionOpen(true); }}><Pencil size={15} /></button><button title={copy.delete} aria-label={`${copy.delete}: ${item.title}`} onClick={() => { setChatAction({ type: 'delete', conversation: item }); setActionOpen(true); }}><Trash2 size={15} /></button></div>
        </div>)}
        </section>)}
      </div>
    </aside>
    {drawerOpen && <button className="ai-tutor__scrim" aria-label={copy.close} onClick={() => setDrawerOpen(false)} />}

    <main className="ai-tutor__main">
      <header className="ai-tutor__topbar"><button className="ai-tutor__icon-button ai-tutor__menu-button" onClick={() => setDrawerOpen(true)} aria-label={copy.menu}><Menu size={20} /></button><VitoAvatar className="ai-tutor__vito-avatar" /><div className="ai-tutor__topbar-title"><span>Vito</span><span className="ai-tutor__mode"><span />{copy.online}</span></div></header>
      <div className={`ai-tutor__content ${active ? 'has-chat' : ''}`}>
        {!active ? <div className="ai-tutor__welcome">
          <div className="ai-tutor__welcome-mark"><Sparkles size={31} strokeWidth={1.8} /></div>
          <div className="ai-tutor__eyebrow">{copy.greeting}, {userName.split(' ')[0]}!</div>
          <h1>{copy.emptyTitle}</h1><p className="ai-tutor__welcome-desc">{copy.emptyDesc}</p>
          <div className="ai-tutor__topic-heading"><span>{copy.choose}</span><span className="ai-tutor__topic-line" /></div>
          <div className="ai-tutor__cards">{cards.map(({ key, icon: Icon, tone, scenario }) => <button type="button" key={key} className={`ai-tutor__card ai-tutor__card--${tone}`} onClick={() => void launch(scenario, undefined, ['explain', 'talk', 'homework', 'vocabulary'].includes(key) ? 'text' : undefined)}><span className="ai-tutor__card-icon"><Icon size={20} /></span><span className="ai-tutor__card-title">{copy[key]}</span><span className="ai-tutor__card-desc">{copy[`${key}Desc`]}</span><span className="ai-tutor__card-arrow">↗</span></button>)}</div>
          <div className="ai-tutor__welcome-footer"><Clock3 size={15} />{copy.subtitle}</div>
        </div> : <>
          <div className="ai-tutor__thread" ref={threadRef} role="region" aria-label={copy.conversation} tabIndex={0}>
            {active.messages.length === 0 ? <div className="ai-tutor__empty-thread"><span className="ai-tutor__empty-thread-sticker"><img src="/ai-tutor/new-chat-sticker.png" alt="" aria-hidden="true" /></span><strong>{copy.noMessages}</strong></div> : active.messages.map((message, index) => <Message key={message.id} message={message} copy={copy} submitExercise={submitExercise} canRegenerate={!busy && index === active.messages.length - 1 && message.role === 'tutor'} onRegenerate={() => void regenerateLast()} />)}
            {busy && <div className="ai-tutor__typing"><VitoAvatar className="ai-tutor__owl-avatar" /><span>{copy.typing}</span><button className="ai-tutor__stop" onClick={stopGeneration}><Square size={12} fill="currentColor" />{copy.stop}</button><i /><i /><i /></div>}
          </div>
          <div className="ai-tutor__composer-wrap"><div className="ai-tutor__topic-chips ai-tutor__topic-chips--composer">{starterTopics.map(topic => <button key={topic.scenario} onClick={() => void sendMessage(topicNames[topic.scenario], topic.scenario)} disabled={busy}>{topicNames[topic.scenario]}</button>)}</div><form className={`ai-tutor__composer ${voice.listening ? 'is-listening' : ''}`} onSubmit={event => { event.preventDefault(); void sendMessage(); }}>
            {voice.listening && <button type="button" className="ai-tutor__cancel-recording" onClick={voice.discard} aria-label={copy.cancel} title={copy.cancel}><X size={18} aria-hidden="true" /></button>}
            <div className="ai-tutor__composer-input"><textarea value={input} onChange={event => { voice.cancel(); setInput(event.target.value.slice(0, 1000)); }} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void sendMessage(); } }} placeholder={copy.input} maxLength={1000} rows={1} aria-label={copy.input} />
              {voice.listening && <div className="ai-tutor__recording-wave" aria-hidden="true">
                {Array.from({ length: 64 }, (_, index) => <span key={index} style={{ animationDelay: `${-index * 0.08}s` }} />)}
              </div>}
            </div><button type="button" className={`ai-tutor__microphone ${voice.listening ? 'is-listening' : ''}`} onClick={voice.toggle} disabled={busy || (input.length >= 1000 && !voice.listening)} aria-label={voice.listening ? copy.voiceStop : copy.voiceStart} title={voice.listening ? copy.voiceStop : copy.voiceStart} aria-pressed={voice.listening}>{voice.listening ? <Square size={16} fill="currentColor" aria-hidden="true" /> : <Mic size={19} aria-hidden="true" />}</button><button type="submit" disabled={busy || !input.trim()} aria-label={copy.send}>{voice.listening ? <ArrowUp size={20} /> : <Send size={18} />}</button></form><div className={`ai-tutor__voice-status ${voice.error ? 'is-error' : ''}`} role="status" aria-live="polite">{voice.error ? copy[voice.error] : voice.listening ? copy.voiceListening : ''}</div></div>
        </>}
      </div>
      {saveError && <div role="alert" className="ai-tutor__save-error">{copy.error}</div>}
    </main>
    {actionOpen && chatAction?.type === 'delete' ? <ConfirmActionModal
      title={copy.delete}
      message={copy.deleteConfirm}
      confirmLabel={copy.delete}
      cancelLabel={copy.cancel}
      onConfirm={() => chatAction && deleteConversation(chatAction.conversation.id)}
      onCancel={() => setActionOpen(false)}
    /> : <Dialog open={actionOpen && chatAction?.type === 'rename'} onOpenChange={setActionOpen}>
      <DialogContent className="ai-tutor__dialog" showCloseButton={false}>
        <DialogTitle>{copy.rename}</DialogTitle>
        <form onSubmit={event => { event.preventDefault(); renameConversation(); }}>
          <label className="sr-only" htmlFor="ai-tutor-chat-title">{copy.renamePrompt}</label>
          <input id="ai-tutor-chat-title" value={chatTitle} maxLength={64} onChange={event => setChatTitle(event.target.value)} onFocus={event => event.target.select()} autoComplete="off" />
          <div className="ai-tutor__dialog-actions"><button type="button" className="admin-delete-modal__cancel" onClick={() => setActionOpen(false)}>{copy.cancel}</button><button type="submit" className="is-primary" disabled={!chatTitle.trim()}>{copy.save}</button></div>
        </form>
      </DialogContent>
    </Dialog>}
  </section>;
}

type MessageProps = { message: TutorMessage; copy: Record<AiTutorCopyKey, string>; submitExercise: (exercise: Exercise, answer: string) => void; canRegenerate: boolean; onRegenerate: () => void };
function Message({ message, copy, submitExercise, canRegenerate, onRegenerate }: MessageProps) {
  const tutor = message.role === 'tutor';
  return <article className={`ai-tutor__message ${tutor ? 'is-tutor' : 'is-student'}`}>{tutor && <VitoAvatar className="ai-tutor__message-avatar" />}<div className="ai-tutor__message-body"><div className="ai-tutor__message-name">{tutor ? copy.tutor : copy.you}</div>{message.blocks.map((block, index) => <Block key={`${message.id}-${index}`} block={block} copy={copy} submitExercise={submitExercise} />)}{canRegenerate && <button className="ai-tutor__regenerate" onClick={onRegenerate}><RotateCcw size={13} />{copy.regenerate}</button>}</div></article>;
}
function Block({ block, copy, submitExercise }: { block: TutorBlock; copy: Record<AiTutorCopyKey, string>; submitExercise: (exercise: Exercise, answer: string) => void }) {
  const [selected, setSelected] = useState('');
  if (block.type === 'exercise') {
    const { exercise } = block;
    if (!['multiple_choice', 'fill_blanks', 'true_false'].includes(exercise.kind)) return <div className="ai-tutor__exercise"><p>{copy.unsupported}</p></div>;
    return <div className="ai-tutor__exercise"><div className="ai-tutor__exercise-badge">{exercise.kind.replace('_', ' ')}</div><strong>{exercise.prompt}</strong>{exercise.kind === 'fill_blanks' ? <label className="ai-tutor__blank-answer"><span className="sr-only">{exercise.prompt}</span><input value={selected} onChange={event => setSelected(event.target.value)} disabled={exercise.completed} placeholder="…" onKeyDown={event => event.key === 'Enter' && (event.preventDefault(), submitExercise(exercise, selected), setSelected(''))} /></label> : <div className="ai-tutor__answer-options">{(exercise.options ?? ['True', 'False']).map(option => {
      const isSelected = selected === option;
      const trueFalseChoice = exercise.kind === 'true_false' && /^(true|false)$/i.test(option.trim()) ? `is-selected--${option.trim().toLowerCase()}` : '';
      return <button key={option} className={`${isSelected ? 'is-selected' : ''} ${isSelected ? trueFalseChoice : ''}`.trim()} aria-pressed={isSelected} onClick={() => setSelected(option)} disabled={exercise.completed}>{option}</button>;
    })}</div>}{exercise.completed ? <div className="ai-tutor__exercise-result"><Check size={16} />{copy.correct}</div> : <button className="ai-tutor__check-answer" onClick={() => { submitExercise(exercise, selected); setSelected(''); }} disabled={!selected}>{exercise.attempts ? copy.tryAgain : copy.submit}</button>}</div>;
  }
  if (block.type === 'audio') return <div className="ai-tutor__audio"><Mic2 size={16} /><span>{block.label}</span><audio controls src={block.src} preload="none" /></div>;
  if (block.type === 'image') return <img className="ai-tutor__image" src={block.src} alt={block.alt} />;
  const variant = block.type === 'explanation' ? 'explanation' : block.type === 'feedback' ? 'feedback' : block.type === 'hint' ? 'hint' : block.type === 'vocabulary' ? 'vocabulary' : block.type === 'suggestion' ? 'suggestion' : block.type === 'lesson_summary' ? 'summary' : 'text';
  return <div className={`ai-tutor__block ai-tutor__block--${variant}`}>{'title' in block && block.title && <strong className="ai-tutor__block-title">{block.title}</strong>}<FormattedText text={block.text} /></div>;
}
function FormattedText({ text }: { text: string }) {
  return <div className="ai-tutor__formatted">{text.split('\n').map((line, index) => {
    const heading = line.match(/^#{1,3}\s+(.+)$/);
    const bullet = line.match(/^\s*[-*]\s+(.+)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.+)$/);
    const content = heading?.[1] ?? bullet?.[1] ?? numbered?.[1] ?? line;
    const inline = content.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) => part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part.startsWith('`') && part.endsWith('`') ? <code key={i}>{part.slice(1, -1)}</code> : part);
    if (heading) return <h3 key={index}>{inline}</h3>;
    if (bullet) return <p key={index} className="ai-tutor__list-item"><span aria-hidden="true">•</span>{inline}</p>;
    if (numbered) return <p key={index} className="ai-tutor__list-item"><span aria-hidden="true">{line.match(/^\s*\d+/)?.[0].trim()}.</span>{inline}</p>;
    return <p key={index}>{inline}</p>;
  })}</div>;
}
