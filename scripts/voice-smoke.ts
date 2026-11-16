import fs from 'node:fs';
import path from 'node:path';
import { config } from 'dotenv';
import {
  SPEECH_LANGUAGES,
  SpeechLanguage,
  isExperimental,
  isSttSupported,
  isTtsSupported,
} from '../src/core/domain/speech';
import {
  VoiceError,
  isVoiceConfigured,
  synthesizeSpeech,
  transcribeAudio,
} from '../server/elevenlabs';

// Server-only key: runs in terminal and never touches the client.
config({ path: '.env.local' });

const OUTPUT_DIR = path.resolve('.voice-lab', 'audio');

// Fixed test phrases under 200 characters
const SAMPLES: Record<SpeechLanguage, string> = {
  en: 'Plumber needed in Ikorodu for a leaking pipe.',
  pcm: 'I need plumber for Ikorodu, my pipe dey leak.',
  ha: 'Ina bukatar mai gyaran famfo a Ikorodu domin bututu na yana zuba.',
  yo: 'Mo nilo olutoju pipe ni Ikorodu nitori pipe mi n jo.',
  ig: 'Achoro m onye na-aru oru pipe na Ikorodu.',
};

function estimateDurationMs(bytes: number): number {
  return Math.round((bytes * 8 * 1000) / 128000);
}

/**
 * Calculates similarity between expected and transcribed text.
 * Combines token overlap (Jaccard) with character-level Levenshtein similarity.
 */
function computeSimilarity(expected: string, actual: string): number {
  const normExp = expected.toLowerCase().replace(/[.,!?;:'"()-]/g, '').trim();
  const normAct = actual.toLowerCase().replace(/[.,!?;:'"()-]/g, '').trim();
  if (normExp === normAct) return 1.0;
  if (!normExp || !normAct) return 0.0;

  // 1. Word overlap (Jaccard)
  const expWords = normExp.split(/\s+/);
  const actWords = normAct.split(/\s+/);
  const expSet = new Set(expWords);
  const actSet = new Set(actWords);
  let intersection = 0;
  for (const w of expSet) {
    if (actSet.has(w)) intersection++;
  }
  const union = new Set([...expWords, ...actWords]).size;
  const wordScore = union > 0 ? intersection / union : 0;

  // 2. Character Levenshtein
  const m = normExp.length;
  const n = normAct.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = normExp[i - 1] === normAct[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  const charScore = 1 - dp[m][n] / Math.max(m, n);

  return Math.max(0, Math.min(1, 0.5 * wordScore + 0.5 * charScore));
}

function report(line: string): void {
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

  report('========================================');
  report('ELEVENLABS VOICE SMOKE TEST');
  report('========================================\n');

  // --- Step 1: Text-to-Speech Synthesis ---
  report('--- 1. TEXT-TO-SPEECH (TTS) ---');
  for (const language of SPEECH_LANGUAGES) {
    const sample = SAMPLES[language];
    if (sample.length >= 200) {
      report(`tts [${language}] skipped: sample is 200 characters or longer`);
      failures += 1;
      continue;
    }

    if (!isTtsSupported(language)) {
      report(`tts [${language}] skipped: not supported`);
      continue;
    }

    try {
      const started = performance.now();
      const result = await synthesizeSpeech({ text: sample, language });
      const elapsed = Math.round(performance.now() - started);
      const file = path.join(OUTPUT_DIR, `${language}.mp3`);
      fs.writeFileSync(file, result.audio);
      saved[language] = file;
      const expTag = isExperimental('tts', language) ? ' [EXPERIMENTAL]' : '';
      report(`tts [${language}] ok (model=${result.model}, bytes=${result.audio.byteLength}, latency=${elapsed}ms${expTag})`);
    } catch (error) {
      failures += 1;
      const code = error instanceof VoiceError ? error.code : 'unexpected_error';
      report(`tts [${language}] failed code=${code}`);
    }
  }

  // --- Step 2: Speech-to-Text Transcription & Similarity ---
  report('\n--- 2. SPEECH-TO-TEXT (STT) & SIMILARITY ---');
  for (const language of SPEECH_LANGUAGES) {
    const sample = SAMPLES[language];

    if (!isSttSupported(language)) {
      report(`stt [${language}] skipped: not supported`);
      continue;
    }

    const file = saved[language];
    if (!file) {
      report(`stt [${language}] skipped: no sample audio generated for this language`);
      continue;
    }

    try {
      const audio = fs.readFileSync(file);
      const durationMs = estimateDurationMs(audio.byteLength);
      if (durationMs > 20000) {
        report(`stt [${language}] skipped: sample exceeds the 20 second cap`);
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
      const sim = computeSimilarity(sample, result.text);
      const expTag = isExperimental('stt', language) ? ' [EXPERIMENTAL]' : '';

      report(`\nLanguage: [${language.toUpperCase()}]${expTag}`);
      report(`  Expected:                         "${sample}"`);
      report(`  Transcribed:                      "${result.text}"`);
      report(`  Similarity (Synthetic round-trip): ${(sim * 100).toFixed(1)}%`);
      report(`  Timing:                           ${elapsed}ms (model=${result.model})`);
    } catch (error) {
      failures += 1;
      const code = error instanceof VoiceError ? error.code : 'unexpected_error';
      report(`stt [${language}] failed code=${code}`);
    }
  }

  report(`\nAudio files saved to: ${path.relative(process.cwd(), OUTPUT_DIR)} (gitignored)`);
  report('========================================');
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
