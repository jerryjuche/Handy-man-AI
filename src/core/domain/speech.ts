import { z } from 'zod';

// Languages the app can offer for voice. Pidgin has no ISO code, so it uses the
// app's own short code and is mapped to an English voice.
export const SpeechLanguageSchema = z.enum(['en', 'pcm', 'ha', 'yo', 'ig']);
export type SpeechLanguage = z.infer<typeof SpeechLanguageSchema>;

export const SPEECH_LANGUAGES = SpeechLanguageSchema.options;

export const ELEVENLABS_TTS_MODEL = 'eleven_v3';
export const ELEVENLABS_STT_MODEL = 'scribe_v2';

// ElevenLabs TTS support:
// - en, ha: eleven_v3 with native code
// - yo: eleven_v4 with 'yo' code
// - pcm: eleven_v3 with 'en' voice code
// - ig: eleven_v4 without language_code (experimental multilingual phonetics)
export const TTS_LANGUAGE_SUPPORT: Record<SpeechLanguage, boolean> = {
  en: true,
  pcm: true,
  ha: true,
  yo: true,
  ig: true, // Experimental without language code
};

// Scribe v2 STT support:
// - en, ha, yo, ig: native Scribe v2 ISO-639-3 codes
// - pcm: scribe_v2 with 'eng' code (experimental fallback for Nigerian Pidgin)
export const STT_LANGUAGE_SUPPORT: Record<SpeechLanguage, boolean> = {
  en: true,
  pcm: true, // Experimental using 'eng' code
  ha: true,
  yo: true,
  ig: true,
};

// Language code sent to ElevenLabs TTS endpoint.
// null means omit the language_code parameter (needed for Igbo).
export const TTS_LANGUAGE_CODE: Record<SpeechLanguage, 'en' | 'ha' | 'yo' | null> = {
  en: 'en',
  pcm: 'en',
  ha: 'ha',
  yo: 'yo',
  ig: null, // Omit language_code to allow experimental synthesis
};

// Language code sent to Scribe v2 STT endpoint.
// Nigerian Pidgin sends 'eng' as experimental adapter code.
export const STT_LANGUAGE_CODE: Record<SpeechLanguage, 'eng' | 'hau' | 'yor' | 'ibo'> = {
  en: 'eng',
  pcm: 'eng', // Experimental mapping
  ha: 'hau',
  yo: 'yor',
  ig: 'ibo',
};

export function isTtsSupported(language: SpeechLanguage): boolean {
  return TTS_LANGUAGE_SUPPORT[language];
}

export function isSttSupported(language: SpeechLanguage): boolean {
  return STT_LANGUAGE_SUPPORT[language];
}

/**
 * Checks whether an operation for a language is experimental.
 * - Igbo TTS is experimental (synthesizes without language code).
 * - Pidgin STT is experimental (transcribes with English language code).
 */
export function isExperimental(operation: 'tts' | 'stt', language: SpeechLanguage): boolean {
  if (operation === 'tts' && language === 'ig') return true;
  if (operation === 'stt' && language === 'pcm') return true;
  return false;
}

export function speechSupportReason(
  operation: 'tts' | 'stt',
  language: SpeechLanguage
): string | null {
  if (operation === 'tts') {
    if (language === 'ig') {
      return '[Experimental] Igbo is synthesized with Eleven v4 without language code.';
    }
    return null;
  }
  if (operation === 'stt' && language === 'pcm') {
    return '[Experimental] Nigerian Pidgin is transcribed with Scribe v2 using English hint.';
  }
  return null;
}
