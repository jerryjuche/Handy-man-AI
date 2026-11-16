import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_AUDIO_BYTES,
  SttRequestSchema,
  TtsRequestSchema,
  VoiceError,
  synthesizeSpeech,
  transcribeAudio,
} from './elevenlabs.ts';
import { clearPhraseCacheForTests } from './phraseCache.ts';

const ORIGINAL_KEY = process.env.ELEVENLABS_API_KEY;

function useKey(key: string | undefined): void {
  clearPhraseCacheForTests();
  if (key === undefined) {
    delete process.env.ELEVENLABS_API_KEY;
  } else {
    process.env.ELEVENLABS_API_KEY = key;
  }
}

function audioResponse(bytes = 4): Response {
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: { 'content-type': 'audio/mpeg' },
  });
}

test.after(() => {
  useKey(ORIGINAL_KEY);
  clearPhraseCacheForTests();
});

test('text over 3000 characters is rejected before any request', () => {
  const parsed = TtsRequestSchema.safeParse({ text: 'a'.repeat(3001), language: 'en' });
  assert.equal(parsed.success, false);
});

test('text of exactly 3000 characters is accepted', () => {
  const parsed = TtsRequestSchema.safeParse({ text: 'a'.repeat(3000), language: 'en' });
  assert.equal(parsed.success, true);
});

test('Igbo text-to-speech is accepted on eleven_v4 without a language_code', async () => {
  useKey('test-key');
  let requestedBody: any = null;
  globalThis.fetch = (async (_url: string, init?: RequestInit) => {
    requestedBody = JSON.parse(init?.body as string);
    return audioResponse();
  }) as typeof fetch;

  const result = await synthesizeSpeech({ text: 'Ndewo', language: 'ig' });
  assert.equal(result.model, 'eleven_v4');
  assert.equal(requestedBody?.model_id, 'eleven_v4');
  assert.equal(requestedBody?.language_code, undefined);
});

test('Pidgin text is spoken with the English voice and eleven_v3', async () => {
  useKey('test-key');
  const captured: { body?: Record<string, unknown> } = {};
  globalThis.fetch = (async (_url: string, init?: RequestInit) => {
    captured.body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return audioResponse(8);
  }) as typeof fetch;

  const result = await synthesizeSpeech({ text: 'How far', language: 'pcm' });
  assert.equal(result.model, 'eleven_v3');
  assert.equal(result.audio.byteLength, 8);
  assert.equal(captured.body?.model_id, 'eleven_v3');
  assert.equal(captured.body?.language_code, 'en');
});

test('a 429 is retried twice before succeeding', async () => {
  useKey('test-key');
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return calls < 3 ? new Response('busy', { status: 429 }) : audioResponse(2);
  }) as typeof fetch;

  const result = await synthesizeSpeech({ text: 'Hello', language: 'en' });
  assert.equal(calls, 3);
  assert.equal(result.audio.byteLength, 2);
});

test('persistent 429 becomes a typed rate-limit error', async () => {
  useKey('test-key');
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return new Response('busy', { status: 429 });
  }) as typeof fetch;

  await assert.rejects(
    () => synthesizeSpeech({ text: 'Hello', language: 'en' }),
    (error: unknown) =>
      error instanceof VoiceError &&
      error.code === 'upstream_rate_limited' &&
      error.status === 429
  );
  assert.equal(calls, 3);
});

test('an upstream rejection never leaks the API key', async () => {
  useKey('secret-test-key');
  globalThis.fetch = (async () => new Response('nope', { status: 401 })) as typeof fetch;

  await assert.rejects(
    () => synthesizeSpeech({ text: 'Hello', language: 'en' }),
    (error: unknown) =>
      error instanceof VoiceError &&
      error.code === 'upstream_error' &&
      !error.message.includes('secret-test-key')
  );
});

test('a missing key is a typed configuration error', async () => {
  useKey(undefined);
  await assert.rejects(
    () => synthesizeSpeech({ text: 'Hello', language: 'en' }),
    (error: unknown) =>
      error instanceof VoiceError && error.code === 'not_configured' && error.status === 503
  );
});

test('Pidgin transcription is sent to scribe_v2 with the eng language code', async () => {
  useKey('test-key');
  let requestedLang: string | null = null;
  globalThis.fetch = (async (_url: string, init?: RequestInit) => {
    const formData = init?.body as FormData;
    requestedLang = formData.get('language_code') as string;
    return new Response(JSON.stringify({ text: 'pipe dey leak' }), { status: 200 });
  }) as typeof fetch;

  const result = await transcribeAudio({
    audioBase64: Buffer.from('audio').toString('base64'),
    mimeType: 'audio/webm',
    language: 'pcm',
    durationMs: 1000,
  });
  assert.equal(result.language, 'pcm');
  assert.equal(requestedLang, 'eng');
  assert.equal(result.text, 'pipe dey leak');
});

test('audio over 5 MB is refused before any request', async () => {
  useKey('test-key');
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return new Response(JSON.stringify({ text: 'x' }), { status: 200 });
  }) as typeof fetch;

  await assert.rejects(
    () =>
      transcribeAudio({
        audioBase64: Buffer.alloc(MAX_AUDIO_BYTES + 1).toString('base64'),
        mimeType: 'audio/webm',
        language: 'en',
        durationMs: 1000,
      }),
    (error: unknown) =>
      error instanceof VoiceError && error.code === 'audio_too_large' && error.status === 413
  );
  assert.equal(calls, 0);
});

test('audio over 20 seconds is refused before any request', async () => {
  useKey('test-key');
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return new Response(JSON.stringify({ text: 'x' }), { status: 200 });
  }) as typeof fetch;

  await assert.rejects(
    () =>
      transcribeAudio({
        audioBase64: Buffer.from('audio').toString('base64'),
        mimeType: 'audio/webm',
        language: 'en',
        durationMs: 20001,
      }),
    (error: unknown) =>
      error instanceof VoiceError && error.code === 'audio_too_long' && error.status === 422
  );
  assert.equal(calls, 0);
});

test('the 20 second cap is enforced by the request schema', () => {
  const parsed = SttRequestSchema.safeParse({
    audioBase64: 'aaaa',
    mimeType: 'audio/webm',
    language: 'en',
    durationMs: 20001,
  });
  assert.equal(parsed.success, false);
});

test('Yoruba transcription sends scribe_v2 with the yor language code', async () => {
  useKey('test-key');
  const captured: { form?: FormData } = {};
  globalThis.fetch = (async (_url: string, init?: RequestInit) => {
    captured.form = init?.body as FormData;
    return new Response(JSON.stringify({ text: 'Mo nilo olutoju' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;

  const result = await transcribeAudio({
    audioBase64: Buffer.from('audio').toString('base64'),
    mimeType: 'audio/webm',
    language: 'yo',
    durationMs: 1500,
  });

  assert.equal(result.text, 'Mo nilo olutoju');
  assert.equal(captured.form?.get('model_id'), 'scribe_v2');
  assert.equal(captured.form?.get('language_code'), 'yor');
});

test('an unreadable transcription response is a typed upstream error', async () => {
  useKey('test-key');
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ nope: true }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })) as typeof fetch;

  await assert.rejects(
    () =>
      transcribeAudio({
        audioBase64: Buffer.from('audio').toString('base64'),
        mimeType: 'audio/webm',
        language: 'ig',
        durationMs: 1000,
      }),
    (error: unknown) => error instanceof VoiceError && error.code === 'upstream_error'
  );
});
