import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import InteractiveLessonRoom from './InteractiveLessonRoom';
import { recordLiveEvent } from '../lib/live';
import { resolveInteractiveVoiceUrl, voiceManager } from '../lib/interactiveVoices';
import { listTasks, signedUrlFor, markLessonComplete, type Lesson } from '../lib/workbooks';

vi.mock('../lib/workbooks', () => ({
  listTasks: vi.fn().mockResolvedValue([1, 2].map(n => ({ id: `task-${n}`, lesson_id: 'lesson', order: n, mechanic_type: 'true_false', payload_json: { statements: [{ text: `Statement ${n}`, is_true: true }] } }))),
  signedUrlFor: vi.fn(), markLessonComplete: vi.fn(), completeAssignedInteractiveContent: vi.fn(),
}));
vi.mock('../lib/live', () => ({
  startLiveSession: vi.fn().mockResolvedValue({ id: 'session' }),
  recordLiveEvent: vi.fn().mockResolvedValue(undefined), updateLiveSession: vi.fn(),
  subscribeLiveSessionEvents: vi.fn(() => () => {}), listLatestTeacherHint: vi.fn().mockResolvedValue(null),
  abandonLiveSession: vi.fn(), completeLiveSession: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }) } }));
vi.mock('./TheoryLessonView', () => ({ default: () => null }));
vi.mock('./OwlPlayer', () => ({ default: () => null }));
vi.mock('./StudentAvatar', () => ({ default: () => null }));
vi.mock('./StudentAccountMenu', () => ({ default: () => null }));
vi.mock('./ThemeToggle', () => ({ default: () => null }));
vi.mock('./WorkbookAssetImage', () => ({ WorkbookAssetImage: () => null }));
vi.mock('../lib/stars', () => ({ findAvatar: () => null }));
const sources: Array<{ start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; buffer: AudioBuffer | null; onended: (() => void) | null }> = [];
const context = {
  state: 'running', destination: {}, resume: vi.fn().mockResolvedValue(undefined),
  decodeAudioData: vi.fn(async () => ({ length: 100, numberOfChannels: 1 })),
  createGain: () => { const gain = { gain: { value: 1 }, connect: () => gain, disconnect: vi.fn() }; return gain; },
  createBufferSource: () => {
    const source = { buffer: null, connect: () => source, disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), onended: null };
    sources.push(source); return source;
  },
};
const lesson: Lesson = { id: 'lesson', unit_id: 'unit', title: 'True / False', lesson_number: 1, order: 0, type: 'practice', stars_reward: 5 };
const room = (props = {}) => <MemoryRouter><InteractiveLessonRoom lesson={lesson} userId="student" onExit={vi.fn()} onCompleted={vi.fn()} lang="en" {...props} /></MemoryRouter>;

beforeEach(() => {
  vi.clearAllMocks(); sources.length = 0;
  vi.stubGlobal('AudioContext', vi.fn(() => context));
  vi.stubGlobal('Audio', vi.fn(() => ({ load: vi.fn(), play: vi.fn().mockResolvedValue(undefined), pause: vi.fn(), currentTime: 0 })));
  voiceManager.configure(id => id === 'trueFalseInstruction' ? '/sounds/true-false-instruction.mp3' : '');
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('Mini-shop instruction', () => {
  it('waits for the new-task sound to end, then plays the supplied instruction once', async () => {
    vi.mocked(listTasks).mockResolvedValueOnce([
      { id: 'first', lesson_id: 'lesson', order: 1, mechanic_type: 'true_false', payload_json: { statements: [{ text: 'First task', is_true: true }] } },
      { id: 'shop', lesson_id: 'lesson', order: 2, mechanic_type: 'mini_shop', payload_json: { target_total: 5, items: [{ name: 'Apple', price: 5 }] } },
    ]);
    voiceManager.configure(resolveInteractiveVoiceUrl);
    const beginSession = vi.spyOn(voiceManager, 'beginSession');
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) })));
    render(room());
    await screen.findByText('First task');
    await waitFor(() => expect(context.decodeAudioData).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'True' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Apple');
    const session = beginSession.mock.results.at(-1)!.value;
    const playSequence = vi.spyOn(session, 'playSequence');
    const newTaskSound = sources.at(-1)!;
    expect(newTaskSound.start).toHaveBeenCalledOnce();
    fireEvent.pointerDown(document.body);
    expect(playSequence).not.toHaveBeenCalled();
    await act(async () => { newTaskSound.onended?.(); });
    await waitFor(() => expect(playSequence).toHaveBeenCalledWith([{ id: 'miniShopInstruction' }], 'instruction'));
    const voiceStarts = sources.filter(source => source.start.mock.calls.length).length;
    fireEvent.pointerDown(document.body);
    fireEvent.keyDown(document.body, { key: 'Enter' });
    await act(async () => {});
    expect(sources.filter(source => source.start.mock.calls.length)).toHaveLength(voiceStarts);
    expect(vi.mocked(fetch).mock.calls.filter(([url]) => url === '/sounds/mini-shop-instruction.mp3')).toHaveLength(1);
    beginSession.mockRestore();
  });
});

describe('True / False voice pilot', () => {
  it('checks answers and transitions while voice fetch never finishes; exit aborts it', async () => {
    const signals: AbortSignal[] = [];
    vi.stubGlobal('fetch', vi.fn((url, init) => {
      if (String(url).includes('true-false-instruction')) {
        signals.push(init.signal);
        return new Promise(() => {});
      }
      return Promise.resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) });
    }));
    const onExit = vi.fn();
    render(room({ onExit }));
    await screen.findByText('Statement 1');
    fireEvent.click(screen.getByRole('button', { name: 'False' }));
    fireEvent.click(screen.getByRole('button', { name: 'True' }));
    expect(vi.mocked(recordLiveEvent).mock.calls.some(([e]) => e.eventType === 'answer_wrong')).toBe(true);
    expect(vi.mocked(recordLiveEvent).mock.calls.some(([e]) => e.eventType === 'answer_correct')).toBe(true);
    const next = screen.getByRole('button', { name: 'Next' });
    await waitFor(() => expect(next).toBeEnabled());
    fireEvent.click(next);
    await screen.findByText('Statement 2');
    expect(signals[0].aborted).toBe(true);
    fireEvent.click(screen.getAllByRole('button', { name: 'Exit' })[0]);
    await waitFor(() => expect(onExit).toHaveBeenCalledOnce());
    expect(signals.every(signal => signal.aborted)).toBe(true);
    const soundUrls = vi.mocked(fetch).mock.calls.map(([url]) => String(url));
    expect(soundUrls.filter(url => url.includes('-instruction'))).toEqual([
      '/sounds/true-false-instruction.mp3', '/sounds/true-false-instruction.mp3',
    ]);
    expect(vi.mocked(Audio).mock.calls.some(([url]) => String(url).includes('-instruction'))).toBe(false);
  });

  it('plays the instruction once across updates/gestures and stops active voice on unmount', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) })));
    const view = render(room());
    await screen.findByText('Statement 1');
    await waitFor(() => expect(sources.some(source => source.start.mock.calls.length)).toBe(true));
    const count = () => vi.mocked(fetch).mock.calls.filter(([url]) => String(url).includes('true-false-instruction')).length;
    expect(count()).toBe(1);
    view.rerender(room());
    fireEvent.pointerDown(document.body);
    fireEvent.keyDown(document.body, { key: 'Enter' });
    fireEvent.click(screen.getByRole('button', { name: /Hint/ }));
    await waitFor(() => expect(count()).toBe(1));
    const voice = sources[0];
    const starts = sources.filter(source => source.start.mock.calls.length).length;
    vi.mocked(listTasks).mockResolvedValueOnce([1, 2].map(n => ({ id: `task-${n}`, lesson_id: 'lesson', order: n, mechanic_type: 'true_false', payload_json: { statements: [{ text: `Statement ${n}`, is_true: true }] } })));
    view.rerender(room({ lesson: { ...lesson, title: 'Updated title' } }));
    await waitFor(() => expect(listTasks).toHaveBeenCalledTimes(2));
    expect(sources.filter(source => source.start.mock.calls.length)).toHaveLength(starts);
    view.unmount();
    expect(voice.stop).toHaveBeenCalled();
  });

  it('keeps the task usable when the instruction is missing', async () => {
    vi.stubGlobal('fetch', vi.fn(async url => String(url).includes('true-false-instruction')
      ? { ok: false, status: 404 }
      : { ok: true, arrayBuffer: async () => new ArrayBuffer(1) }));
    render(room());
    await screen.findByText('Statement 1');
    fireEvent.click(screen.getByRole('button', { name: 'True' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Statement 2');
  });
});


describe('Speaking Practice shared voice integration', () => {
  it('reuses the model across Listen clicks and never creates an independent voice player', async () => {
    vi.mocked(listTasks).mockResolvedValueOnce([{ id: 'speaking', lesson_id: 'lesson', order: 1, mechanic_type: 'speaking_practice', payload_json: { mode: 'repeat_word', target: 'cat', audio: '/sounds/model.mp3' } }]);
    voiceManager.configure(resolveInteractiveVoiceUrl);
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) })));
    const view = render(room());
    const listen = await screen.findByRole('button', { name: 'Listen' });
    fireEvent.pointerDown(listen);
    fireEvent.click(listen);
    await waitFor(() => expect(sources.some(source => source.start.mock.calls.length)).toBe(true));
    fireEvent.click(listen);
    fireEvent.click(listen);
    await waitFor(() => expect(vi.mocked(fetch).mock.calls.filter(([url]) => url === '/sounds/model.mp3')).toHaveLength(1));
    expect(signedUrlFor).not.toHaveBeenCalled();
    expect(vi.mocked(Audio).mock.calls.some(([url]) => url === '/sounds/model.mp3')).toBe(false);
    view.unmount();
    expect(sources.filter(source => source.start.mock.calls.length).every(source => source.stop.mock.calls.length > 0)).toBe(true);
  });
});


describe('lesson completion with unavailable voice', () => {
  it('saves the lesson and cancels pending speech without waiting for the recording', async () => {
    const signals: AbortSignal[] = [];
    vi.mocked(markLessonComplete).mockResolvedValueOnce(5);
    vi.stubGlobal('fetch', vi.fn((url, init) => {
      if (String(url).includes('true-false-instruction')) {
        signals.push(init.signal);
        return new Promise(() => {});
      }
      return Promise.resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) });
    }));
    const onCompleted = vi.fn();
    render(room({ onCompleted }));
    for (const n of [1, 2]) {
      await screen.findByText(`Statement ${n}`);
      fireEvent.click(screen.getByRole('button', { name: 'True' }));
      const next = screen.getByRole('button', { name: 'Next' });
      await waitFor(() => expect(next).toBeEnabled());
      fireEvent.click(next);
    }
    await waitFor(() => expect(onCompleted).toHaveBeenCalledWith(5));
    expect(signals).toHaveLength(2);
    expect(signals.every(signal => signal.aborted)).toBe(true);
  });
});
