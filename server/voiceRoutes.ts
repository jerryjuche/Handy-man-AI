import { Router, Request, Response } from 'express';
import { AdminCheckError, requireAdmin, verifyUser, supabaseConfig } from './admin';
import { checkUserRateLimit } from './rateLimiter';
import { getCreditGuardStatus } from './creditGuard';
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

// Minimal Supabase email sign-in endpoint for Voice Lab (dev/admin use only)
voiceRouter.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      res.status(400).json({ error: { code: 'invalid_input', message: 'Email and password are required.' } });
      return;
    }

    const { url, anonKey } = supabaseConfig();
    const tokenResponse = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });

    const data = await tokenResponse.json();
    if (!tokenResponse.ok) {
      res.status(tokenResponse.status).json({
        error: {
          code: 'auth_failed',
          message: data?.error_description || data?.msg || 'Authentication failed with Supabase.',
        },
      });
      return;
    }

    res.json({
      access_token: data.access_token,
      user: {
        id: data.user?.id,
        email: data.user?.email,
      },
    });
  } catch (error) {
    sendError(res, error);
  }
});

// Which pairs the configured models can actually handle + credit guard status
voiceRouter.get('/capabilities', (_req: Request, res: Response) => {
  const creditStatus = getCreditGuardStatus();
  res.json({
    configured: isVoiceConfigured(),
    tts: { model: ELEVENLABS_TTS_MODEL, languages: TTS_LANGUAGE_SUPPORT },
    stt: { model: ELEVENLABS_STT_MODEL, languages: STT_LANGUAGE_SUPPORT },
    creditGuard: creditStatus,
  });
});

voiceRouter.get('/admin-check', async (req: Request, res: Response) => {
  try {
    await requireAdmin(req.headers.authorization, { ip: req.ip, headers: req.headers });
    res.json({ admin: true });
  } catch (error) {
    sendError(res, error);
  }
});

// Middleware to authenticate user and enforce per-user rate limit
async function authenticateAndRateLimit(req: Request, res: Response): Promise<string | null> {
  const authHeader = req.headers.authorization;
  let userId: string;

  try {
    const user = await verifyUser(authHeader, { ip: req.ip, headers: req.headers });
    userId = user.id;
  } catch (err) {
    sendError(res, err);
    return null;
  }

  const rateCheck = checkUserRateLimit(userId);
  if (!rateCheck.allowed) {
    res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
    sendError(
      res,
      new VoiceError(
        'rate_limited',
        429,
        `Voice rate limit exceeded. Please wait ${rateCheck.retryAfterSeconds}s before retrying.`
      )
    );
    return null;
  }

  return userId;
}

voiceRouter.post('/tts', async (req: Request, res: Response) => {
  const userId = await authenticateAndRateLimit(req, res);
  if (!userId) return;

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
  const userId = await authenticateAndRateLimit(req, res);
  if (!userId) return;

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
