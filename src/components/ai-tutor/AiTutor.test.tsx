import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AiTutor from './AiTutor';
import { AITutorService, deleteServerConversation, loadConversations, loadServerConversations, saveConversations, saveServerConversations } from './service';
import type { Conversation } from './types';

vi.mock('./service', async importOriginal => ({
  ...await importOriginal<typeof import('./service')>(),
  loadServerConversations: vi.fn(),
  saveServerConversations: vi.fn().mockResolvedValue(undefined),
  deleteServerConversation: vi.fn().mockResolvedValue(undefined),
}));
const chat = (id: string, title: string): Conversation => ({
  id, title, createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z',
  messages: [{ id: `${id}-message`, role: 'student', blocks: [{ type: 'text', text: `Message from ${title}` }], createdAt: '2026-12-01T10:00:00.000Z' }],
});
const openTutor = () => render(<AiTutor userId="student-test" userName="Alex" lang="en" />);
const openRename = (title: string) => fireEvent.click(screen.getByRole('button', { name: `Rename: ${title}` }));
const openDelete = (title: string) => fireEvent.click(screen.getByRole('button', { name: `Delete: ${title}` }));
const confirmDelete = () => fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));

beforeEach(() => {
  vi.clearAllMocks();
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  } });
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', { configurable: true, writable: true, value: vi.fn() });
  vi.mocked(loadServerConversations).mockResolvedValue({ available: false, conversations: [] });
  saveConversations('student-test', [chat('first', 'Animals'), chat('second', 'Colors')]);
});
afterEach(cleanup);

describe('AI Tutor conversation controls', () => {
  it('groups conversations by local calendar day with the newest chats first', async () => {
    const at = (daysAgo: number, hour: number) => {
      const date = new Date(); date.setDate(date.getDate() - daysAgo); date.setHours(hour, 0, 0, 0); return date.toISOString();
    };
    saveConversations('student-test', [
      { ...chat('old', 'Old chat'), updatedAt: at(7, 10) },
      { ...chat('morning', 'Morning chat'), updatedAt: at(0, 8) },
      { ...chat('yesterday', 'Yesterday chat'), updatedAt: at(1, 12) },
      { ...chat('latest', 'Latest chat'), updatedAt: at(0, 16) },
    ]);
    openTutor();
    const today = screen.getByRole('region', { name: 'Today' });
    expect(within(today).getAllByRole('button', { name: /^(Latest|Morning) chat$/ }).map(item => item.textContent)).toEqual(['Latest chat', 'Morning chat']);
    expect(within(screen.getByRole('region', { name: 'Yesterday' })).getByRole('button', { name: 'Yesterday chat' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Earlier' })).getByRole('button', { name: 'Old chat' })).toBeInTheDocument();
    await act(async () => undefined);
  });

  it('renames a chat in an accessible form and keeps its title after remounting', async () => {
    const view = openTutor();
    openRename('Animals');
    fireEvent.change(screen.getByRole('textbox', { name: 'Conversation name' }), { target: { value: '  My animal practice  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('button', { name: 'Rename: My animal practice' })).toBeInTheDocument();
    expect(loadConversations('student-test')[0].title).toBe('My animal practice');
    view.unmount();
    openTutor();
    expect(screen.getByRole('button', { name: 'Rename: My animal practice' })).toBeInTheDocument();
    expect(screen.getByText('Message from Animals')).toBeInTheDocument();
  });

  it('rejects an empty title and supports cancelling without changing the conversation', () => {
    openTutor();
    openRename('Animals');
    fireEvent.change(screen.getByRole('textbox', { name: 'Conversation name' }), { target: { value: '   ' } });
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(loadConversations('student-test')[0].title).toBe('Animals');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('cancels deletion, then removes the active chat and opens the remaining one', async () => {
    openTutor();
    openDelete('Animals');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(loadConversations('student-test')).toHaveLength(2);
    openDelete('Animals');
    confirmDelete();
    expect(screen.queryByRole('button', { name: 'Delete: Animals' })).not.toBeInTheDocument();
    expect(screen.getByText('Message from Colors')).toBeInTheDocument();
    expect(loadConversations('student-test').map(item => item.id)).toEqual(['second']);
    await waitFor(() => expect(deleteServerConversation).toHaveBeenCalledWith('student-test', 'first'));
  });

  it('returns to the welcome screen after the last chat is deleted and keeps it deleted on reload', () => {
    saveConversations('student-test', [chat('only', 'Animals')]);
    const view = openTutor();
    openDelete('Animals');
    confirmDelete();
    expect(screen.getByRole('heading', { name: 'Ready for a little English?' })).toBeInTheDocument();
    expect(loadConversations('student-test')).toEqual([]);
    view.unmount();
    openTutor();
    expect(screen.queryByRole('button', { name: 'Delete: Animals' })).not.toBeInTheDocument();
  });

  it('does not restore a deleted chat when an earlier server load finishes late', async () => {
    let finishLoad: (value: { available: boolean; conversations: Conversation[] }) => void;
    vi.mocked(loadServerConversations).mockReturnValueOnce(new Promise(resolve => { finishLoad = resolve; }));
    openTutor();
    openDelete('Animals');
    confirmDelete();
    await act(async () => { finishLoad!({ available: true, conversations: [chat('first', 'Animals')] }); });
    expect(screen.queryByRole('button', { name: 'Delete: Animals' })).not.toBeInTheDocument();
    expect(loadConversations('student-test').map(item => item.id)).toEqual(['second']);
  });

  it('waits for an older server save before deleting so that the save cannot recreate the chat', async () => {
    let finishSave: () => void;
    vi.mocked(loadServerConversations).mockResolvedValue({ available: true, conversations: [] });
    vi.mocked(saveServerConversations).mockImplementationOnce(() => new Promise<void>(resolve => { finishSave = resolve; }));
    openTutor();
    await waitFor(() => expect(saveServerConversations).toHaveBeenCalled(), { timeout: 1500 });
    openDelete('Animals');
    confirmDelete();
    expect(deleteServerConversation).not.toHaveBeenCalled();
    await act(async () => { finishSave!(); });
    expect(deleteServerConversation).toHaveBeenCalledWith('student-test', 'first');
  });

  it('scrolls only the message region when switching chats', async () => {
    openTutor();
    const thread = screen.getByRole('region', { name: 'Conversation messages' });
    const scroll = vi.fn();
    thread.scrollTo = scroll;
    fireEvent.click(within(screen.getByRole('complementary', { name: 'My chats' })).getByRole('button', { name: 'Colors' }));
    expect(scroll).toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: /Write a message/ })).toBeInTheDocument();
    await act(async () => undefined);
  });
});

class MockRecognition {
  static current: MockRecognition;
  lang = '';
  continuous = false;
  interimResults = false;
  onresult: ((event: { results: { transcript: string }[][] }) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
  constructor() { MockRecognition.current = this; }
  result(...phrases: string[]) { this.onresult?.({ results: phrases.map(transcript => [{ transcript }]) }); }
}

describe('AI Tutor voice input', () => {
  beforeEach(() => vi.stubGlobal('webkitSpeechRecognition', MockRecognition));
  afterEach(() => vi.unstubAllGlobals());
  const field = () => screen.getByRole('textbox', { name: /Write a message/ });
  const start = () => fireEvent.click(screen.getByRole('button', { name: 'Voice input' }));

  it('dictates into the draft without duplicating interim words or sending automatically', async () => {
    openTutor();
    fireEvent.change(field(), { target: { value: 'Please explain' } });
    start();
    const recognition = MockRecognition.current;
    expect(recognition.lang).toBe('en-US');
    expect(recognition.start).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Stop voice input' })).toHaveAttribute('aria-pressed', 'true');
    act(() => recognition.result('present'));
    act(() => recognition.result('Present Simple', 'with examples'));
    expect(field()).toHaveValue('Please explain Present Simple with examples');
    expect(loadConversations('student-test')[0].messages).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Stop voice input' }));
    expect(recognition.stop).toHaveBeenCalledOnce();
    act(() => recognition.result('Present Simple', 'with more examples'));
    act(() => recognition.onend?.());
    expect(field()).toHaveValue('Please explain Present Simple with more examples');
    expect(screen.getByRole('button', { name: 'Voice input' })).toHaveAttribute('aria-pressed', 'false');
    await act(async () => undefined);
  });

  it('discards dictated words with the cancel button and restores the original draft', async () => {
    openTutor();
    fireEvent.change(field(), { target: { value: 'My draft  ' } });
    start();
    const recognition = MockRecognition.current;
    act(() => recognition.result('dictated words'));
    const lateResult = recognition.onresult;
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(recognition.abort).toHaveBeenCalledOnce();
    expect(field()).toHaveValue('My draft  ');
    act(() => lateResult?.({ results: [[{ transcript: 'late words' }]] }));
    expect(field()).toHaveValue('My draft  ');
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Voice input' })).toHaveAttribute('aria-pressed', 'false');
    expect(loadConversations('student-test')[0].messages).toHaveLength(1);
    await act(async () => undefined);
  });

  it('cancels recording when typing or switching chats and ignores late results', async () => {
    openTutor();
    start();
    const recognition = MockRecognition.current;
    const lateResult = recognition.onresult;
    fireEvent.change(field(), { target: { value: 'My edited draft' } });
    expect(recognition.abort).toHaveBeenCalledOnce();
    act(() => lateResult?.({ results: [[{ transcript: 'late words' }]] }));
    expect(field()).toHaveValue('My edited draft');
    start();
    const second = MockRecognition.current;
    fireEvent.click(within(screen.getByRole('complementary', { name: 'My chats' })).getByRole('button', { name: 'Colors' }));
    expect(second.abort).toHaveBeenCalledOnce();
    expect(field()).toHaveValue('');
    await act(async () => undefined);
  });

  it('stops recording when sending and cannot refill the cleared draft with late speech', async () => {
    openTutor();
    start();
    const recognition = MockRecognition.current;
    act(() => recognition.result('There are two cats'));
    const lateResult = recognition.onresult;
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(recognition.abort).toHaveBeenCalledOnce();
    act(() => lateResult?.({ results: [[{ transcript: 'late words' }]] }));
    expect(field()).toHaveValue('');
    expect(screen.getByText('There are two cats')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Voice input' })).toBeEnabled());
  });

  it('keeps the existing draft and offers a retry after microphone permission is denied', async () => {
    openTutor();
    fireEvent.change(field(), { target: { value: 'My draft' } });
    start();
    act(() => MockRecognition.current.onerror?.({ error: 'not-allowed' }));
    expect(screen.getByRole('status')).toHaveTextContent('Allow microphone and speech recognition access');
    expect(field()).toHaveValue('My draft');
    start();
    expect(screen.getByRole('status')).toHaveTextContent('Listening');
    await act(async () => undefined);
  });

  it('handles unsupported browsers without disabling typed messages', async () => {
    vi.stubGlobal('webkitSpeechRecognition', undefined);
    vi.stubGlobal('SpeechRecognition', undefined);
    openTutor();
    start();
    expect(screen.getByRole('status')).toHaveTextContent('Voice input is not supported');
    fireEvent.change(field(), { target: { value: 'Hello' } });
    expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled();
    await act(async () => undefined);
  });

  it('limits dictated text to 1000 characters and releases the microphone on unmount', async () => {
    const view = openTutor();
    start();
    const recognition = MockRecognition.current;
    act(() => recognition.result('a'.repeat(1100)));
    expect(field()).toHaveValue('a'.repeat(1000));
    expect(recognition.stop).toHaveBeenCalled();
    view.unmount();
    expect(recognition.abort).toHaveBeenCalledOnce();
    await act(async () => undefined);
  });
});


describe('AI Tutor streaming UI', () => {
  it('shows partial text, finishes in the same message, and persists the result', async () => {
    let finish: () => void;
    const held = new Promise<void>(resolve => { finish = resolve; });
    const spy = vi.spyOn(AITutorService.prototype, 'stream').mockImplementation(async function* () {
      yield [{ type: 'text', text: 'A short rule.' }];
      await held;
      yield [{ type: 'text', text: 'A short rule. She plays soccer.' }];
    });
    try {
      openTutor();
      fireEvent.change(screen.getByRole('textbox', { name: /Write a message/ }), { target: { value: 'Explain grammar' } });
      fireEvent.click(screen.getByRole('button', { name: 'Send' }));
      await screen.findByText('A short rule.');
      expect(screen.getByRole('button', { name: 'Stop' })).toBeInTheDocument();
      await act(async () => { finish!(); });
      expect(screen.getByText('A short rule. She plays soccer.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Stop' })).not.toBeInTheDocument();
      expect(loadConversations('student-test')[0].messages.filter(m => m.role === 'tutor')).toHaveLength(1);
    } finally { finish!(); spy.mockRestore(); }
  });
  it('does not append late chunks after cancellation', async () => {
    let finish: () => void;
    const held = new Promise<void>(resolve => { finish = resolve; });
    const spy = vi.spyOn(AITutorService.prototype, 'stream').mockImplementation(async function* () {
      yield [{ type: 'text', text: 'First safe sentence.' }]; await held;
      yield [{ type: 'text', text: 'A late response that should be ignored.' }];
    });
    try {
      openTutor();
      fireEvent.change(screen.getByRole('textbox', { name: /Write a message/ }), { target: { value: 'Hello' } });
      fireEvent.click(screen.getByRole('button', { name: 'Send' }));
      await screen.findByText('First safe sentence.');
      fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
      await act(async () => { finish!(); });
      expect(screen.queryByText('A late response that should be ignored.')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Voice input' })).toBeEnabled();
    } finally { finish!(); spy.mockRestore(); }
  });
});
