import { useCallback, useEffect, useRef } from 'react';
import { soundsEnabled } from '@/lib/soundPreferences';

const soundUrl = '/sounds/star-collected.mp3';
const volume = 0.8;

export function useDailyRewardSounds(open: boolean) {
  const player = useRef<HTMLAudioElement>();
  const prime = useRef<Promise<void>>();
  const generation = useRef(0);
  const stop = useCallback(() => {
    generation.current += 1;
    player.current?.pause();
    if (player.current) player.current.currentTime = 0;
  }, []);

  useEffect(() => {
    if (!open || typeof Audio === 'undefined') return;
    const audio = new Audio(soundUrl);
    audio.preload = 'auto';
    audio.volume = volume;
    audio.load();
    player.current = audio;
    return () => { stop(); player.current = undefined; prime.current = undefined; };
  }, [open, stop]);

  useEffect(() => {
    const changed = () => {
      if (!soundsEnabled()) stop();
    };
    window.addEventListener('vetoschool:sound-change', changed);
    window.addEventListener('storage', changed);
    return () => {
      window.removeEventListener('vetoschool:sound-change', changed);
      window.removeEventListener('storage', changed);
    };
  }, [stop]);

  const unlock = useCallback(() => {
    if (!soundsEnabled() || prime.current) return;
    const audio = player.current;
    if (!audio) return;
    // Safari grants playback permission per media element. Prime this exact
    // player inside the click, before the claim RPC consumes the user gesture.
    audio.volume = 0;
    prime.current = audio.play().then(() => {
      audio.pause();
      audio.currentTime = 0;
      audio.volume = volume;
    }).catch(() => { audio.volume = volume; prime.current = undefined; });
  }, []);

  const play = useCallback(async () => {
    if (!soundsEnabled()) return;
    const audio = player.current;
    if (!audio) return;
    const currentGeneration = generation.current;
    if (prime.current) await prime.current;
    if (currentGeneration !== generation.current || !soundsEnabled()) return;
    audio.currentTime = 0;
    audio.volume = volume;
    try { await audio.play(); }
    catch (error) {
      console.warn('Daily reward sound could not play', error);
    }
  }, []);

  return { unlock, play };
}
