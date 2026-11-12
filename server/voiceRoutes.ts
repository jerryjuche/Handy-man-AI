import { Router, Request, Response } from 'express';
import { AdminCheckError, requireAdmin } from './admin';
import {
  MAX_AUDIO_BYTES,
  MAX_TTS_CHARACTERS,
  SttRequestSchema,
  TtsRequestSchema,
  VoiceError,
  isVoiceConfigured,
  synthesizeSpeech,
  transcribeAudio,
} from './elevenlabs';
import {
  ELEVENLABS_STT_MODEL,
  ELEVENLABS_TTS_MODEL,
  STT_LANGUAGE_SUPPORT,
  TTS_LANGUAGE_SUPPORT,
} from '../src/core/domain/speech';

export const voiceRouter = Router();

function sendError(res: Response, error: unknown): void {
  if (error instanceof VoiceError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }
  if (error instanceof AdminCheckError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }
  // Unknown failures are reported generically; request bodies are never logged.
  res.status(500).json({
    error: { code: 'internal_error', message: 'The voice service failed.' },
  });
}

// Which pairs the configured models can actually handle.
voiceRouter.get('/capabilities', (_req: Request, res: Response) => {
  res.json({
    configured: isVoiceConfigured(),
    tts: { model: ELEVENLABS_TTS_MODEL, languages: TTS_LANGUAGE_SUPPORT },
    stt: { model: ELEVENLABS_STT_MODEL, languages: STT_LANGUAGE_SUPPORT },
  });
});

voiceRouter.get('/admin-check', async (req: Request, res: Response) => {
  try {
    await requireAdmin(req.headers.authorization);
    res.json({ admin: true });
  } catch (error) {
    sendError(res, error);
  }
});

voiceRouter.post('/tts', async (req: Request, res: Response) => {
  const parsed = TtsRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendError(
      res,
      new VoiceError(
        'invalid_input',
        400,
        `Text must be 1 to ${MAX_TTS_CHARACTERS} characters.`
      )
    );
    return;
  }

  try {
    const result = await synthesizeSpeech(parsed.data);
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('X-Voice-Model', result.model);
    res.setHeader('X-Voice-Language', parsed.data.language);
    res.status(200).send(result.audio);
  } catch (error) {
    sendError(res, error);
  }
});

voiceRouter.post('/stt', async (req: Request, res: Response) => {
  const rawBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
  if (rawBase64.length > Math.ceil((MAX_AUDIO_BYTES * 4) / 3) + 8) {
    sendError(res, new VoiceError('audio_too_large', 413, 'Audio must be 5 MB or smaller.'));
    return;
  }

  const parsed = SttRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    const tooLong = parsed.error.issues.some((issue) => issue.path.includes('durationMs'));
    sendError(
      res,
      tooLong
        ? new VoiceError('audio_too_long', 422, 'Audio must be 20 seconds or shorter.')
        : new VoiceError('invalid_input', 400, 'The recording details are not valid.')
    );
    return;
  }

  try {
    const result = await transcribeAudio(parsed.data);
    // The transcript is returned to the caller only; it is never logged or stored.
    res.json({ text: result.text, language: result.language, model: result.model });
  } catch (error) {
    sendError(res, error);
  }
});
