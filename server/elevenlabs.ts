import { z } from 'zod';
import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js';
import {
  checkCreditGuard,
  checkSttCreditGuard,
  markQuotaExceeded,
  recordSynthesizedChars,
  recordTranscribedSeconds,
} from './creditGuard';
import { getCachedAudio, saveCachedAudio } from './phraseCache';
import {
  ELEVENLABS_STT_MODEL,
  ELEVENLABS_TTS_MODEL,
  STT_LANGUAGE_CODE,
  SpeechLanguage,
  SpeechLanguageSchema,
  TTS_LANGUAGE_CODE,
  isSttSupported,
  isTtsSupported,
  speechSupportReason,
} from '../src/core/domain/speech';

export const MAX_TTS_CHARACTERS = 3000;
export const MAX_AUDIO_BYTES = 5 * 1024 * 1024;
export const MAX_AUDIO_DURATION_MS = 20_000;

// A stock public voice documented by ElevenLabs. Any workspace voice can be used
// by setting ELEVENLABS_VOICE_ID; no voice id is stored in the client bundle.
export const DEFAULT_VOICE_ID = 'JBFqnCBsd6RMkjVDRZzb';

const DEFAULT_API_BASE = 'https://api.elevenlabs.io';

export const TtsRequestSchema = z
  .object({
    text: z.string().trim().min(1).max(MAX_TTS_CHARACTERS),
    language: SpeechLanguageSchema,
  })
  .strict();

export const SttRequestSchema = z
  .object({
    audioBase64: z.string().min(1),
    mimeType: z.string().min(1).max(120),
    language: SpeechLanguageSchema,
    durationMs: z.number().int().nonnegative().max(MAX_AUDIO_DURATION_MS),
  })
  .strict();

export type TtsRequest = z.infer<typeof TtsRequestSchema>;
export type SttRequest = z.infer<typeof SttRequestSchema>;

export type VoiceErrorCode =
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
  | 'network_error';

export class VoiceError extends Error {
  constructor(
    public readonly code: VoiceErrorCode,
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'VoiceError';
  }
}

function apiBase(): string {
  return (process.env.ELEVENLABS_API_BASE || DEFAULT_API_BASE).replace(/\/+$/, '');
}

function apiKey(): string {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key || !key.trim()) {
    throw new VoiceError(
      'not_configured',
      503,
      'Text-to-speech and transcription are not configured on this server.'
    );
  }
  return key.trim();
}

export function isVoiceConfigured(): boolean {
  return Boolean(process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_API_KEY.trim());
}

export function createElevenLabsClient(): ElevenLabsClient {
  return new ElevenLabsClient({
    apiKey: apiKey(),
    baseUrl: process.env.ELEVENLABS_API_BASE || undefined,
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Calls the ElevenLabs API. Retries only on 429, with two bounded backoffs.
 * Never logs the request body, so text and audio never reach stdout.
 */
async function callElevenLabs(
  url: string,
  init: RequestInit,
  attempts = 3
): Promise<Response> {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(url, init);
    } catch {
      throw new VoiceError(
        'network_error',
        502,
        'The voice service could not be reached. Please try again.'
      );
    }

    if (response.status === 402) {
      markQuotaExceeded();
      throw new VoiceError(
        'quota_exceeded',
        402,
        'ElevenLabs quota exceeded. Please switch to browser speech fallback.'
      );
    }

    if (response.status === 429 && attempt < attempts - 1) {
      await sleep(400 * 2 ** attempt);
      continue;
    }

    if (response.status === 429) {
      throw new VoiceError(
        'upstream_rate_limited',
        429,
        'The voice service is busy. Please try again shortly.'
      );
    }

    return response;
  }

  throw new VoiceError(
    'upstream_rate_limited',
    429,
    'The voice service is busy. Please try again shortly.'
  );
}

export interface SynthesizedSpeech {
  audio: Buffer;
  contentType: string;
  model: string;
}

export async function synthesizeSpeech(input: TtsRequest): Promise<SynthesizedSpeech> {
  if (!isTtsSupported(input.language)) {
    throw new VoiceError(
      'unsupported_language',
      422,
      speechSupportReason('tts', input.language) || 'This language is not supported.'
    );
  }

  // Eleven v3 does not list Yoruba (only 74 languages). Eleven v4 added Yoruba.
  // Igbo is synthesized using Eleven v4 without language_code (experimental).
  const modelId =
    input.language === 'yo' || input.language === 'ig'
      ? 'eleven_v4'
      : ELEVENLABS_TTS_MODEL;

  // Verify configuration first
  apiKey();

  // 1. Check Phrase Cache: reuse stored audio for repeated phrases (saves credits & latency)
  const cached = getCachedAudio(input.text, input.language, modelId);
  if (cached) {
    return {
      audio: cached,
      contentType: 'audio/mpeg',
      model: modelId,
    };
  }

  // 2. Enforce Credit Guard
  try {
    checkCreditGuard(input.text.length);
  } catch {
    throw new VoiceError(
      'quota_exceeded',
      402,
      'Global credit guard triggered. Falling back to browser speech.'
    );
  }

  const languageCode = TTS_LANGUAGE_CODE[input.language];

  const voiceId = (process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE_ID).trim();
  const url = `${apiBase()}/v1/text-to-speech/${encodeURIComponent(
    voiceId
  )}?output_format=mp3_44100_128`;

  const bodyPayload: Record<string, unknown> = {
    text: input.text,
    model_id: modelId,
  };
  if (languageCode) {
    bodyPayload.language_code = languageCode;
  }

  const response = await callElevenLabs(url, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey(),
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify(bodyPayload),
  });

  if (!response.ok) {
    throw new VoiceError(
      'upstream_error',
      502,
      'The voice service could not produce audio for that request.'
    );
  }

  const audio = Buffer.from(await response.arrayBuffer());
  if (audio.byteLength === 0) {
    throw new VoiceError(
      'upstream_error',
      502,
      'The voice service returned no audio.'
    );
  }

  recordSynthesizedChars(input.text.length);
  saveCachedAudio(input.text, input.language, modelId, audio);

  return {
    audio,
    contentType: response.headers.get('content-type') || 'audio/mpeg',
    model: modelId,
  };
}

export interface TranscriptionResult {
  text: string;
  language: SpeechLanguage;
  model: string;
}

const TranscriptionResponseSchema = z.object({ text: z.string() });

export async function transcribeAudio(input: SttRequest): Promise<TranscriptionResult> {
  if (!isSttSupported(input.language)) {
    throw new VoiceError(
      'unsupported_language',
      422,
      speechSupportReason('stt', input.language) || 'This language is not supported.'
    );
  }

  const languageCode = STT_LANGUAGE_CODE[input.language];

  const audio = Buffer.from(input.audioBase64, 'base64');
  if (audio.byteLength === 0) {
    throw new VoiceError('invalid_input', 400, 'No audio was received.');
  }
  if (audio.byteLength > MAX_AUDIO_BYTES) {
    throw new VoiceError(
      'audio_too_large',
      413,
      'Audio must be 5 MB or smaller.'
    );
  }
  if (input.durationMs > MAX_AUDIO_DURATION_MS) {
    throw new VoiceError(
      'audio_too_long',
      422,
      'Audio must be 20 seconds or shorter.'
    );
  }

  const audioSec = input.durationMs / 1000;
  try {
    checkSttCreditGuard(audioSec);
  } catch {
    throw new VoiceError(
      'quota_exceeded',
      402,
      'Global audio transcription credit guard triggered. Falling back to browser speech.'
    );
  }

  const form = new FormData();
  form.append('file', new Blob([audio], { type: input.mimeType }), 'utterance');
  form.append('model_id', ELEVENLABS_STT_MODEL);
  form.append('language_code', languageCode);

  const response = await callElevenLabs(`${apiBase()}/v1/speech-to-text`, {
    method: 'POST',
    headers: { 'xi-api-key': apiKey() },
    body: form,
  });

  if (!response.ok) {
    throw new VoiceError(
      'upstream_error',
      502,
      'The voice service could not transcribe that recording.'
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new VoiceError(
      'upstream_error',
      502,
      'The voice service returned an unreadable response.'
    );
  }

  const parsed = TranscriptionResponseSchema.safeParse(payload);
  if (!parsed.success) {
    throw new VoiceError(
      'upstream_error',
      502,
      'The voice service returned an unreadable response.'
    );
  }

  recordTranscribedSeconds(audioSec);

  return {
    text: parsed.data.text,
    language: input.language,
    model: ELEVENLABS_STT_MODEL,
  };
}
