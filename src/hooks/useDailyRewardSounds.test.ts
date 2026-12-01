import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ enabled: vi.fn() }));
vi.mock('@/lib/soundPreferences', () => ({ soundsEnabled: mocks.enabled }));
import { useDailyRewardSounds } from './useDailyRewardSounds';

type Player = {
  src: string; volume: number; currentTime: number; preload: string;
  load: ReturnType<typeof vi.fn>; play: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn>;
};
let players: Player[];
beforeEach(() => {
  players = [];
  mocks.enabled.mockReturnValue(true);
  vi.stubGlobal('Audio', vi.fn(function (src: string) {
    const audio: Player = { src, volume: 1, currentTime: 0, preload: '', load: vi.fn(), play: vi.fn(async () => {}), pause: vi.fn() };
    players.push(audio);
    return audio;
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('daily reward audio', () => {
  it('preloads and plays only the supplied star reward MP3', async () => {
    const { result } = renderHook(() => useDailyRewardSounds(true));
    expect(players).toHaveLength(1);
    const audio = players[0];
    expect(audio.src).toBe('/sounds/star-collected.mp3');
    expect(audio.preload).toBe('auto');
    expect(audio.load).toHaveBeenCalledTimes(1);
    await act(async () => { await result.current.play(); });
    expect(audio.play).toHaveBeenCalledTimes(1);
    expect(audio.volume).toBe(0.8);
  });
  it('primes the same player silently on claim before the delayed server response', async () => {
    const { result } = renderHook(() => useDailyRewardSounds(true));
    const audio = players[0];
    let gesture = true;
    let unlocked = false;
    const volumes: number[] = [];
    audio.play.mockImplementation(async () => {
      if (gesture) unlocked = true;
      if (!unlocked) throw new Error('NotAllowedError');
      volumes.push(audio.volume);
    });
    result.current.unlock();
    expect(audio.play).toHaveBeenCalledTimes(1);
    expect(volumes).toEqual([0]);
    gesture = false;
    await act(async () => { await result.current.play(); });
    expect(volumes).toEqual([0, 0.8]);
    expect(audio.pause).toHaveBeenCalledTimes(1);
    expect(audio.currentTime).toBe(0);
  });
  it('waits for silent priming before playing the award sound', async () => {
    const { result } = renderHook(() => useDailyRewardSounds(true));
    const audio = players[0];
    let resolve!: () => void;
    audio.play.mockImplementationOnce(() => new Promise<void>(r => { resolve = r; }));
    result.current.unlock();
    const playback = result.current.play();
    expect(audio.play).toHaveBeenCalledTimes(1);
    await act(async () => { resolve(); await playback; });
    expect(audio.play).toHaveBeenCalledTimes(2);
    expect(audio.volume).toBe(0.8);
  });
  it('cancels pending playback when the dialog closes', async () => {
    const { result, unmount } = renderHook(() => useDailyRewardSounds(true));
    const audio = players[0];
    let resolve!: () => void;
    audio.play.mockImplementationOnce(() => new Promise<void>(r => { resolve = r; }));
    result.current.unlock();
    const playback = result.current.play();
    unmount();
    await act(async () => { resolve(); await playback; });
    expect(audio.play).toHaveBeenCalledTimes(1);
    expect(audio.pause).toHaveBeenCalled();
  });
  it('follows the shared lesson sound setting and stops the active reward effect', async () => {
    const { result } = renderHook(() => useDailyRewardSounds(true));
    const audio = players[0];
    await act(async () => { await result.current.play(); });
    mocks.enabled.mockReturnValue(false);
    act(() => { window.dispatchEvent(new Event('vetoschool:sound-change')); });
    expect(audio.pause).toHaveBeenCalledTimes(1);
    await act(async () => { result.current.unlock(); await result.current.play(); });
    expect(audio.play).toHaveBeenCalledTimes(1);
  });
});
