let context: AudioContext | null = null;

// Effects and voices share the device audio context, but have separate channels.
export function getInteractiveAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Context = window.AudioContext || (window as typeof window & {
    webkitAudioContext?: typeof AudioContext;
  }).webkitAudioContext;
  if (!Context) return null;
  if (!context || context.state === 'closed') context = new Context();
  return context;
}
