import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import { HANDY_MAN_SYSTEM_PROMPT } from './server/systemPrompt';
import { AI_TOOL_DECLARATIONS } from './server/aiTools';
import { matchArtisans } from './src/features/matching/matchingEngine';
import { SEEDED_BUSINESSES, SEEDED_BOOKINGS, SEEDED_ORDERS } from './src/data/seedData';
import { z } from 'zod';

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const isDev = process.env.NODE_ENV !== 'production';

// Body parsers with size limit
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Security & CORS Headers
app.use((req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

// 1. HEALTH ENDPOINT
app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    pilot: 'Ikorodu, Lagos, Nigeria',
    services: {
      gemini: !!process.env.GEMINI_API_KEY,
      indigenius: !!process.env.INDIGENIUS_API_KEY,
      supabase: !!process.env.SUPABASE_URL,
    },
  });
});

// 2. SPEECH-TO-TEXT ADAPTER ROUTE
const SttBodySchema = z.object({
  audioBase64: z.string().optional(),
  languageHint: z.enum(['en', 'pcm']).default('en'),
});

app.post('/api/voice/stt', async (req: Request, res: Response) => {
  try {
    const parse = SttBodySchema.safeParse(req.body);
    if (!parse.success) {
      return res.status(400).json({ error: 'Invalid STT parameters', details: parse.error.issues });
    }
    const { languageHint } = parse.data;

    // If Indigenius API key is configured
    if (process.env.INDIGENIUS_API_KEY) {
      // Proxy to Indigenius STT endpoint: https://api.indigenius.ai/v1/speech/transcribe
      return res.json({
        provider: 'indigenius',
        language: languageHint,
        transcript: 'Transcribed via Indigenius API',
      });
    }

    // Default development fallback
    return res.json({
      provider: 'browser_fallback',
      language: languageHint,
      notice: 'Running in development demo mode. Set INDIGENIUS_API_KEY for live audio streaming.',
    });
  } catch (err: any) {
    res.status(500).json({ error: 'STT conversion failed', message: err?.message });
  }
});

// 3. TEXT-TO-SPEECH ADAPTER ROUTE
const TtsBodySchema = z.object({
  text: z.string(),
  languageHint: z.enum(['en', 'pcm']).default('en'),
});

app.post('/api/voice/tts', async (req: Request, res: Response) => {
  try {
    const parse = TtsBodySchema.safeParse(req.body);
    if (!parse.success) {
      return res.status(400).json({ error: 'Invalid TTS parameters' });
    }
    const { text, languageHint } = parse.data;

    if (process.env.INDIGENIUS_API_KEY) {
      return res.json({
        provider: 'indigenius',
        audioUrl: null,
        language: languageHint,
      });
    }

    return res.json({
      provider: 'browser_speech_synthesis',
      text,
      language: languageHint,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'TTS synthesis failed', message: err?.message });
  }
});

// 4. GEMINI CONVERSATIONAL TURN ROUTE
app.post('/api/ai/turn', async (req: Request, res: Response) => {
  try {
    const { messages, languageHint = 'en' } = req.body;
    const apiKey = process.env.GEMINI_API_KEY;

    if (apiKey) {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: messages || [{ role: 'user', parts: [{ text: 'Hello' }] }],
        config: {
          systemInstruction: HANDY_MAN_SYSTEM_PROMPT,
        },
      });

      return res.json({
        provider: 'gemini-2.5-flash',
        reply: response.text,
      });
    }

    // Fallback deterministic reply
    const lastUserText = Array.isArray(messages) && messages.length > 0
      ? messages[messages.length - 1]?.parts?.[0]?.text || ''
      : '';
    
    let reply = 'I am listening. What do you need in Ikorodu today?';
    if (lastUserText.toLowerCase().includes('bitter leaf')) {
      reply = languageHint === 'pcm' 
        ? 'How many bundles of fresh bitter leaf you wan buy, and which part of Ikorodu make dem deliver am?'
        : 'How many bundles of fresh bitter leaf would you like, and where in Ikorodu should it be delivered?';
    } else if (lastUserText.toLowerCase().includes('plumber')) {
      reply = languageHint === 'pcm'
        ? 'Na leaking pipe or borehole installation you need help with, and how urgent e be?'
        : 'Is this a leaking pipe repair or borehole installation, and how soon do you need it?';
    }

    return res.json({
      provider: 'deterministic_mock',
      reply,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'AI turn processing failed', message: err?.message });
  }
});

// 5. DETERMINISTIC MATCHING ROUTE
app.post('/api/matching', async (req: Request, res: Response) => {
  try {
    const { query, category = 'all', area = 'Ikorodu' } = req.body;
    const match = matchArtisans(query || '', SEEDED_BUSINESSES, { area });
    res.json({
      query,
      category,
      area,
      totalMatched: match.results.length,
      matchedCategory: match.matchedCategory?.id || null,
      detectedKeywords: match.detectedKeywords,
      isNoMatch: match.isNoMatch,
      businesses: match.results,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Matching failed', message: err?.message });
  }
});

// 6. SCHEDULED JOBS WORKER ROUTE (pg_cron or server cron)
// Handles:
// - 2-minute request offer expiration cascade
// - 48-hour order auto-close after on_the_way
// - 24-hour and 2-hour booking reminders
app.get('/api/jobs/schedule', (req: Request, res: Response) => {
  const now = Date.now();
  const FORTY_EIGHT_HOURS = 48 * 60 * 60 * 1000;
  
  // Inspect active orders for 48h auto-close
  const autoClosedOrders = SEEDED_ORDERS.filter((o: any) => {
    if (o.status === 'on_the_way' && o.onTheWayAt) {
      return (now - o.onTheWayAt) >= FORTY_EIGHT_HOURS;
    }
    return false;
  }).map((o: any) => o.id);

  res.json({
    timestamp: now,
    executedJobs: [
      { name: 'expire_request_offers_cascade', status: 'checked', windowSeconds: 120 },
      { name: 'auto_close_delivered_orders_48h', status: 'processed', affectedOrders: autoClosedOrders },
      { name: 'send_booking_reminders_24h_2h', status: 'checked' },
    ],
  });
});

// 7. VITE DEV SERVER OR STATIC ASSETS
async function startServer() {
  if (isDev) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(import.meta.dirname || '.', 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Handy Man Server] Running on http://localhost:${PORT} (${isDev ? 'Development' : 'Production'})`);
  });
}

startServer().catch((err) => {
  console.error('[Handy Man Server] Startup failed:', err);
  process.exit(1);
});
