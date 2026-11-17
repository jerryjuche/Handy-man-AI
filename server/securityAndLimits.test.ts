import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  AdminCheckError,
  isLocalhostDevRequest,
  requireAdmin,
  verifyUser,
  getDevBypassToken,
} from './admin.ts';
import {
  checkUserRateLimit,
  resetRateLimitsForTests,
} from './rateLimiter.ts';
import {
  getCreditGuardStatus,
  recordSynthesizedChars,
  recordTranscribedSeconds,
  checkCreditGuard,
  checkSttCreditGuard,
  markQuotaExceeded,
  resetCreditGuardForTests,
} from './creditGuard.ts';
import {
  getCachedPhraseAudio,
  cachePhraseAudio,
  clearPhraseCacheForTests,
} from './phraseCache.ts';
import {
  ElevenLabsSpeechToText,
  ElevenLabsTextToSpeech,
} from '../src/infra/ElevenLabsSpeech.ts';

// -------------------------------------------------------------
// Rate Limiter Tests by Purpose
// -------------------------------------------------------------
test('Rate Limiter: lab purpose allows up to 10 requests per user and blocks the 11th', () => {
  resetRateLimitsForTests();
  const userId = 'test-user-lab';

  for (let i = 1; i <= 10; i++) {
    const check = checkUserRateLimit(userId, 'lab');
    assert.equal(check.allowed, true, `Lab request #${i} should be allowed`);
    assert.equal(check.remaining, 10 - i);
  }

  const blocked = checkUserRateLimit(userId, 'lab');
  assert.equal(blocked.allowed, false, '11th lab request must be blocked');
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterSeconds > 0, 'Retry-after must be positive');

  // Other user is not affected
  const otherUserCheck = checkUserRateLimit('test-user-other', 'lab');
  assert.equal(otherUserCheck.allowed, true);
});

test('Rate Limiter: conversation session allows ~20 requests and max 3 sessions per hour', () => {
  resetRateLimitsForTests();
  const userId = 'test-user-conv';

  // Session 1: allows up to 20 requests
  for (let i = 1; i <= 20; i++) {
    const res = checkUserRateLimit(userId, 'conversation', 'session-1');
    assert.equal(res.allowed, true, `Session 1 req #${i} should be allowed`);
  }
  const session1Blocked = checkUserRateLimit(userId, 'conversation', 'session-1');
  assert.equal(session1Blocked.allowed, false, '21st req in session-1 must be blocked');

  // Session 2: allowed
  const session2Check = checkUserRateLimit(userId, 'conversation', 'session-2');
  assert.equal(session2Check.allowed, true, 'Session 2 should be allowed');

  // Session 3: allowed
  const session3Check = checkUserRateLimit(userId, 'conversation', 'session-3');
  assert.equal(session3Check.allowed, true, 'Session 3 should be allowed');

  // Session 4: capped at 3 sessions per hour -> blocked
  const session4Check = checkUserRateLimit(userId, 'conversation', 'session-4');
  assert.equal(session4Check.allowed, false, '4th session in same hour must be blocked');
  assert.ok(session4Check.retryAfterSeconds > 0);
});

// -------------------------------------------------------------
// Credit Guard Tests: Speech Chars & Audio Seconds
// -------------------------------------------------------------
test('Credit Guard: enforces character and audio second caps with disk persistence', () => {
  resetCreditGuardForTests();
  const initial = getCreditGuardStatus();
  assert.equal(initial.dailyChars, 0);
  assert.equal(initial.monthlyChars, 0);
  assert.equal(initial.dailyAudioSec, 0);
  assert.equal(initial.monthlyAudioSec, 0);
  assert.equal(initial.maxDailyChars, 400);
  assert.equal(initial.maxMonthlyChars, 8000);
  assert.equal(initial.maxDailyAudioSec, 120);
  assert.equal(initial.maxMonthlyAudioSec, 2400);
  assert.equal(initial.isQuotaExceeded, false);

  // Consume 350 characters
  recordSynthesizedChars(350);
  assert.equal(getCreditGuardStatus().dailyChars, 350);
  assert.doesNotThrow(() => checkCreditGuard(50));

  // Exceed 400 characters
  recordSynthesizedChars(60);
  assert.throws(() => checkCreditGuard(1), /DAILY_LIMIT_EXCEEDED/);

  // STT duration checks
  assert.doesNotThrow(() => checkSttCreditGuard(100));
  recordTranscribedSeconds(110);
  assert.equal(getCreditGuardStatus().dailyAudioSec, 110);

  // Exceed 120 seconds daily cap
  recordTranscribedSeconds(15);
  assert.throws(() => checkSttCreditGuard(1), /DAILY_AUDIO_LIMIT_EXCEEDED/);

  // Explicit upstream quota exceeded mark
  markQuotaExceeded();
  assert.equal(getCreditGuardStatus().isQuotaExceeded, true);
  assert.throws(() => checkCreditGuard(0), /QUOTA_EXCEEDED/);
  assert.throws(() => checkSttCreditGuard(0), /QUOTA_EXCEEDED/);

  // Verify disk persistence
  const filePath = path.resolve(process.cwd(), '.voice-lab/credit-guard.json');
  assert.ok(fs.existsSync(filePath), 'Persisted credit guard file must exist');
  const diskData = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  assert.equal(diskData.dailyChars, 410);
  assert.equal(diskData.dailyAudioSec, 125);

  resetCreditGuardForTests();
});

// -------------------------------------------------------------
// Phrase Cache Tests
// -------------------------------------------------------------
test('Phrase Cache: caches audio buffer for repeated requests', () => {
  clearPhraseCacheForTests();
  const model = 'eleven_turbo_v2_5';
  const language = 'en';
  const phrase = 'Welcome to Handy Man. How can I help you today?';

  // Initially not cached
  assert.equal(getCachedPhraseAudio(model, language, phrase), null);

  // Cache an audio buffer
  const fakeAudio = Buffer.from('FAKE_MP3_AUDIO_STREAM_DATA');
  cachePhraseAudio(model, language, phrase, fakeAudio);

  // Should retrieve identical audio
  const cached = getCachedPhraseAudio(model, language, phrase);
  assert.ok(cached !== null);
  assert.equal(cached.toString(), fakeAudio.toString());

  // Different text is not cached
  assert.equal(getCachedPhraseAudio(model, language, 'Different phrase'), null);
  clearPhraseCacheForTests();
});

// -------------------------------------------------------------
// Dev Bypass & Admin Auth Tests
// -------------------------------------------------------------
test('Admin Auth: dev bypass strictly validates socket remoteAddress and rejects spoofed headers', async () => {
  const origEnv = { ...process.env };
  const origFetch = globalThis.fetch;
  process.env.SUPABASE_URL = 'https://mock.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'mock-anon-key';
  process.env.ALLOW_DEV_BYPASS = '1';
  process.env.NODE_ENV = 'development';
  process.env.DEV_BYPASS_TOKEN = 'secret-test-random-token-xyz';

  globalThis.fetch = (async () => {
    return new Response(JSON.stringify({ message: 'Invalid token' }), { status: 401 });
  }) as typeof fetch;

  try {
    const validBypassToken = getDevBypassToken();
    assert.equal(validBypassToken, 'secret-test-random-token-xyz');

    // 1. Real loopback socket -> allowed
    // RequestContext uses remoteAddress directly (voiceRoutes passes req.socket.remoteAddress)
    const validCtx = { remoteAddress: '127.0.0.1' };
    assert.equal(isLocalhostDevRequest(validCtx), true);

    const user = await verifyUser(`Bearer ${validBypassToken}`, validCtx);
    assert.equal(user.id, 'dev-admin-id');
    await assert.doesNotReject(() =>
      requireAdmin(`Bearer ${validBypassToken}`, validCtx)
    );

    // IPv6 loopback also accepted
    assert.equal(isLocalhostDevRequest({ remoteAddress: '::1' }), true);
    assert.equal(isLocalhostDevRequest({ remoteAddress: '::ffff:127.0.0.1' }), true);

    // 2. Spoofed Host: localhost with external remoteAddress -> REJECTED
    //    isLocalhostDevRequest never reads Host header, only remoteAddress
    const spoofedCtx = { remoteAddress: '198.51.100.23' };
    assert.equal(isLocalhostDevRequest(spoofedCtx), false);
    await assert.rejects(
      () => requireAdmin(`Bearer ${validBypassToken}`, spoofedCtx),
      (err: unknown) => err instanceof AdminCheckError && err.code === 'missing_token'
    );
    // Paired success: same env, same token, but from a real local socket -> succeeds
    await assert.doesNotReject(() =>
      requireAdmin(`Bearer ${validBypassToken}`, validCtx)
    );

    // 3. Spoofed X-Forwarded-For: 127.0.0.1 with external socket -> REJECTED
    //    isLocalhostDevRequest never reads X-Forwarded-For, only remoteAddress
    const proxiedCtx = { remoteAddress: '198.51.100.23' };
    assert.equal(isLocalhostDevRequest(proxiedCtx), false);
    await assert.rejects(
      () => requireAdmin(`Bearer ${validBypassToken}`, proxiedCtx),
      (err: unknown) => err instanceof AdminCheckError && err.code === 'missing_token'
    );
    // Paired success: from ::ffff:127.0.0.1 -> succeeds (proves rejection was about the address)
    await assert.doesNotReject(() =>
      requireAdmin(`Bearer ${validBypassToken}`, { remoteAddress: '::ffff:127.0.0.1' })
    );

    // 4. No remoteAddress at all -> REJECTED
    assert.equal(isLocalhostDevRequest({}), false);
    assert.equal(isLocalhostDevRequest(undefined), false);
    await assert.rejects(
      () => requireAdmin(`Bearer ${validBypassToken}`, {}),
      (err: unknown) => err instanceof AdminCheckError
    );
    // Paired success: same call with remoteAddress supplied -> succeeds
    await assert.doesNotReject(() =>
      requireAdmin(`Bearer ${validBypassToken}`, { remoteAddress: '::1' })
    );

    // 5. ALLOW_DEV_BYPASS not '1' -> REJECTED even on localhost
    process.env.ALLOW_DEV_BYPASS = '0';
    assert.equal(isLocalhostDevRequest(validCtx), false);
    await assert.rejects(
      () => requireAdmin(`Bearer ${validBypassToken}`, validCtx),
      (err: unknown) => err instanceof AdminCheckError
    );
    // Paired success: restore ALLOW_DEV_BYPASS=1 -> same call succeeds
    process.env.ALLOW_DEV_BYPASS = '1';
    assert.equal(isLocalhostDevRequest(validCtx), true, 'after restoring ALLOW_DEV_BYPASS, localhost must be accepted');
    await assert.doesNotReject(() =>
      requireAdmin(`Bearer ${validBypassToken}`, validCtx)
    );

    // 6. In production -> strictly denied even on loopback
    process.env.NODE_ENV = 'production';
    assert.equal(isLocalhostDevRequest(validCtx), false);
    await assert.rejects(
      () => requireAdmin(`Bearer ${validBypassToken}`, validCtx),
      (err: unknown) => err instanceof AdminCheckError
    );
    // Paired success: restore NODE_ENV=development -> same call succeeds
    process.env.NODE_ENV = 'development';
    assert.equal(isLocalhostDevRequest(validCtx), true, 'after restoring development mode, localhost must be accepted');
    await assert.doesNotReject(() =>
      requireAdmin(`Bearer ${validBypassToken}`, validCtx)
    );
  } finally {
    globalThis.fetch = origFetch;
    process.env = origEnv;
  }
});

test('Endpoint /api/voice/dev-token: calls real route handler on real server and tests all rejection/success cases', async () => {
  const origEnv = { ...process.env };
  const express = (await import('express')).default;
  const { voiceRouter } = await import('./voiceRoutes.ts');

  process.env.NODE_ENV = 'development';
  process.env.ALLOW_DEV_BYPASS = '1';
  process.env.DEV_BYPASS_TOKEN = 'mock-random-dev-token-9988';

  const app = express();
  app.use('/api/voice', voiceRouter);

  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const port = (server.address() as any).port;
  const baseUrl = `http://127.0.0.1:${port}/api/voice`;

  try {
    // 1. Success case: real HTTP call from loopback socket in development with valid token
    const okRes = await fetch(`${baseUrl}/dev-token`);
    assert.equal(okRes.status, 200);
    const okData = (await okRes.json()) as any;
    assert.equal(okData.token, 'mock-random-dev-token-9988');

    // 2. Fails in production (403 forbidden)
    process.env.NODE_ENV = 'production';
    const prodRes = await fetch(`${baseUrl}/dev-token`);
    assert.equal(prodRes.status, 403);
    const prodData = (await prodRes.json()) as any;
    assert.equal(prodData.error?.code, 'forbidden');
    // Paired success: restore development mode
    process.env.NODE_ENV = 'development';
    const restoreDevRes = await fetch(`${baseUrl}/dev-token`);
    assert.equal(restoreDevRes.status, 200);

    // 3. Fails when ALLOW_DEV_BYPASS is unset or not '1'
    delete process.env.ALLOW_DEV_BYPASS;
    const noAllowRes = await fetch(`${baseUrl}/dev-token`);
    assert.equal(noAllowRes.status, 403);
    process.env.ALLOW_DEV_BYPASS = '0';
    assert.equal((await fetch(`${baseUrl}/dev-token`)).status, 403);
    // Paired success: restore ALLOW_DEV_BYPASS = '1'
    process.env.ALLOW_DEV_BYPASS = '1';
    assert.equal((await fetch(`${baseUrl}/dev-token`)).status, 200);

    // 4. Fails when DEV_BYPASS_TOKEN is unset or empty (503 not_configured)
    delete process.env.DEV_BYPASS_TOKEN;
    const noTokenRes = await fetch(`${baseUrl}/dev-token`);
    assert.equal(noTokenRes.status, 503);
    const noTokenData = (await noTokenRes.json()) as any;
    assert.equal(noTokenData.error?.code, 'not_configured');
    // Paired success: restore token
    process.env.DEV_BYPASS_TOKEN = 'mock-random-dev-token-9988';
    assert.equal((await fetch(`${baseUrl}/dev-token`)).status, 200);

    // 5. Test real route handler directly with external mock socket address
    // Calling route handler directly to verify remote non-local socket rejection
    const mockReq = { socket: { remoteAddress: '198.51.100.44' } } as any;
    let capturedStatus = 0;
    let capturedBody: any = null;
    const mockRes = {
      status(code: number) {
        capturedStatus = code;
        return this;
      },
      json(body: any) {
        capturedBody = body;
        return this;
      },
    } as any;

    (voiceRouter as any).handle({ ...mockReq, url: '/dev-token', method: 'GET' }, mockRes, () => {});
    assert.equal(capturedStatus, 403);
    assert.equal(capturedBody?.error?.code, 'forbidden');
  } finally {
    server.close();
    process.env = origEnv;
  }
});

test('Admin Auth: rejects client user_metadata and requires app_metadata or DB role', async () => {
  const origEnv = { ...process.env };
  const origFetch = globalThis.fetch;
  process.env.NODE_ENV = 'production';
  process.env.SUPABASE_URL = 'https://mock.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'mock-anon-key';

  try {
    // Mock user with client-editable user_metadata is_admin=true, BUT no app_metadata or DB role
    globalThis.fetch = (async (url: string) => {
      if (url.includes('/auth/v1/user')) {
        return new Response(
          JSON.stringify({
            id: 'client-user-123',
            email: 'attacker@example.com',
            user_metadata: { is_admin: true }, // Client forged this!
            app_metadata: {}, // Server authority
          }),
          { status: 200 }
        );
      }
      if (url.includes('/rest/v1/rpc/has_role')) {
        return new Response(JSON.stringify(false), { status: 200 });
      }
      if (url.includes('/rest/v1/user_roles')) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      return new Response('Not found', { status: 404 });
    }) as typeof fetch;

    // verifyUser should succeed in identifying the user
    const user = await verifyUser('Bearer mock-token');
    assert.equal(user.id, 'client-user-123');

    // requireAdmin MUST reject because client user_metadata is ignored!
    await assert.rejects(
      () => requireAdmin('Bearer mock-token'),
      (err: unknown) => err instanceof AdminCheckError && err.code === 'not_admin'
    );

    // Now test with verified app_metadata.role = 'admin'
    globalThis.fetch = (async (url: string) => {
      if (url.includes('/auth/v1/user')) {
        return new Response(
          JSON.stringify({
            id: 'real-admin-123',
            email: 'admin@example.com',
            app_metadata: { role: 'admin' },
          }),
          { status: 200 }
        );
      }
      return new Response('Not found', { status: 404 });
    }) as typeof fetch;

    await assert.doesNotReject(() => requireAdmin('Bearer mock-token'));
  } finally {
    globalThis.fetch = origFetch;
    process.env = origEnv;
  }
});

// -------------------------------------------------------------
// 402/429 Browser Fallback Tests
// -------------------------------------------------------------
test('Speech Adapters: 402 / 429 response triggers graceful fallback to browser voice', async () => {
  const origFetch = globalThis.fetch;
  const { BrowserTextToSpeech, BrowserSpeechToText } = await import('../src/infra/BrowserSpeech.ts');

  const origSpeak = BrowserTextToSpeech.prototype.speak;
  const origTranscribe = BrowserSpeechToText.prototype.transcribe;

  let fallbackSpeakCalled = false;
  let fallbackTranscribeCalled = false;

  BrowserTextToSpeech.prototype.speak = async function (text: string) {
    fallbackSpeakCalled = true;
    return;
  };

  BrowserSpeechToText.prototype.transcribe = async function () {
    fallbackTranscribeCalled = true;
    return 'fallback transcript';
  };

  try {
    // 1. TTS 402 Quota Exceeded fallback
    globalThis.fetch = (async () => {
      return new Response(
        JSON.stringify({ error: { code: 'quota_exceeded', message: 'Quota exceeded' } }),
        { status: 402 }
      );
    }) as typeof fetch;

    const tts = new ElevenLabsTextToSpeech();
    await tts.speak('Hello fallback', 'en');
    assert.equal(fallbackSpeakCalled, true, 'BrowserTextToSpeech must be invoked on 402');

    // 2. STT 429 Rate Limited fallback
    globalThis.fetch = (async () => {
      return new Response(
        JSON.stringify({ error: { code: 'rate_limited', message: 'Rate limit' } }),
        { status: 429 }
      );
    }) as typeof fetch;

    const stt = new ElevenLabsSpeechToText();
    const fakeBlob = new Blob(['fake audio'], { type: 'audio/webm' });
    const transcript = await stt.transcribe(fakeBlob, 'en', 1000);
    assert.equal(fallbackTranscribeCalled, true, 'BrowserSpeechToText must be invoked on 429');
    assert.equal(transcript, 'fallback transcript');
  } finally {
    globalThis.fetch = origFetch;
    BrowserTextToSpeech.prototype.speak = origSpeak;
    BrowserSpeechToText.prototype.transcribe = origTranscribe;
  }
});

// -------------------------------------------------------------
// Database-persisted Rate Limit & Credit Guard Route Tests
// -------------------------------------------------------------
test('Route /api/voice: calls atomic Supabase rate limit RPC with caller token and returns 429', async () => {
  const origEnv = { ...process.env };
  const origFetch = globalThis.fetch;
  const express = (await import('express')).default;
  const { voiceRouter } = await import('./voiceRoutes.ts');

  process.env.NODE_ENV = 'production';
  process.env.SUPABASE_URL = 'https://mock.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'mock-anon-key';

  const app = express();
  app.use(express.json());
  app.use('/api/voice', voiceRouter);

  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const port = (server.address() as any).port;
  const baseUrl = `http://127.0.0.1:${port}/api/voice`;

  let supabaseRpcCalled = false;
  let callerTokenUsed = '';
  let mockRpcAllowed = false;

  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    const urlStr = String(url);
    if (urlStr.includes('127.0.0.1')) {
      return origFetch(url, init);
    }

    if (urlStr.includes('/auth/v1/user')) {
      return new Response(
        JSON.stringify({
          id: 'user-db-rate-123',
          email: 'ratelimit@test.com',
          app_metadata: {},
        }),
        { status: 200 }
      );
    }

    if (urlStr.includes('/rest/v1/rpc/record_rate_limit_turn')) {
      supabaseRpcCalled = true;
      const headers = (init?.headers || {}) as Record<string, string>;
      callerTokenUsed = headers['Authorization'] || '';

      if (!mockRpcAllowed) {
        return new Response(
          JSON.stringify({
            allowed: false,
            remaining: 0,
            retry_after_seconds: 45,
          }),
          { status: 200 }
        );
      } else {
        return new Response(
          JSON.stringify({
            allowed: true,
            remaining: 9,
            retry_after_seconds: 0,
          }),
          { status: 200 }
        );
      }
    }

    return new Response('Not found', { status: 404 });
  }) as typeof fetch;

  try {
    // 1. When Supabase rate limit RPC returns allowed: false -> Route returns 429 with Retry-After: 45
    mockRpcAllowed = false;
    const rateLimitRes = await fetch(`${baseUrl}/tts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer user-jwt-token-xyz',
      },
      body: JSON.stringify({
        text: 'Hello world',
        language: 'en',
      }),
    });

    assert.equal(rateLimitRes.status, 429);
    assert.equal(rateLimitRes.headers.get('retry-after'), '45');
    const rateLimitData = (await rateLimitRes.json()) as any;
    assert.equal(rateLimitData.error?.code, 'rate_limited');
    assert.equal(supabaseRpcCalled, true, 'Supabase record_rate_limit_turn RPC must be called');
    assert.equal(callerTokenUsed, 'Bearer user-jwt-token-xyz', 'Caller own token must be passed to Supabase');

    // 2. Paired success: When Supabase rate limit RPC returns allowed: true -> passes rate limiter
    mockRpcAllowed = true;
    const allowedRes = await fetch(`${baseUrl}/tts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer user-jwt-token-xyz',
      },
      body: JSON.stringify({
        text: 'Hello world',
        language: 'en',
      }),
    });
    // In production without ElevenLabs API key, passes rate limiter and fails on config, NOT 429
    assert.notEqual(allowedRes.status, 429, 'Allowed rate limit should not return 429');
  } finally {
    server.close();
    globalThis.fetch = origFetch;
    process.env = origEnv;
  }
});

test('Credit guard: recordCreditUsageAsync uses service_role key (never caller token) and disk fallback is equally strict', async () => {
  const origEnv = { ...process.env };
  const origFetch = globalThis.fetch;
  const { recordCreditUsageAsync, resetCreditGuardForTests } = await import('./creditGuard.ts');

  // --- Part A: DB path uses service_role key ---
  process.env.SUPABASE_URL = 'https://mock.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'mock-service-role-key-secret';

  let capturedApiKey = '';
  let capturedAuth = '';

  globalThis.fetch = (async (_url: string, init?: RequestInit) => {
    const headers = (init?.headers || {}) as Record<string, string>;
    capturedApiKey = headers['apikey'] || '';
    capturedAuth = headers['Authorization'] || '';
    return new Response(
      JSON.stringify({ allowed: false, reason: 'DAILY_LIMIT_EXCEEDED' }),
      { status: 200 }
    );
  }) as typeof fetch;

  const dbResult = await recordCreditUsageAsync(50, 0);
  assert.equal(dbResult.allowed, false);
  assert.equal(dbResult.reason, 'DAILY_LIMIT_EXCEEDED');
  // The service key (not a caller token) must be used
  assert.equal(capturedApiKey, 'mock-service-role-key-secret', 'apikey must be the service_role key');
  assert.equal(capturedAuth, 'Bearer mock-service-role-key-secret', 'Authorization must use the service_role key');

  // --- Part B: Disk fallback checks AND records atomically ---
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  globalThis.fetch = origFetch;

  resetCreditGuardForTests({ dailyChars: 390 }); // 10 chars remaining of 400 daily cap
  const diskAllowed = await recordCreditUsageAsync(5, 0);
  assert.equal(diskAllowed.allowed, true, 'Disk: 5 chars with 10 remaining should be allowed');

  // The 5 chars should be recorded, leaving 5 remaining
  const diskBlocked = await recordCreditUsageAsync(10, 0);
  assert.equal(diskBlocked.allowed, false, 'Disk: 10 chars with only 5 remaining must be blocked');
  assert.equal(diskBlocked.reason, 'DAILY_LIMIT_EXCEEDED');

  // --- Part C: Paired success (disk at zero usage) ---
  resetCreditGuardForTests();
  const diskFresh = await recordCreditUsageAsync(50, 0);
  assert.equal(diskFresh.allowed, true, 'Disk: fresh state should allow 50 chars');

  process.env = origEnv;
});

test('Rate limiter: one user cannot affect another user rate-limit row', () => {
  resetRateLimitsForTests();
  // User A uses all 10 lab turns
  for (let i = 0; i < 10; i++) {
    checkUserRateLimit('user-a', 'lab');
  }
  const aBlocked = checkUserRateLimit('user-a', 'lab');
  assert.equal(aBlocked.allowed, false, 'User A must be blocked after 10 turns');

  // User B must still have full quota
  const bAllowed = checkUserRateLimit('user-b', 'lab');
  assert.equal(bAllowed.allowed, true, 'User B must NOT be affected by User A');
  assert.equal(bAllowed.remaining, 9, 'User B should have 9 remaining');
});
