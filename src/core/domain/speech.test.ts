import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SPEECH_LANGUAGES,
  STT_LANGUAGE_CODE,
  TTS_LANGUAGE_CODE,
  isSttSupported,
  isTtsSupported,
  speechSupportReason,
} from './speech.ts';

test('Pidgin is supported for speech but not for transcription', () => {
  assert.equal(isTtsSupported('pcm'), true);
  assert.equal(isSttSupported('pcm'), false);
  assert.equal(TTS_LANGUAGE_CODE.pcm, 'en');
  assert.equal(STT_LANGUAGE_CODE.pcm, null);
});

test('Igbo is supported for transcription but not for Eleven v3 speech', () => {
  assert.equal(isTtsSupported('ig'), false);
  assert.equal(isSttSupported('ig'), true);
  assert.equal(TTS_LANGUAGE_CODE.ig, null);
  assert.equal(STT_LANGUAGE_CODE.ig, 'ibo');
});

test('Hausa and Yoruba are mapped for both operations', () => {
  assert.equal(isTtsSupported('ha'), true);
  assert.equal(isSttSupported('ha'), true);
  assert.equal(TTS_LANGUAGE_CODE.ha, 'ha');
  assert.equal(STT_LANGUAGE_CODE.ha, 'hau');

  assert.equal(isTtsSupported('yo'), true);
  assert.equal(isSttSupported('yo'), true);
  assert.equal(TTS_LANGUAGE_CODE.yo, 'yo');
  assert.equal(STT_LANGUAGE_CODE.yo, 'yor');
});

test('English is mapped for both operations', () => {
  assert.equal(isTtsSupported('en'), true);
  assert.equal(isSttSupported('en'), true);
  assert.equal(TTS_LANGUAGE_CODE.en, 'en');
  assert.equal(STT_LANGUAGE_CODE.en, 'eng');
});

test('unsupported pairs explain themselves instead of failing silently', () => {
  assert.match(speechSupportReason('tts', 'ig') || '', /Igbo/);
  assert.match(speechSupportReason('stt', 'pcm') || '', /Pidgin/);
  assert.equal(speechSupportReason('tts', 'yo'), null);
  assert.equal(speechSupportReason('stt', 'ig'), null);
});

test('the language list stays stable', () => {
  assert.deepEqual([...SPEECH_LANGUAGES], ['en', 'pcm', 'ha', 'yo', 'ig']);
});
