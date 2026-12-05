export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function warmUpSpeechVoices(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.getVoices();
  } catch {
    // Ignore browser speech errors
  }
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech errors
  }
}

function findMatchingVoice(
  voices: SpeechSynthesisVoice[],
  locale: string
): SpeechSynthesisVoice | undefined {
  const lowerLocale = locale.toLowerCase();
  const prefix = lowerLocale.split('-')[0];
  return (
    voices.find((v) => v.lang.toLowerCase() === lowerLocale) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(`${prefix}-`)) ||
    voices.find((v) => v.lang.toLowerCase() === prefix)
  );
}

function findEnglishFallbackVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  return (
    voices.find((v) => v.lang.toLowerCase() === 'en-in') ||
    voices.find((v) => v.lang.toLowerCase() === 'en-us') ||
    voices.find((v) => v.lang.toLowerCase() === 'en-gb') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en'))
  );
}

export function hasLocaleVoice(locale: string): boolean | null {
  if (!isSpeechSupported()) return false;
  try {
    const voices = window.speechSynthesis.getVoices();
    if (voices.length === 0) return null; // Voices not populated yet or unavailable
    return Boolean(findMatchingVoice(voices, locale));
  } catch {
    return null;
  }
}

export interface SpeakOptions {
  fallbackEnglishText?: string;
  onStart?: () => void;
  onFallbackToEnglish?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

export function speakText(text: string, locale: string, callbacks?: SpeakOptions): boolean {
  if (!isSpeechSupported() || !text.trim()) {
    callbacks?.onError?.();
    return false;
  }

  const speakEnglishFallback = (voices: SpeechSynthesisVoice[]): boolean => {
    const fallbackText = callbacks?.fallbackEnglishText?.trim();
    if (!fallbackText || locale.toLowerCase().startsWith('en')) {
      callbacks?.onError?.();
      return false;
    }

    try {
      window.speechSynthesis.cancel();
      const fallbackUtterance = new SpeechSynthesisUtterance(fallbackText);
      const englishVoice = findEnglishFallbackVoice(voices);
      fallbackUtterance.lang = englishVoice?.lang || 'en-IN';
      if (englishVoice) {
        fallbackUtterance.voice = englishVoice;
      }
      fallbackUtterance.rate = 0.94;
      fallbackUtterance.pitch = 1;
      fallbackUtterance.onstart = () => {
        callbacks?.onFallbackToEnglish?.();
        callbacks?.onStart?.();
      };
      fallbackUtterance.onend = () => callbacks?.onEnd?.();
      fallbackUtterance.onerror = () => callbacks?.onError?.();
      window.speechSynthesis.speak(fallbackUtterance);
      callbacks?.onFallbackToEnglish?.();
      return true;
    } catch {
      callbacks?.onError?.();
      return false;
    }
  };

  try {
    window.speechSynthesis.cancel();
    const voices = window.speechSynthesis.getVoices();
    const isEnglish = locale.toLowerCase().startsWith('en');
    const matchedVoice = voices.length > 0 ? findMatchingVoice(voices, locale) : undefined;

    // If voices are loaded and no voice exists for this Indic language, switch cleanly to English audio fallback
    if (voices.length > 0 && !matchedVoice && !isEnglish && callbacks?.fallbackEnglishText) {
      const englishVoice = findEnglishFallbackVoice(voices);
      if (englishVoice) {
        return speakEnglishFallback(voices);
      }
      callbacks?.onError?.();
      return false;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = matchedVoice?.lang || locale;
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }
    utterance.rate = 0.94;
    utterance.pitch = 1;

    let handledFallback = false;
    utterance.onstart = () => callbacks?.onStart?.();
    utterance.onend = () => {
      if (!handledFallback) {
        callbacks?.onEnd?.();
      }
    };
    utterance.onerror = () => {
      if (!handledFallback && !isEnglish && callbacks?.fallbackEnglishText) {
        const latestVoices = window.speechSynthesis.getVoices();
        if (latestVoices.length === 0 || findEnglishFallbackVoice(latestVoices)) {
          handledFallback = true;
          speakEnglishFallback(latestVoices);
          return;
        }
      }
      callbacks?.onError?.();
    };

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    callbacks?.onError?.();
    return false;
  }
}
