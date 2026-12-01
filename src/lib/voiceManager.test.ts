import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VoiceManager } from './voiceManager';

const flush = async () => { for (let i = 0; i < 16; i++) await Promise.resolve(); };
const buffer = (length = 100) => ({ length, numberOfChannels: 1 } as AudioBuffer);
function audioContext() {
  const sources: Array<{ start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn>; onended: (() => void) | null }> = [];
  const context = {
    state: 'running', destination: {},
    resume: vi.fn(async () => { context.state = 'running'; }),
    decodeAudioData: vi.fn(async () => buffer()),
    createGain: vi.fn(() => ({ gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() })),
    createBufferSource: vi.fn(() => {
      const source = { buffer: null, connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), onended: null };
      sources.push(source);
      return source;
    }),
  };
  return { context, sources, getContext: () => context as unknown as AudioContext };
}
function setup(maxBytes?: number) {
  const audio = audioContext();
  const resolver = vi.fn((id: string) => `/sounds/${id}.mp3`);
  const manager = new VoiceManager(resolver, audio.getContext, maxBytes);
  return { ...audio, manager, resolver };
}

beforeEach(() => vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(4) }))));
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('VoiceManager', () => {
  it('deduplicates concurrent preload/play requests and decodes, keeping cache across tasks', async () => {
    const { manager, context, sources } = setup();
    const session = manager.beginSession();
    const preloaded = session.preload(['F001', 'F001']);
    session.play('F001');
    session.play('F001');
    await preloaded;
    await flush();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(context.decodeAudioData).toHaveBeenCalledTimes(1);
    expect(sources).toHaveLength(1);
    session.dispose();
    await manager.beginSession().preload(['F001']);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('returns immediately and allows only the most recent voice after slow requests finish', async () => {
    const { manager, sources } = setup();
    const pending = new Map<string, (value: unknown) => void>();
    vi.mocked(fetch).mockImplementation(url => new Promise(resolve => pending.set(String(url), resolve)) as Promise<Response>);
    expect(manager.play('F001')).toBeUndefined();
    manager.play('F002');
    await flush();
    const response = { ok: true, arrayBuffer: async () => new ArrayBuffer(1) };
    pending.get('/sounds/F002.mp3')!(response);
    await flush();
    pending.get('/sounds/F001.mp3')!(response);
    await flush();
    expect(sources).toHaveLength(1);
    expect(sources[0].start).toHaveBeenCalledTimes(1);
    manager.stop();
  });

  it('cancels pending fetch/decode and stale session callbacks on exit', async () => {
    const { manager, context, sources } = setup();
    let decoded: (value: AudioBuffer) => void;
    context.decodeAudioData.mockImplementation(() => new Promise(resolve => { decoded = resolve; }));
    const session = manager.beginSession();
    session.play('F001', 'instruction');
    await flush();
    const signal = vi.mocked(fetch).mock.calls[0][1]!.signal!;
    session.dispose();
    expect(signal.aborted).toBe(true);
    decoded!(buffer());
    session.play('F002');
    await flush();
    expect(sources).toHaveLength(0);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('stops and disconnects previous speech without touching the shared context or effect channel', async () => {
    const { manager, sources } = setup();
    manager.play('F001'); await flush();
    manager.play('F002'); await flush();
    expect(sources[0].stop).toHaveBeenCalledTimes(1);
    expect(sources[0].disconnect).toHaveBeenCalledTimes(1);
    expect(sources).toHaveLength(2);
    manager.stop();
    expect(sources[1].stop).toHaveBeenCalledTimes(1);
  });

  it('does not replay a completed event on rerenders; explicit new events can replay from cache', async () => {
    const { manager, sources } = setup();
    const session = manager.beginSession();
    session.play('F001', 'instruction'); await flush();
    sources[0].onended!();
    session.play('F001', 'instruction'); await flush();
    expect(sources).toHaveLength(1);
    session.play('F001', 'answer:2'); await flush();
    expect(sources).toHaveLength(2);
    expect(fetch).toHaveBeenCalledTimes(1);
    session.dispose();
  });

  it.each(['404', 'network', 'decode'])('silently tolerates %s failures and suppresses repeated requests', async failure => {
    const { manager, context, sources } = setup();
    if (failure === '404') vi.mocked(fetch).mockResolvedValue({ ok: false } as Response);
    if (failure === 'network') vi.mocked(fetch).mockRejectedValue(new Error('offline'));
    if (failure === 'decode') context.decodeAudioData.mockRejectedValue(new Error('corrupt'));
    await expect(manager.preload(['F001'])).resolves.toBeUndefined();
    manager.play('F001'); await flush();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(sources).toHaveLength(0);
  });

  it('bounds resolver/fetch/decode waits, including browsers without AbortSignal.timeout', async () => {
    vi.useFakeTimers();
    const { manager, resolver } = setup();
    resolver.mockImplementation(() => new Promise(() => {}) as unknown as string);
    const done = manager.preload(['F001']);
    await vi.advanceTimersByTimeAsync(10001);
    await expect(done).resolves.toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('unlocks suspended/interrupted audio and does not consume a blocked event', async () => {
    const { manager, context, sources } = setup();
    context.state = 'suspended';
    const session = manager.beginSession();
    session.play('F001', 'instruction'); await flush();
    expect(fetch).not.toHaveBeenCalled();
    await manager.unlock();
    session.play('F001', 'instruction'); await flush();
    expect(sources).toHaveLength(1);
    context.state = 'interrupted';
    await manager.unlock();
    expect(context.resume).toHaveBeenCalledTimes(2);
    session.dispose();
  });

  it('limits preload concurrency and cancels remaining batches when the task changes', async () => {
    const { manager, context } = setup();
    const decodes: Array<(value: AudioBuffer) => void> = [];
    context.decodeAudioData.mockImplementation(() => new Promise(resolve => decodes.push(resolve)));
    const session = manager.beginSession();
    const done = session.preload(['F001', 'F002', 'F003', 'F004', 'F005']);
    await flush();
    expect(fetch).toHaveBeenCalledTimes(2);
    session.dispose();
    decodes.forEach(resolve => resolve(buffer()));
    await done;
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('evicts least recently used buffers within the memory budget', async () => {
    const { manager } = setup(800);
    await manager.preload(['F001', 'F002']);
    await manager.preload(['F001']);
    await manager.preload(['F003']);
    await manager.preload(['F001']);
    expect(fetch).toHaveBeenCalledTimes(3);
    await manager.preload(['F002']);
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it('clears old resolver/cache on configuration and supports actual ID paths without guessing mappings', async () => {
    const { manager } = setup();
    await manager.preload(['F001']);
    manager.configure(id => `https://storage.example/voices/${id}.mp3`);
    await manager.preload(['F001', 'F060']);
    expect(fetch).toHaveBeenLastCalledWith('https://storage.example/voices/F060.mp3', expect.anything());
  });

  it('handles missing audio APIs, disabled speech and volume limits', async () => {
    const noAudio = new VoiceManager(() => '', () => null);
    await expect(noAudio.unlock()).resolves.toBeUndefined();
    noAudio.play('F001'); await flush();
    const { manager, sources, context } = setup();
    manager.setEnabled(false);
    manager.play('F001'); await flush();
    expect(sources).toHaveLength(0);
    manager.setEnabled(true);
    manager.setVolume(5);
    manager.play('F001'); await flush();
    expect(context.createGain.mock.results[0].value.gain.value).toBe(1);
    manager.setVolume(-2);
    expect(context.createGain.mock.results[0].value.gain.value).toBe(0);
    manager.setEnabled(false);
    expect(sources[0].stop).toHaveBeenCalledTimes(1);
  });
});

describe('shared voice sequences', () => {
  it('fetches and decodes a file only once when catalog IDs and task assets resolve to the same URL', async () => {
    const { manager, resolver, context } = setup();
    resolver.mockImplementation(() => '/sounds/shared.mp3');
    await manager.preload(['matchingInstruction', 'asset:/sounds/shared.mp3']);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(context.decodeAudioData).toHaveBeenCalledTimes(1);
    manager.beginSession().play('asset:/sounds/shared.mp3');
    await flush();
    expect(fetch).toHaveBeenCalledTimes(1);
    manager.stop();
  });

  it('plays instruction then model without blocking the caller; stopping prevents the next clip', async () => {
    const { manager, sources } = setup();
    const session = manager.beginSession();
    expect(session.playSequence([{ id: 'instruction' }, { id: 'model' }], 'intro')).toBeUndefined();
    await flush();
    expect(sources).toHaveLength(1);
    sources[0].onended!();
    await flush();
    expect(sources).toHaveLength(2);
    session.dispose();
    expect(sources[1].stop).toHaveBeenCalledOnce();
    session.playSequence([{ id: 'late' }]);
    await flush();
    expect(sources).toHaveLength(2);
  });

  it('cancels the rest of a sequence when a new phrase interrupts it', async () => {
    const { manager, sources } = setup();
    manager.playSequence([{ id: 'instruction' }, { id: 'old-model' }]);
    await flush();
    manager.play('new-voice');
    await flush();
    expect(sources[0].stop).toHaveBeenCalledOnce();
    expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).toEqual(['/sounds/instruction.mp3', '/sounds/new-voice.mp3']);
    manager.stop();
  });

  it('continues past an unavailable instruction to the speaking model', async () => {
    const { manager, sources } = setup();
    vi.mocked(fetch).mockImplementation(async url => ({ ok: !String(url).includes('missing'), arrayBuffer: async () => new ArrayBuffer(1) }) as Response);
    manager.playSequence([{ id: 'missing' }, { id: 'model' }]);
    await vi.waitFor(() => expect(sources).toHaveLength(1));
    expect(sources).toHaveLength(1);
    manager.stop();
  });

  it('owns and cancels the existing speech synthesis fallback with the task session', async () => {
    const { manager } = setup();
    const synth = { speak: vi.fn(), cancel: vi.fn() };
    vi.stubGlobal('speechSynthesis', synth);
    vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} });
    const session = manager.beginSession();
    session.playSequence([{ text: 'cat', lang: 'en-US' }]);
    expect(synth.speak).toHaveBeenCalledOnce();
    expect(synth.speak.mock.calls[0][0]).toMatchObject({ text: 'cat', lang: 'en-US', rate: 0.86 });
    session.dispose();
    expect(synth.cancel).toHaveBeenCalledOnce();
    session.playSequence([{ text: 'late', lang: 'en-US' }]);
    expect(synth.speak).toHaveBeenCalledOnce();
  });
});
