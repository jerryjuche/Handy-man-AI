import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const CACHE_DIR = path.resolve(process.cwd(), '.voice-lab/cache');

function cacheKey(text: string, language: string, model: string): string {
  return crypto
    .createHash('sha256')
    .update(`${model}:${language}:${text.trim().toLowerCase()}`)
    .digest('hex');
}

export function getCachedAudio(text: string, language: string, model: string): Buffer | null {
  try {
    const key = cacheKey(text, language, model);
    const filePath = path.join(CACHE_DIR, `${key}.mp3`);
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath);
    }
  } catch {
    return null;
  }
  return null;
}

export function saveCachedAudio(
  text: string,
  language: string,
  model: string,
  audio: Buffer
): void {
  try {
    if (!fs.existsSync(CACHE_DIR)) {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
    }
    const key = cacheKey(text, language, model);
    const filePath = path.join(CACHE_DIR, `${key}.mp3`);
    fs.writeFileSync(filePath, audio);
  } catch {
    // Cache failures must never break audio delivery
  }
}

// Aliases matching different caller signatures
export function getCachedPhraseAudio(model: string, language: string, text: string): Buffer | null {
  return getCachedAudio(text, language, model);
}

export function cachePhraseAudio(model: string, language: string, text: string, audio: Buffer): void {
  saveCachedAudio(text, language, model, audio);
}

export function clearPhraseCacheForTests(): void {
  try {
    if (fs.existsSync(CACHE_DIR)) {
      fs.rmSync(CACHE_DIR, { recursive: true, force: true });
    }
  } catch {
    // Non-fatal
  }
}
