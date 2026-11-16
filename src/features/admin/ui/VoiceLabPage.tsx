import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, KeyRound, Lock, LogIn, Mic, Play, ShieldAlert, ShieldCheck, Square, Timer } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import { Button } from '../../../shared/ui/Button';
import { Card } from '../../../shared/ui/Card';
import { EmptyState } from '../../../shared/ui/EmptyState';
import { getTranslation } from '../../../i18n/strings';
import {
  SPEECH_LANGUAGES,
  SpeechLanguage,
  isExperimental,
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
  const [token, setToken] = useState(() => sessionStorage.getItem('voice_lab_token') || '');
  const [authMode, setAuthMode] = useState<'bypass' | 'login' | 'token'>(() =>
    import.meta.env.DEV ? 'bypass' : 'login'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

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
    setAuthError(null);
    try {
      const response = await fetch('/api/voice/admin-check', {
        headers: candidateToken ? { Authorization: `Bearer ${candidateToken}` } : {},
      });
      const body = await response.json().catch(() => null);
      if (response.ok) {
        if (candidateToken) {
          sessionStorage.setItem('voice_lab_token', candidateToken);
        }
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
    const savedToken = sessionStorage.getItem('voice_lab_token') || '';
    void checkAccess(savedToken);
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

  const handleDevBypass = async () => {
    setAuthError(null);
    try {
      const res = await fetch('/api/voice/dev-token');
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.token) {
        setAuthError(data?.error?.message || 'Dev bypass token unavailable. Ensure ALLOW_DEV_BYPASS=1 and DEV_BYPASS_TOKEN are set.');
        return;
      }
      setToken(data.token);
      void checkAccess(data.token);
    } catch {
      setAuthError('Could not reach dev bypass service.');
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setAuthError('Please enter both email and password.');
      return;
    }
    setLoginLoading(true);
    setAuthError(null);
    try {
      const capRes = await fetch('/api/voice/capabilities');
      const capData = await capRes.json().catch(() => null);
      const supabaseUrl = capData?.supabase?.url;
      const supabaseAnonKey = capData?.supabase?.anonKey;

      if (!supabaseUrl || !supabaseAnonKey) {
        setAuthError('Supabase is not configured on the server.');
        return;
      }

      // Supabase-js direct authentication in the browser
      const supabase = createClient(supabaseUrl, supabaseAnonKey);
      const { data, error: authErr } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authErr || !data.session?.access_token) {
        setAuthError(authErr?.message || 'Authentication failed with Supabase.');
        return;
      }

      setToken(data.session.access_token);
      void checkAccess(data.session.access_token);
    } catch {
      setAuthError('Failed to sign in. Please verify your connection.');
    } finally {
      setLoginLoading(false);
    }
  };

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
          icon={<ShieldAlert className="w-6 h-6" />}
          title="Database migration required"
          description="The user_roles and profiles tables do not exist in your Supabase project yet. Please run supabase_migration_v3_user_roles.sql in your Supabase SQL Editor, or use the dev bypass on localhost."
          actionLabel="Check again"
          onAction={() => void checkAccess(token)}
        />
        {import.meta.env.DEV && (
          <div className="mt-4 text-center">
            <Button variant="secondary" onClick={() => void handleDevBypass()}>
              Use Localhost Dev Bypass
            </Button>
          </div>
        )}
      </LabShell>
    );
  }

  if (access === 'error') {
    return (
      <LabShell>
        <EmptyState
          icon={<ShieldAlert className="w-6 h-6" />}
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
        <Card className="space-y-4">
          <div>
            <h1 className="text-base font-extrabold text-[#14231C]">{t.deniedTitle}</h1>
            <p className="text-xs text-[#4A5A52] leading-relaxed mt-1">{t.deniedBody}</p>
          </div>

          <div className="flex border-b border-[#E5DED0] gap-2 pb-2 text-xs font-bold">
            {import.meta.env.DEV && (
              <button
                type="button"
                onClick={() => setAuthMode('bypass')}
                className={`px-3 py-1.5 rounded-lg ${
                  authMode === 'bypass' ? 'bg-[#0E7A4F] text-white' : 'text-[#4A5A52] hover:bg-[#FAF8F5]'
                }`}
              >
                Dev Bypass (Localhost)
              </button>
            )}
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className={`px-3 py-1.5 rounded-lg ${
                authMode === 'login' ? 'bg-[#0E7A4F] text-white' : 'text-[#4A5A52] hover:bg-[#FAF8F5]'
              }`}
            >
              Supabase Email Sign-in
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('token')}
              className={`px-3 py-1.5 rounded-lg ${
                authMode === 'token' ? 'bg-[#0E7A4F] text-white' : 'text-[#4A5A52] hover:bg-[#FAF8F5]'
              }`}
            >
              Manual Token
            </button>
          </div>

          {authError && (
            <div className="p-2.5 rounded-lg bg-[#FDF2F0] border border-[#D9381E]/30 text-xs text-[#D9381E] font-medium">
              {authError}
            </div>
          )}

          {import.meta.env.DEV && authMode === 'bypass' && (
            <div className="space-y-3">
              <p className="text-xs text-[#4A5A52]">
                In development on localhost, you can bypass the database role check with a single click. This works only when <code className="bg-[#FAF8F5] px-1 py-0.5 rounded font-mono text-[11px]">ALLOW_DEV_BYPASS=1</code> and <code className="bg-[#FAF8F5] px-1 py-0.5 rounded font-mono text-[11px]">NODE_ENV=development</code>.
              </p>
              <Button onClick={() => void handleDevBypass()} icon={<KeyRound className="w-4 h-4" />}>
                Authenticate via Dev Bypass
              </Button>
            </div>
          )}

          {authMode === 'login' && (
            <form onSubmit={handleEmailLogin} className="space-y-3">
              <label className="flex flex-col gap-1 text-xs font-bold text-[#14231C]">
                Email
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@example.com"
                  required
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DED0] rounded-xl text-xs font-semibold focus:outline-none focus:border-[#0E7A4F]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-bold text-[#14231C]">
                Password
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DED0] rounded-xl text-xs font-semibold focus:outline-none focus:border-[#0E7A4F]"
                />
              </label>
              <Button type="submit" loading={loginLoading} icon={<LogIn className="w-4 h-4" />}>
                Sign In to Voice Lab
              </Button>
            </form>
          )}

          {authMode === 'token' && (
            <div className="space-y-3">
              <label className="flex flex-col gap-1.5" htmlFor="voice-lab-token">
                <span className="text-xs font-bold text-[#14231C]">{t.tokenLabel}</span>
                <input
                  id="voice-lab-token"
                  type="password"
                  autoComplete="off"
                  value={token}
                  onChange={(event) => setToken(event.target.value)}
                  placeholder="eyJhbGciOi..."
                  className="w-full px-3.5 py-2 bg-[#FAF8F5] border border-[#E5DED0] rounded-xl text-xs font-mono focus:outline-none focus:border-[#0E7A4F]"
                />
                <span className="text-[11px] text-[#4A5A52]">{t.tokenHelper}</span>
              </label>
              <Button onClick={() => void checkAccess(token)} disabled={token.trim().length === 0} icon={<Lock className="w-4 h-4" />}>
                {t.tokenSubmit}
              </Button>
            </div>
          )}
        </Card>
      </LabShell>
    );
  }

  const ttsSupported = isTtsSupported(language);
  const sttSupported = isSttSupported(language);
  const isTtsExp = isExperimental('tts', language);
  const isSttExp = isExperimental('stt', language);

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
            {SPEECH_LANGUAGES.map((code) => {
              const hasExp = isExperimental('tts', code) || isExperimental('stt', code);
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => selectLanguage(code)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border flex items-center gap-1 ${
                    language === code
                      ? 'bg-[#0E7A4F] text-white border-[#0E7A4F]'
                      : 'bg-[#F6F1E7] text-[#14231C] border-[#E5DED0]'
                  }`}
                >
                  {LANGUAGE_LABELS[code]}
                  {hasExp && (
                    <span className="text-[9px] uppercase px-1 py-0.2 rounded bg-amber-200 text-amber-900 font-bold ml-1">
                      exp
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[#4A5A52]">{t.sampleNotice}</p>
        </Card>

        <Card className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-[#14231C]" htmlFor="voice-lab-text">
              {t.phraseLabel}
            </label>
            {isTtsExp && (
              <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-300 px-2 py-0.5 rounded-full">
                [Experimental: Igbo TTS]
              </span>
            )}
          </div>
          <textarea
            id="voice-lab-text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={3000}
            rows={3}
            className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#E5DED0] rounded-xl text-sm font-semibold focus:outline-none focus:border-[#0E7A4F]"
          />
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
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#14231C]">{t.transcribe}</span>
              {isSttExp && (
                <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-300 px-2 py-0.5 rounded-full">
                  [Experimental: Pidgin STT]
                </span>
              )}
            </div>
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
