// Shared effects preference. Media players keep their independent volume controls.
const SOUND_KEY = 'vetoschool:sound-enabled';
export function soundsEnabled() {
  try { return localStorage.getItem(SOUND_KEY) !== 'false'; } catch { return true; }
}
export function setSoundsEnabled(enabled: boolean) {
  try { localStorage.setItem(SOUND_KEY, String(enabled)); } catch { /* storage may be disabled */ }
  window.dispatchEvent(new Event('vetoschool:sound-change'));
}
