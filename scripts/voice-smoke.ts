import fs from 'node:fs';
import path from 'node:path';
import { config } from 'dotenv';
import {
  SPEECH_LANGUAGES,
  SpeechLanguage,
  isSttSupported,
  isTtsSupported,
} from '../src/core/domain/speech';
import {
  VoiceError,
  isVoiceConfigured,
  synthesizeSpeech,
  transcribeAudio,
} from '../server/elevenlabs';

// Server-only key: this script runs in the terminal and never touches the client.
config({ path: '.env.local' });

const OUTPUT_DIR = path.resolve('.voice-lab', 'audio');

// All samples are under 200 characters and are clearly demo text.
const SAMPLES: Record<SpeechLanguage, string> = {
  en: 'Plumber needed in Ikorodu for a leaking pipe.',
  pcm: 'I need plumber for Ikorodu, my pipe dey leak.',
  ha: 'Ina bukatar mai gyaran famfo a Ikorodu domin bututu na yana zuba.',
  yo: 'Mo nilo olutoju pipe ni Ikorodu nitori pipe mi n jo.',
  ig: 'Achoro m onye na-aru oru pipe na Ikorodu.',
};

// The requested mp3 setting is 128 kbps, which is enough to estimate duration
// for the server's 20 second cap without decoding the file.
function estimateDurationMs(bytes: number): number {
  return Math.round((bytes * 8 * 1000) / 128000);
}

function report(line: string): void {
  // Status only: no text, audio or transcript is printed.
  console.log(line);
}

async function main(): Promise<number> {
  if (!isVoiceConfigured()) {
    report('elevenlabs: not configured (ELEVENLABS_API_KEY missing in .env.local)');
    return 1;
  }

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  let failures = 0;
  const saved: Partial<Record<SpeechLanguage, string>> = {};

  for (const language of SPEECH_LANGUAGES) {
    const sample = SAMPLES[language];
    if (sample.length >= 200) {
      report(`tts ${language} skipped: sample is 200 characters or longer`);
      failures += 1;
      continue;
    }

    if (!isTtsSupported(language)) {
      report(`tts ${language} skipped: not listed by Eleven v3`);
      continue;
    }

    try {
      const started = performance.now();
      const result = await synthesizeSpeech({ text: sample, language });
      const elapsed = Math.round(performance.now() - started);
      const file = path.join(OUTPUT_DIR, `${language}.mp3`);
      fs.writeFileSync(file, result.audio);
      saved[language] = file;
      report(`tts ${language} ok status=200 bytes=${result.audio.byteLength} ms=${elapsed}`);
    } catch (error) {
      failures += 1;
      const code = error instanceof VoiceError ? error.code : 'unexpected_error';
      report(`tts ${language} failed code=${code}`);
    }
  }

  for (const language of SPEECH_LANGUAGES) {
    if (!isSttSupported(language)) {
      report(`stt ${language} skipped: not listed by Scribe v2`);
      continue;
    }

    const file = saved[language];
    if (!file) {
      report(`stt ${language} skipped: no sample audio for this language`);
      continue;
    }

    try {
      const audio = fs.readFileSync(file);
      const durationMs = estimateDurationMs(audio.byteLength);
      if (durationMs > 20000) {
        report(`stt ${language} skipped: sample exceeds the 20 second cap`);
        continue;
      }

      const started = performance.now();
      const result = await transcribeAudio({
        audioBase64: audio.toString('base64'),
        mimeType: 'audio/mpeg',
        language,
        durationMs,
      });
      const elapsed = Math.round(performance.now() - started);
      report(
        `stt ${language} ok status=200 chars=${result.text.length} ms=${elapsed}`
      );
    } catch (error) {
      failures += 1;
      const code = error instanceof VoiceError ? error.code : 'unexpected_error';
      report(`stt ${language} failed code=${code}`);
    }
  }

  report(`audio saved to ${path.relative(process.cwd(), OUTPUT_DIR)} (gitignored)`);
  return failures === 0 ? 0 : 1;
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch(() => {
    report('voice smoke run failed');
    process.exitCode = 1;
  });
