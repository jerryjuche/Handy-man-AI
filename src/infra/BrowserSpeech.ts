import { SpeechLanguage, SpeechToTextPort, TextToSpeechPort } from '../core/ports';

const BCP47: Record<SpeechLanguage, string> = {
  en: 'en-NG',
  pcm: 'en-NG',
  ha: 'ha-NG',
  yo: 'yo-NG',
  ig: 'ig-NG',
};

/**
 * Fallback text-to-speech that runs in the browser. It is used only when the
 * server has no ElevenLabs key, or on 402/429 rate limit/quota fallback.
 */
export class BrowserTextToSpeech implements TextToSpeechPort {
  async speak(text: string, languageHint: SpeechLanguage): Promise<void> {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      throw new Error('Browser speech is not available.');
    }

    window.speechSynthesis.cancel();

    await new Promise<void>((resolve, reject) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = BCP47[languageHint];
      utterance.rate = 1.05;
      utterance.pitch = 1.0;
      utterance.onend = () => resolve();
      utterance.onerror = () => reject(new Error('Browser speech could not read that text.'));
      window.speechSynthesis.speak(utterance);
    });
  }

  stop(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }
}

/**
 * Fallback speech-to-text that runs in the browser or acts as a safe null-object fallback.
 */
export class BrowserSpeechToText implements SpeechToTextPort {
  async transcribe(
    _audioBlob: Blob,
    _languageHint: SpeechLanguage,
    _durationMs: number
  ): Promise<string> {
    // Pre-recorded audio blobs cannot be directly fed to browser SpeechRecognition (which requires live mic).
    // Returns empty string to allow typing fallback.
    return '';
  }
}
