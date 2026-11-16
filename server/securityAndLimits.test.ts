import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  AdminCheckError,
  isLocalhostDevRequest,
  requireAdmin,
  verifyUser,
} from './admin.ts';
import {
  checkUserRateLimit,
  resetRateLimitsForTests,
} from './rateLimiter.ts';
import {
  getCreditGuardStatus,
  recordSynthesizedChars,
  checkCreditGuard,
  markQuotaExceeded,
  resetCreditGuardForTests,
} from './creditGuard.ts';
import {
  ElevenLabsSpeechToText,
  ElevenLabsTextToSpeech,
} from '../src/infra/ElevenLabsSpeech.ts';

// -------------------------------------------------------------
// Rate Limiter Tests
// -------------------------------------------------------------
test('Rate Limiter: allows up to 10 requests per user and blocks the 11th with retry-after', () => {
  resetRateLimitsForTests();
  const userId = 'test-user-1';

  for (let i = 1; i <= 10; i++) {
    const check = checkUserRateLimit(userId);
    assert.equal(check.allowed, true, `Request #${i} should be allowed`);
    assert.equal(check.remaining, 10 - i);
  }

  const blocked = checkUserRateLimit(userId);
  assert.equal(blocked.allowed, false, '11th request must be blocked');
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterSeconds > 0, 'Retry-after must be positive');

  // Other user is not affected
  const otherUserCheck = checkUserRateLimit('test-user-2');
  assert.equal(otherUserCheck.allowed, true);
});

// -------------------------------------------------------------
// Credit Guard Tests
// -------------------------------------------------------------
test('Credit Guard: persists usage to disk and enforces daily (400) & monthly (8000) caps', () => {
  resetCreditGuardForTests();
  const initial = getCreditGuardStatus();
  assert.equal(initial.dailyChars, 0);
  assert.equal(initial.monthlyChars, 0);
  assert.equal(initial.maxDailyChars, 400);
  assert.equal(initial.maxMonthlyChars, 8000);
  assert.equal(initial.isQuotaExceeded, false);

  // Consume 350 characters
  recordSynthesizedChars(350);
  const mid = getCreditGuardStatus();
  assert.equal(mid.dailyChars, 350);
  assert.equal(mid.monthlyChars, 350);
  assert.equal(mid.isQuotaExceeded, false);
  assert.doesNotThrow(() => checkCreditGuard(50));

  // Consume 60 characters -> exceeds 400
  recordSynthesizedChars(60);
  const exceeded = getCreditGuardStatus();
  assert.equal(exceeded.dailyChars, 410);
  assert.throws(() => checkCreditGuard(1), /DAILY_LIMIT_EXCEEDED/);

  // Explicit upstream quota exceeded mark
  markQuotaExceeded();
  assert.equal(getCreditGuardStatus().isQuotaExceeded, true);
  assert.throws(() => checkCreditGuard(0), /QUOTA_EXCEEDED/);

  // Verify it was written to disk
  const filePath = path.resolve(process.cwd(), '.voice-lab/credit-guard.json');
  assert.ok(fs.existsSync(filePath), 'Persisted credit guard file must exist');
  const diskData = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  assert.equal(diskData.dailyChars, 410);

  // Reset
  resetCreditGuardForTests();
});

// -------------------------------------------------------------
// Admin & Dev Bypass Tests
// -------------------------------------------------------------
test('Admin Auth: dev bypass works ONLY when NODE_ENV is development AND caller is localhost', async () => {
  const origEnv = { ...process.env };
  process.env.SUPABASE_URL = 'https://mock.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'mock-anon-key';

  globalThis.fetch = (async () => {
    return new Response(JSON.stringify({ message: 'Invalid token' }), { status: 401 });
  }) as typeof fetch;

  try {
    // 1. In development on localhost -> allowed
    process.env.NODE_ENV = 'development';
    assert.equal(isLocalhostDevRequest({ ip: '127.0.0.1' }), true);
    assert.equal(isLocalhostDevRequest({ headers: { host: 'localhost:3000' } }), true);

    const user = await verifyUser('Bearer dev-admin-token', { ip: '127.0.0.1' });
    assert.equal(user.id, 'dev-admin-id');
    await assert.doesNotReject(() =>
      requireAdmin('Bearer dev-admin-token', { ip: '127.0.0.1' })
    );

    // 2. Caller from external IP in development -> denied (falls through to Supabase token check)
    assert.equal(isLocalhostDevRequest({ ip: '192.168.1.100', headers: { host: 'example.com' } }), false);
    await assert.rejects(
      () => requireAdmin('Bearer dev-admin-token', { ip: '192.168.1.100' }),
      (err: unknown) => err instanceof AdminCheckError && err.code === 'missing_token'
    );

    // 3. In production -> strictly denied even if caller claims localhost
    process.env.NODE_ENV = 'production';
    assert.equal(isLocalhostDevRequest({ ip: '127.0.0.1' }), false);
    await assert.rejects(
      () => requireAdmin('Bearer dev-admin-token', { ip: '127.0.0.1' }),
      (err: unknown) => err instanceof AdminCheckError
    );
  } finally {
    process.env = origEnv;
  }
});

test('Admin Auth: rejects client user_metadata and requires app_metadata or DB role', async () => {
  const origEnv = { ...process.env };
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
