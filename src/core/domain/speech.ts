import { z } from 'zod';

// Languages the app can offer for voice. Pidgin has no ISO code, so it uses the
// app's own short code and is mapped to an English voice.
export const SpeechLanguageSchema = z.enum(['en', 'pcm', 'ha', 'yo', 'ig']);
export type SpeechLanguage = z.infer<typeof SpeechLanguageSchema>;

export const SPEECH_LANGUAGES = SpeechLanguageSchema.options;

export const ELEVENLABS_TTS_MODEL = 'eleven_v3';
export const ELEVENLABS_STT_MODEL = 'scribe_v2';

// Eleven v3 lists 70+ languages. Igbo is not one of them, so Igbo text-to-speech
// must not be offered or reported as working.
export const TTS_LANGUAGE_SUPPORT: Record<SpeechLanguage, boolean> = {
  en: true,
  pcm: true,
  ha: true,
  yo: true,
  ig: false,
};

// Scribe v2 lists 90+ languages including Yoruba, Igbo and Hausa. Nigerian Pidgin
// is not a listed language, so Pidgin audio is transcribed by the browser instead.
export const STT_LANGUAGE_SUPPORT: Record<SpeechLanguage, boolean> = {
  en: true,
  pcm: false,
  ha: true,
  yo: true,
  ig: true,
};

// Pidgin text is spoken with an English voice, as agreed for this integration.
export const TTS_LANGUAGE_CODE: Record<SpeechLanguage, 'en' | 'ha' | 'yo' | null> = {
  en: 'en',
  pcm: 'en',
  ha: 'ha',
  yo: 'yo',
  ig: null,
};

// Scribe accepts ISO 639-3 codes.
export const STT_LANGUAGE_CODE: Record<SpeechLanguage, 'eng' | 'hau' | 'yor' | 'ibo' | null> = {
  en: 'eng',
  pcm: null,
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
 * Plain-language reason a pair is unavailable. Used in the voice lab and in error
 * responses so the UI never silently pretends an unsupported pair works.
 */
export function speechSupportReason(
  operation: 'tts' | 'stt',
  language: SpeechLanguage
): string | null {
  if (operation === 'tts') {
    if (language === 'ig') {
      return 'Eleven v3 does not list Igbo for text-to-speech.';
    }
    return null;
  }
  if (language === 'pcm') {
    return 'Scribe v2 does not list Nigerian Pidgin. Use the browser transcriber for Pidgin.';
  }
  return null;
}
