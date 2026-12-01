import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang } from '@/lib/i18n';

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
type VoiceError = 'voiceUnsupported' | 'voicePermission' | 'voiceNoSpeech' | 'voiceError';

export function useVoiceInput({ lang, scope, disabled, input, setInput }: {
  lang: Lang; scope: string; disabled: boolean; input: string; setInput: (value: string) => void;
}) {
  const recognitionRef = useRef<Recognition | null>(null);
  const draftBeforeRecordingRef = useRef('');
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<VoiceError | null>(null);

  const cancel = useCallback(() => {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      recognition.onresult = null; recognition.onerror = null; recognition.onend = null;
      recognition.abort();
    }
    setListening(false);
  }, []);

  useEffect(() => {
    setError(null);
    return cancel;
  }, [scope, lang, disabled, cancel]);

  const discard = () => {
    cancel();
    setInput(draftBeforeRecordingRef.current);
    setError(null);
  };

  const toggle = () => {
    if (recognitionRef.current) {
      // Keep handlers until onend to receive the final words after stopping.
      try { recognitionRef.current.stop(); } catch { cancel(); }
      return;
    }
    if (disabled) return;
    const browser = window as SpeechWindow;
    const Constructor = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    setError(null);
    if (!Constructor) { setError('voiceUnsupported'); return; }
    try {
      const recognition = new Constructor();
      draftBeforeRecordingRef.current = input;
      const prefix = input.trimEnd();
      let heardSpeech = false;
      recognition.lang = { ru: 'ru-RU', en: 'en-US', ua: 'uk-UA' }[lang];
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = event => {
        if (recognitionRef.current !== recognition) return;
        // Results include earlier final phrases; rebuild to avoid duplicates.
        const transcript = Array.from(event.results).map(result => result[0]?.transcript ?? '').join(' ').trim();
        if (!transcript) return;
        heardSpeech = true;
        const text = `${prefix}${prefix ? ' ' : ''}${transcript}`;
        setInput(text.slice(0, 1000));
        if (text.length >= 1000) recognition.stop();
      };
      recognition.onerror = event => {
        if (recognitionRef.current !== recognition) return;
        const reason: VoiceError | null = event.error === 'aborted' ? null
          : ['not-allowed', 'service-not-allowed'].includes(event.error) ? 'voicePermission'
          : event.error === 'no-speech' ? 'voiceNoSpeech' : 'voiceError';
        cancel(); setError(reason);
      };
      recognition.onend = () => {
        if (recognitionRef.current !== recognition) return;
        recognitionRef.current = null;
        setListening(false);
        if (!heardSpeech) setError('voiceNoSpeech');
      };
      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch { cancel(); setError('voiceError'); }
  };

  return { listening, error, toggle, cancel, discard };
}
