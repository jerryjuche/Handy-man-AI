import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SPEECH_LANGUAGES,
  STT_LANGUAGE_CODE,
  TTS_LANGUAGE_CODE,
  isExperimental,
  isSttSupported,
  isTtsSupported,
  speechSupportReason,
} from './speech.ts';

test('Pidgin is supported for speech and experimental transcription with eng code', () => {
  assert.equal(isTtsSupported('pcm'), true);
  assert.equal(isSttSupported('pcm'), true);
  assert.equal(TTS_LANGUAGE_CODE.pcm, 'en');
  assert.equal(STT_LANGUAGE_CODE.pcm, 'eng');
  assert.equal(isExperimental('stt', 'pcm'), true);
  assert.equal(isExperimental('tts', 'pcm'), false);
});

test('Igbo is supported for transcription and experimental eleven_v4 speech', () => {
  assert.equal(isTtsSupported('ig'), true);
  assert.equal(isSttSupported('ig'), true);
  assert.equal(TTS_LANGUAGE_CODE.ig, null);
  assert.equal(STT_LANGUAGE_CODE.ig, 'ibo');
  assert.equal(isExperimental('tts', 'ig'), true);
  assert.equal(isExperimental('stt', 'ig'), false);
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

test('experimental pairs explain their configuration details', () => {
  assert.match(speechSupportReason('tts', 'ig') || '', /Igbo/);
  assert.match(speechSupportReason('stt', 'pcm') || '', /Pidgin/);
  assert.equal(speechSupportReason('tts', 'yo'), null);
  assert.equal(speechSupportReason('stt', 'ig'), null);
});

test('the language list stays stable', () => {
  assert.deepEqual([...SPEECH_LANGUAGES], ['en', 'pcm', 'ha', 'yo', 'ig']);
});
