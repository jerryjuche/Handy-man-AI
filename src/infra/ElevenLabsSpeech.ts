import { z } from 'zod';
import { SpeechLanguage, SpeechToTextPort, TextToSpeechPort } from '../core/ports';
import { BrowserSpeechToText, BrowserTextToSpeech } from './BrowserSpeech';

export type VoiceApiErrorCode =
  | 'invalid_input'
  | 'forbidden'
  | 'unauthorized'
  | 'not_configured'
  | 'unsupported_language'
  | 'audio_too_large'
  | 'audio_too_long'
  | 'quota_exceeded'
  | 'rate_limited'
  | 'upstream_rate_limited'
  | 'upstream_error'
  | 'network_error'
  | 'playback_failed'
  | 'unreadable_response';

export class VoiceApiError extends Error {
  constructor(
    public readonly code: VoiceApiErrorCode | string,
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'VoiceApiError';
  }
}

const ErrorBodySchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});

const CapabilitiesSchema = z.object({
  configured: z.boolean(),
  tts: z.object({
    model: z.string(),
    languages: z.record(z.string(), z.boolean()),
  }),
  stt: z.object({
    model: z.string(),
    languages: z.record(z.string(), z.boolean()),
  }),
  creditGuard: z
    .object({
      dailyChars: z.number(),
      maxDailyChars: z.number(),
      isQuotaExceeded: z.boolean(),
    })
    .optional(),
});

const TranscriptionSchema = z.object({ text: z.string() });

export interface SpeechCapabilities {
  configured: boolean;
  ttsModel: string;
  sttModel: string;
  ttsLanguages: Partial<Record<SpeechLanguage, boolean>>;
  sttLanguages: Partial<Record<SpeechLanguage, boolean>>;
  creditGuard?: {
    dailyChars: number;
    maxDailyChars: number;
    isQuotaExceeded: boolean;
  };
}

const DISABLED_CAPABILITIES: SpeechCapabilities = {
  configured: false,
  ttsModel: 'none',
  sttModel: 'none',
  ttsLanguages: {},
  sttLanguages: {},
};

let capabilitiesPromise: Promise<SpeechCapabilities> | null = null;

async function fetchCapabilities(): Promise<SpeechCapabilities> {
  try {
    const response = await fetch('/api/voice/capabilities');
    if (!response.ok) return DISABLED_CAPABILITIES;
    const parsed = CapabilitiesSchema.safeParse(await response.json());
    if (!parsed.success) return DISABLED_CAPABILITIES;
    return {
      configured: parsed.data.configured,
      ttsModel: parsed.data.tts.model,
      sttModel: parsed.data.stt.model,
      ttsLanguages: parsed.data.tts.languages as Partial<Record<SpeechLanguage, boolean>>,
      sttLanguages: parsed.data.stt.languages as Partial<Record<SpeechLanguage, boolean>>,
      creditGuard: parsed.data.creditGuard,
    };
  } catch {
    return DISABLED_CAPABILITIES;
  }
}

/** Cached, read-only view of what the server can do. */
export function loadSpeechCapabilities(): Promise<SpeechCapabilities> {
  if (!capabilitiesPromise) {
    capabilitiesPromise = fetchCapabilities();
  }
  return capabilitiesPromise;
}

export function clearSpeechCapabilitiesCache(): void {
  capabilitiesPromise = null;
}

async function toVoiceApiError(response: Response): Promise<VoiceApiError> {
  const body = await response.json().catch(() => null);
  const parsed = ErrorBodySchema.safeParse(body);
  if (parsed.success) {
    return new VoiceApiError(parsed.data.error.code, response.status, parsed.data.error.message);
  }
  return new VoiceApiError('upstream_error', response.status, 'The voice service failed.');
}

function blobToBase64(blob: Blob): Promise<string> {
  if (typeof FileReader === 'undefined') {
    return blob.arrayBuffer().then((buf) => {
      if (typeof Buffer !== 'undefined') {
        return Buffer.from(buf).toString('base64');
      }
      const bytes = new Uint8Array(buf);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      return btoa(binary);
    });
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () =>
      reject(new VoiceApiError('invalid_input', 0, 'The recording could not be read.'));
    reader.readAsDataURL(blob);
  });
}

export class ElevenLabsSpeechToText implements SpeechToTextPort {
  async transcribe(
    audioBlob: Blob,
    languageHint: SpeechLanguage,
    durationMs: number,
    authToken?: string
  ): Promise<string> {
    const audioBase64 = await blobToBase64(audioBlob);
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

    try {
      const response = await fetch('/api/voice/stt', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          audioBase64,
          mimeType: audioBlob.type || 'audio/webm',
          language: languageHint,
          durationMs: Math.min(20000, Math.round(durationMs)),
        }),
      });

      // Graceful fallback to browser voice on 402 (payment required/quota) or 429 (rate limited)
      if (response.status === 402 || response.status === 429) {
        const fallback = new BrowserSpeechToText();
        return await fallback.transcribe(audioBlob, languageHint, durationMs);
      }

      if (!response.ok) {
        throw await toVoiceApiError(response);
      }

      const parsed = TranscriptionSchema.safeParse(await response.json().catch(() => null));
      if (!parsed.success) {
        throw new VoiceApiError(
          'unreadable_response',
          response.status,
          'The transcription service returned an unreadable response.'
        );
      }

      return parsed.data.text;
    } catch (err) {
      if (err instanceof VoiceApiError && (err.status === 402 || err.status === 429)) {
        const fallback = new BrowserSpeechToText();
        return await fallback.transcribe(audioBlob, languageHint, durationMs);
      }
      throw err;
    }
  }
}

export class ElevenLabsTextToSpeech implements TextToSpeechPort {
  private audio: HTMLAudioElement | null = null;
  private objectUrl: string | null = null;

  async speak(text: string, languageHint: SpeechLanguage, authToken?: string): Promise<void> {
    this.stop();

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

      const response = await fetch('/api/voice/tts', {
        method: 'POST',
        headers,
        body: JSON.stringify({ text, language: languageHint }),
      });

      // Graceful fallback to browser speech on 402 (quota exceeded) or 429 (rate limited)
      if (response.status === 402 || response.status === 429) {
        const fallback = new BrowserTextToSpeech();
        return await fallback.speak(text, languageHint);
      }

      if (!response.ok) {
        throw await toVoiceApiError(response);
      }

      const blob = await response.blob();
      if (blob.size === 0) {
        throw new VoiceApiError('upstream_error', response.status, 'No audio was returned.');
      }

      const objectUrl = URL.createObjectURL(blob);
      this.objectUrl = objectUrl;
      const audio = new Audio(objectUrl);
      this.audio = audio;

      await new Promise<void>((resolve, reject) => {
        audio.onended = () => resolve();
        audio.onerror = () =>
          reject(new VoiceApiError('playback_failed', 0, 'The audio could not be played.'));
        audio.play().catch(() =>
          reject(new VoiceApiError('playback_failed', 0, 'The audio could not be played.'))
        );
      });

      this.release();
    } catch (err) {
      if (err instanceof VoiceApiError && (err.status === 402 || err.status === 429)) {
        const fallback = new BrowserTextToSpeech();
        return await fallback.speak(text, languageHint);
      }
      throw err;
    }
  }

  stop(): void {
    if (this.audio) {
      this.audio.pause();
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio = null;
    }
    this.release();
  }

  private release(): void {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }
}

/**
 * Uses ElevenLabs when the server is configured, otherwise the browser voice.
 */
export async function createTextToSpeech(): Promise<TextToSpeechPort> {
  const capabilities = await loadSpeechCapabilities();
  return capabilities.configured
    ? new ElevenLabsTextToSpeech()
    : new BrowserTextToSpeech();
}
