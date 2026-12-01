import { getInteractiveAudioContext } from './interactiveAudioContext';

export type VoiceResolver = (id: string, signal: AbortSignal) => string | Promise<string>;
type CacheEntry = { buffer: AudioBuffer; bytes: number };
type Load = { promise: Promise<AudioBuffer>; controller: AbortController };
export type VoiceClip = { id: string } | { text: string; lang: string };
export type VoiceSession = {
  preload: (ids: readonly string[]) => Promise<void>;
  play: (id: string, eventKey?: string) => void;
  playSequence: (clips: readonly VoiceClip[], eventKey?: string) => void;
  stop: () => void;
  dispose: () => void;
};

export class VoiceManager {
  private cache = new Map<string, CacheEntry>();
  private pending = new Map<string, Load>();
  private pendingUrls = new Map<string, Load>();
  private resolvedUrls = new Map<string, string>();
  private failures = new Map<string, number>();
  private cacheBytes = 0;
  private gain: GainNode | null = null;
  private context: AudioContext | null = null;
  private active: AudioBufferSourceNode | null = null;
  private activeId: string | null = null;
  private finishPlayback: (() => void) | null = null;
  private utterance: SpeechSynthesisUtterance | null = null;
  private generation = 0;
  private session = 0;
  private enabled = true;
  private volume = 1;

  constructor(
    private resolver: VoiceResolver,
    private getContext = getInteractiveAudioContext,
    private readonly maxCacheBytes = 24 * 1024 * 1024,
    private readonly timeoutMs = 10000,
  ) {}

  configure(resolver: VoiceResolver): void {
    this.endSession();
    this.cache.clear();
    this.resolvedUrls.clear();
    this.failures.clear();
    this.cacheBytes = 0;
    this.resolver = resolver;
  }

  // Call synchronously from pointerdown/keydown, before any network awaits.
  async unlock(): Promise<void> {
    try {
      const context = this.getContext();
      if (context && context.state !== 'running' && context.state !== 'closed') await context.resume();
    } catch { /* Audio is optional, including on devices that reject resume(). */ }
  }

  beginSession(): VoiceSession {
    this.endSession();
    const session = this.session;
    const events = new Set<string>();
    const playOnce = (eventKey: string | undefined, play: () => void) => {
      if (session !== this.session || (eventKey && events.has(eventKey))) return;
      // A blocked autoplay attempt must not consume a once-per-task event.
      try { if (this.getContext()?.state !== 'running') return; } catch { return; }
      if (eventKey) events.add(eventKey);
      play();
    };
    return {
      preload: ids => session === this.session ? this.preload(ids) : Promise.resolve(),
      play: (id, eventKey) => {
        playOnce(eventKey, () => this.play(id));
      },
      playSequence: (clips, eventKey) => playOnce(eventKey, () => this.playSequence(clips)),
      stop: () => { if (session === this.session) this.stop(); },
      dispose: () => { if (session === this.session) this.endSession(); },
    };
  }

  private endSession(): void {
    this.session++;
    this.stop();
    this.pending.forEach(load => load.controller.abort());
    this.pending.clear();
    this.pendingUrls.clear();
  }

  private async load(id: string): Promise<AudioBuffer> {
    const cacheKey = this.resolvedUrls.get(id);
    const cached = cacheKey ? this.cache.get(cacheKey) : undefined;
    if (cached) {
      this.cache.delete(cacheKey!);
      this.cache.set(cacheKey!, cached);
      return cached.buffer;
    }
    const pending = this.pending.get(id);
    if (pending) return pending.promise;
    const failedUntil = this.failures.get(id);
    if (failedUntil && Date.now() < failedUntil) throw new Error('Voice temporarily unavailable');
    this.failures.delete(id);

    const controller = new AbortController();
    const { signal } = controller;
    let timedOut = false;
    const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, this.timeoutMs);
    const resolver = this.resolver;
    const request = {} as Load;
    let resolvedUrl = '';
    const aborted = new Promise<never>((_, reject) => {
      signal.addEventListener('abort', () => reject(new Error('Voice load cancelled')), { once: true });
    });
    const work = async () => {
      const url = await resolver(id, signal);
      if (signal.aborted) throw new Error('Voice load cancelled');
      if (!url) throw new Error('Voice not in catalog');
      resolvedUrl = url;
      this.resolvedUrls.set(id, url);
      if (this.resolvedUrls.size > 512) this.resolvedUrls.delete(this.resolvedUrls.keys().next().value!);
      const sharedBuffer = this.cache.get(url);
      if (sharedBuffer) {
        this.cache.delete(url);
        this.cache.set(url, sharedBuffer);
        return sharedBuffer.buffer;
      }
      const sharedLoad = this.pendingUrls.get(url);
      if (sharedLoad && sharedLoad !== request) return sharedLoad.promise;
      this.pendingUrls.set(url, request);
      const response = await fetch(url, { cache: 'default', signal });
      if (!response.ok) throw new Error('Voice unavailable');
      const data = await response.arrayBuffer();
      if (signal.aborted) throw new Error('Voice load cancelled');
      const context = this.getContext();
      if (!context) throw new Error('Audio unsupported');
      const buffer = await context.decodeAudioData(data);
      if (signal.aborted) throw new Error('Voice load cancelled');
      if (this.pending.get(id) === request) this.save(url, buffer);
      return buffer;
    };
    request.controller = controller;
    // Defer resolver invocation until the pending entry exists, including sync resolvers.
    request.promise = Promise.race([Promise.resolve().then(work), aborted])
      .catch(error => {
        if (!signal.aborted || timedOut) {
          this.failures.set(id, Date.now() + 30000);
          if (this.failures.size > 128) this.failures.delete(this.failures.keys().next().value!);
        }
        throw error;
      })
      .finally(() => {
        clearTimeout(timeout);
        if (this.pending.get(id) === request) this.pending.delete(id);
        if (this.pendingUrls.get(resolvedUrl) === request) this.pendingUrls.delete(resolvedUrl);
      });
    this.pending.set(id, request);
    return request.promise;
  }

  private save(id: string, buffer: AudioBuffer): void {
    const bytes = buffer.length * buffer.numberOfChannels * 4;
    if (bytes > this.maxCacheBytes) return;
    while (this.cacheBytes + bytes > this.maxCacheBytes && this.cache.size) {
      const [key, entry] = this.cache.entries().next().value!;
      this.cache.delete(key);
      this.cacheBytes -= entry.bytes;
    }
    this.cache.set(id, { buffer, bytes });
    this.cacheBytes += bytes;
  }

  async preload(ids: readonly string[]): Promise<void> {
    const session = this.session;
    const unique = [...new Set(ids)];
    // At most two decodes per preload, never the whole voice library on mount.
    for (let i = 0; i < unique.length && session === this.session; i += 2) {
      await Promise.allSettled(unique.slice(i, i + 2).map(id => this.load(id)));
    }
  }

  play(id: string): void {
    if (!this.enabled || !id || this.activeId === id) return;
    this.playSequence([{ id }]);
  }

  playSequence(clips: readonly VoiceClip[]): void {
    if (!this.enabled || !clips.length) return;
    this.stop();
    this.activeId = 'id' in clips[0] ? clips[0].id : null;
    const token = this.generation;
    void (async () => {
      for (const clip of clips) {
        if (token !== this.generation || !this.enabled) return;
        try {
          if ('id' in clip) {
            this.activeId = clip.id;
            await this.playInternal(clip.id, token);
          } else await this.speakInternal(clip.text, clip.lang, token);
        } catch { /* Missing clips never block the task or the next clip. */ }
      }
      if (token === this.generation) this.activeId = null;
    })();
  }

  private async playInternal(id: string, token: number): Promise<void> {
    const context = this.getContext();
    if (!context || context.state !== 'running') {
      if (token === this.generation) this.activeId = null;
      return;
    }
    const buffer = await this.load(id);
    if (token !== this.generation || !this.enabled) return;
    if (context.state !== 'running') { this.activeId = null; return; }
    if (this.context !== context || !this.gain) {
      this.gain?.disconnect();
      this.context = context;
      this.gain = context.createGain();
      this.gain.gain.value = this.volume;
      this.gain.connect(context.destination);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.gain);
    this.active = source;
    await new Promise<void>(resolve => {
      const finish = () => {
        clearTimeout(timeout);
        source.onended = null;
        source.disconnect();
        if (this.active === source) this.active = null;
        if (this.finishPlayback === finish) this.finishPlayback = null;
        resolve();
      };
      // A lost ended event must not hold a voice sequence indefinitely.
      const timeout = setTimeout(() => { try { source.stop(); } catch { /* ended */ } finish(); }, (buffer.duration || 30) * 1000 + 1000);
      this.finishPlayback = finish;
      source.onended = finish;
      try { source.start(); } catch { finish(); }
    });
  }

  private async speakInternal(text: string, lang: string, token: number): Promise<void> {
    if (token !== this.generation || !text.trim() || typeof window === 'undefined'
      || !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') return;
    await new Promise<void>(resolve => {
      const speech = new SpeechSynthesisUtterance(text);
      speech.lang = lang;
      speech.rate = 0.86;
      speech.volume = this.volume;
      this.utterance = speech;
      const finish = () => {
        clearTimeout(timeout);
        speech.onend = null;
        speech.onerror = null;
        if (this.utterance === speech) this.utterance = null;
        if (this.finishPlayback === finish) this.finishPlayback = null;
        resolve();
      };
      const timeout = setTimeout(() => { window.speechSynthesis.cancel(); finish(); }, 60000);
      this.finishPlayback = finish;
      speech.onend = finish;
      speech.onerror = finish;
      try { window.speechSynthesis.speak(speech); } catch { finish(); }
    });
  }

  stop(): void {
    this.generation++;
    this.activeId = null;
    const source = this.active;
    this.active = null;
    if (source) {
      source.onended = null;
      try { source.stop(); } catch { /* Already stopped. */ }
      if (!this.finishPlayback) source.disconnect();
    }
    if (this.utterance) {
      this.utterance = null;
      try { window.speechSynthesis.cancel(); } catch { /* Speech is optional. */ }
    }
    this.finishPlayback?.();
  }

  setVolume(value: number): void {
    this.volume = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 1;
    if (this.gain) this.gain.gain.value = this.volume;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.stop();
  }
}
