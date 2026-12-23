interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike {
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getRecognitionCtor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function createSpeechRecognition(handlers: {
  onTranscript: (text: string, isFinal: boolean) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}): SpeechRecognitionLike | null {
  const Ctor = getRecognitionCtor();
  if (!Ctor) return null;

  const recognition = new Ctor();
  recognition.lang = 'en-GB';
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event: SpeechRecognitionEventLike) => {
    let finalTranscript = '';
    let interimTranscript = '';

    for (let i = 0; i < event.results.length; i += 1) {
      const result = event.results[i];
      const text = result[0]?.transcript ?? '';
      if (result.isFinal) {
        finalTranscript += text;
      } else {
        interimTranscript += text;
      }
    }

    const combined = (finalTranscript || interimTranscript).trim();
    if (combined) {
      handlers.onTranscript(combined, finalTranscript.trim().length > 0);
    }
  };

  recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
    if (event.error === 'aborted' || event.error === 'no-speech') {
      return;
    }
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      handlers.onError('Microphone access was denied. You can type your message instead.');
      return;
    }
    handlers.onError('Voice input could not transcribe audio. Please try again or type.');
  };

  recognition.onend = () => {
    handlers.onEnd();
  };

  return recognition;
}

export function getEnglishVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSynthesisSupported()) return [];
  const all = window.speechSynthesis.getVoices();
  const english = all.filter((v) => v.lang.toLowerCase().startsWith('en'));
  return english.length > 0 ? english : all;
}

export function pickPreferredMargaretVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const preferredNames = ['serena', 'kate', 'martha', 'libby', 'sonia', 'samantha', 'karen', 'moira', 'fiona'];
  for (const name of preferredNames) {
    const found = voices.find((v) => v.name.toLowerCase().includes(name));
    if (found) return found;
  }
  const british = voices.find((v) => v.lang.toLowerCase() === 'en-gb');
  return british ?? voices[0];
}

export function speakText(options: {
  text: string;
  voiceURI?: string;
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
}): boolean {
  if (!isSpeechSynthesisSupported()) return false;
  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(options.text);
  const voices = getEnglishVoices();
  const chosen = options.voiceURI
    ? voices.find((v) => v.voiceURI === options.voiceURI) ?? pickPreferredMargaretVoice(voices)
    : pickPreferredMargaretVoice(voices);

  if (chosen) {
    utterance.voice = chosen;
    utterance.lang = chosen.lang;
  } else {
    utterance.lang = 'en-GB';
  }

  utterance.rate = Math.min(1.4, Math.max(0.6, options.rate ?? 0.92));
  utterance.pitch = 0.98;
  utterance.onstart = () => options.onStart?.();
  utterance.onend = () => options.onEnd?.();
  utterance.onerror = () => options.onEnd?.();

  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  window.speechSynthesis.cancel();
}
