import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Mic, Play, ShieldCheck, Square, Timer } from 'lucide-react';
import { Button } from '../../../shared/ui/Button';
import { Card } from '../../../shared/ui/Card';
import { EmptyState } from '../../../shared/ui/EmptyState';
import { getTranslation } from '../../../i18n/strings';
import {
  SPEECH_LANGUAGES,
  SpeechLanguage,
  isSttSupported,
  isTtsSupported,
  speechSupportReason,
} from '../../../core/domain/speech';
import {
  ElevenLabsSpeechToText,
  ElevenLabsTextToSpeech,
  loadSpeechCapabilities,
} from '../../../infra/ElevenLabsSpeech';

const t = getTranslation('en').voiceLab;

// Clearly marked sample phrases. These are demo content, not user speech.
const SAMPLE_PHRASES: Record<SpeechLanguage, string> = {
  en: 'I need a plumber in Ikorodu for a leaking pipe.',
  pcm: 'I need plumber for Ikorodu, my pipe dey leak.',
  ha: 'Ina bukatar mai gyaran famfo a Ikorodu domin bututu na yana zuba.',
  yo: 'Mo nilo olutoju pipe ni Ikorodu nitori pipe mi n jo.',
  ig: 'Achoro m onye na-aru oru pipe na Ikorodu.',
};

const LANGUAGE_LABELS: Record<SpeechLanguage, string> = {
  en: 'English',
  pcm: 'Pidgin',
  ha: 'Hausa',
  yo: 'Yoruba',
  ig: 'Igbo',
};

type AccessState = 'checking' | 'ready' | 'denied' | 'unconfigured' | 'schema_missing' | 'error';

interface ApiErrorBody {
  error?: { code?: string; message?: string };
}

function readErrorCode(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const parsed = body as ApiErrorBody;
  return parsed.error?.code || null;
}

export const VoiceLabPage: React.FC = () => {
  const [access, setAccess] = useState<AccessState>('checking');
  const [token, setToken] = useState('');
  const [language, setLanguage] = useState<SpeechLanguage>('en');
  const [text, setText] = useState(SAMPLE_PHRASES.en);
  const [ttsMs, setTtsMs] = useState<number | null>(null);
  const [sttMs, setSttMs] = useState<number | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const checkAccess = async (candidateToken: string) => {
    setAccess('checking');
    try {
      const response = await fetch('/api/voice/admin-check', {
        headers: candidateToken ? { Authorization: `Bearer ${candidateToken}` } : {},
      });
      const body = await response.json().catch(() => null);
      if (response.ok) {
        const capabilities = await loadSpeechCapabilities();
        setAccess(capabilities.configured ? 'ready' : 'unconfigured');
        return;
      }
      const code = readErrorCode(body);
      if (code === 'not_configured') setAccess('unconfigured');
      else if (code === 'schema_missing') setAccess('schema_missing');
      else if (code === 'missing_token' || code === 'not_admin') setAccess('denied');
      else setAccess('error');
    } catch {
      setAccess('error');
    }
  };

  useEffect(() => {
    void checkAccess('');
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = null;
        recorder.stop();
        recorder.stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const selectLanguage = (next: SpeechLanguage) => {
    setLanguage(next);
    setText(SAMPLE_PHRASES[next]);
    setTranscript('');
    setTtsMs(null);
    setSttMs(null);
    setError(null);
  };

  const play = async () => {
    setError(null);
    if (!isTtsSupported(language)) {
      setError(speechSupportReason('tts', language));
      return;
    }
    if (text.trim().length === 0 || text.length > 3000) {
      setError('Enter between 1 and 3000 characters.');
      return;
    }

    setIsSpeaking(true);
    setTtsMs(null);
    const started = performance.now();
    try {
      const speaker = new ElevenLabsTextToSpeech();
      await speaker.speak(text, language, token);
      setTtsMs(Math.round(performance.now() - started));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.serverOffline);
    } finally {
      setIsSpeaking(false);
    }
  };

  const transcribe = async (blob: Blob, durationMs: number) => {
    setIsTranscribing(true);
    setSttMs(null);
    const started = performance.now();
    try {
      const transcriber = new ElevenLabsSpeechToText();
      const result = await transcriber.transcribe(blob, language, durationMs, token);
      setTranscript(result);
      setSttMs(Math.round(performance.now() - started));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.serverOffline);
    } finally {
      setIsTranscribing(false);
    }
  };

  const stopRecording = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
    recorderRef.current = null;
    setIsRecording(false);
  };

  const startRecording = async () => {
    setError(null);
    setTranscript('');
    if (!isSttSupported(language)) {
      setError(speechSupportReason('stt', language));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const durationMs = performance.now() - startedAtRef.current;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        void transcribe(blob, durationMs);
      };
      recorder.start();
      recorderRef.current = recorder;
      startedAtRef.current = performance.now();
      setIsRecording(true);
      timerRef.current = window.setTimeout(() => stopRecording(), 20000);
    } catch {
      setError(t.micDenied);
    }
  };

  if (access === 'checking') {
    return (
      <main className="min-h-screen bg-[#F6F1E7] flex items-center justify-center p-6">
        <Card className="max-w-sm w-full text-center">
          <p className="text-sm font-bold text-[#14231C]">{t.checking}</p>
        </Card>
      </main>
    );
  }

  if (access === 'unconfigured') {
    return (
      <LabShell>
        <EmptyState
          icon={<ShieldCheck className="w-6 h-6" />}
          title={t.unconfiguredTitle}
          description={t.unconfiguredBody}
        />
      </LabShell>
    );
  }

  if (access === 'schema_missing') {
    return (
      <LabShell>
        <EmptyState
          icon={<ShieldCheck className="w-6 h-6" />}
          title="Database migration required"
          description="The user_roles and profiles tables do not exist in your Supabase project yet. Please run supabase_migration_v3_user_roles.sql in your Supabase SQL Editor, then try again."
          actionLabel="Check again"
          onAction={() => void checkAccess(token)}
        />
      </LabShell>
    );
  }

  if (access === 'error') {
    return (
      <LabShell>
        <EmptyState
          icon={<ShieldCheck className="w-6 h-6" />}
          title={t.errorTitle}
          description={t.errorBody}
          actionLabel={t.retry}
          onAction={() => void checkAccess(token)}
        />
      </LabShell>
    );
  }

  if (access === 'denied') {
    return (
      <LabShell>
        <Card className="space-y-3">
          <h1 className="text-base font-extrabold text-[#14231C]">{t.deniedTitle}</h1>
          <p className="text-xs text-[#4A5A52] leading-relaxed">{t.deniedBody}</p>
          <label className="flex flex-col gap-1.5" htmlFor="voice-lab-token">
            <span className="text-xs font-bold text-[#14231C]">{t.tokenLabel}</span>
            <input
              id="voice-lab-token"
              type="password"
              autoComplete="off"
              value={token}
              onChange={(event) => setToken(event.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DED0] rounded-xl text-sm font-semibold focus:outline-none focus:border-[#0E7A4F]"
            />
            <span className="text-[11px] text-[#4A5A52]">{t.tokenHelper}</span>
          </label>
          <Button onClick={() => void checkAccess(token)} disabled={token.trim().length === 0}>
            {t.tokenSubmit}
          </Button>
        </Card>
      </LabShell>
    );
  }

  const ttsSupported = isTtsSupported(language);
  const sttSupported = isSttSupported(language);

  return (
    <LabShell>
      <div className="space-y-4">
        <div>
          <h1 className="text-lg font-extrabold text-[#14231C]">{t.title}</h1>
          <p className="text-xs text-[#4A5A52]">{t.subtitle}</p>
          <p className="text-[11px] font-bold text-[#0E7A4F] mt-1">{t.adminOnly}</p>
        </div>

        <Card className="space-y-2">
          <p className="text-xs font-bold text-[#14231C]">{t.language}</p>
          <div className="flex flex-wrap gap-1.5">
            {SPEECH_LANGUAGES.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => selectLanguage(code)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                  language === code
                    ? 'bg-[#0E7A4F] text-white border-[#0E7A4F]'
                    : 'bg-[#F6F1E7] text-[#14231C] border-[#E5DED0]'
                }`}
              >
                {LANGUAGE_LABELS[code]}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[#4A5A52]">{t.sampleNotice}</p>
        </Card>

        <Card className="space-y-2">
          <label className="flex flex-col gap-1.5" htmlFor="voice-lab-text">
            <span className="text-xs font-bold text-[#14231C]">{t.phraseLabel}</span>
            <textarea
              id="voice-lab-text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={3000}
              rows={3}
              className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DED0] rounded-xl text-sm font-semibold focus:outline-none focus:border-[#0E7A4F]"
            />
          </label>
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[#4A5A52]">{text.length} / 3000</span>
            <Button
              size="sm"
              onClick={() => void play()}
              loading={isSpeaking}
              disabled={!ttsSupported}
              icon={<Play className="w-3.5 h-3.5" />}
            >
              {isSpeaking ? t.playing : t.play}
            </Button>
          </div>
          {!ttsSupported && (
            <p className="text-[11px] font-bold text-[#D9381E]">
              {t.unsupported}: {speechSupportReason('tts', language)}
            </p>
          )}
        </Card>

        <Card className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#14231C]">{t.transcribe}</span>
            <Button
              size="sm"
              variant={isRecording ? 'danger' : 'secondary'}
              onClick={() => (isRecording ? stopRecording() : void startRecording())}
              loading={isTranscribing}
              disabled={!sttSupported}
              icon={isRecording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            >
              {isRecording ? t.recording : isTranscribing ? t.transcribing : t.record}
            </Button>
          </div>
          <p className="text-[11px] text-[#4A5A52]">{t.audioLimit}</p>
          {!sttSupported && (
            <p className="text-[11px] font-bold text-[#D9381E]">
              {t.unsupported}: {speechSupportReason('stt', language)}
            </p>
          )}

          <div className="pt-2 border-t border-[#E5EDE9]">
            <p className="text-[11px] font-black uppercase tracking-wide text-[#4A5A52]">
              {t.transcript}
            </p>
            {transcript ? (
              <p className="text-sm font-semibold text-[#14231C] mt-1 whitespace-pre-wrap">{transcript}</p>
            ) : (
              <p className="text-xs text-[#4A5A52] mt-1">{t.noTranscript}</p>
            )}
          </div>
        </Card>

        {error && (
          <Card className="border-[#D9381E]/40 bg-[#FDF2F0]">
            <p className="text-xs font-bold text-[#D9381E]">{error}</p>
          </Card>
        )}

        <Card className="space-y-1">
          <p className="text-xs font-bold text-[#14231C] flex items-center gap-1.5">
            <Timer className="w-3.5 h-3.5 text-[#0E7A4F]" />
            {t.timings}
          </p>
          <p className="text-xs text-[#4A5A52]">
            {t.ttsTime}: {ttsMs === null ? t.notRun : `${ttsMs} ms`}
          </p>
          <p className="text-xs text-[#4A5A52]">
            {t.sttTime}: {sttMs === null ? t.notRun : `${sttMs} ms`}
          </p>
        </Card>
      </div>
    </LabShell>
  );
};

const LabShell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <main className="min-h-screen bg-[#F6F1E7] px-4 py-5">
    <div className="max-w-lg mx-auto space-y-4">
      <a
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0E7A4F]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        {t.backToApp}
      </a>
      {children}
    </div>
  </main>
);
