import React, { useState, useEffect, useRef } from 'react';
import { 
  Mic, 
  MicOff, 
  X, 
  CheckCircle2, 
  Sparkles, 
  AlertCircle, 
  Send, 
  Keyboard, 
  PhoneCall, 
  MessageSquare,
  Clock, 
  Volume2, 
  VolumeX, 
  Store, 
  ChevronRight,
  ShieldCheck,
  Star,
  MapPin,
  ChevronUp,
  ChevronDown,
  RotateCcw,
  Compass
} from 'lucide-react';
import { Business, LanguageCode } from '../../types';
import { matchArtisans, MatchResult } from '../matching/matchingEngine';
import { Button } from '../../shared/ui/Button';
import {
  extractVoiceEntities,
  transitionVoiceConversation,
  createInitialVoiceConversationContext,
  loadUserVoicePreferences,
  saveUserVoicePreferences,
  clearUserVoicePreferences,
  VoiceConversationContext,
  UserVoicePreferences,
} from '../../core/domain/stateMachines';
import { SpeechToTextPort, TextToSpeechPort } from '../../core/ports';
import { SpeechLanguage, isSttSupported } from '../../core/domain/speech';
import { ElevenLabsSpeechToText, createTextToSpeech, loadSpeechCapabilities } from '../../infra/ElevenLabsSpeech';
import { BrowserTextToSpeech } from '../../infra/BrowserSpeech';

interface LiveConversationModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: LanguageCode;
  onSelectLanguage: (lang: LanguageCode) => void;
  businesses: Business[];
  onSelectBusiness: (business: Business) => void;
  onFilterCategory?: (category: string) => void;
}

export type TurnState = 
  | 'idle' 
  | 'connecting' 
  | 'listening' 
  | 'user_speaking' 
  | 'thinking' 
  | 'ai_speaking' 
  | 'done' 
  | 'error';

interface MessageTurn {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
}

// Dynamic Pulsating Audio Waveform with Sound-Reactive Glow
const AudioWaveformVisualizer: React.FC<{ turnState: TurnState }> = ({ turnState }) => {
  const barCount = 20;
  const isSpeaking = turnState === 'user_speaking' || turnState === 'ai_speaking';
  const isThinking = turnState === 'thinking';
  const isListening = turnState === 'listening';

  return (
    <div className="relative flex flex-col items-center justify-center py-2 w-full select-none shrink-0">
      {/* Sound Reactive Ambient Glow Aura */}
      <div 
        className={`absolute w-44 h-20 rounded-full blur-2xl transition-all duration-500 pointer-events-none ${
          turnState === 'user_speaking'
            ? 'bg-emerald-400/40 scale-125'
            : turnState === 'ai_speaking'
            ? 'bg-teal-300/40 scale-120'
            : turnState === 'thinking'
            ? 'bg-amber-400/30 scale-100'
            : 'bg-emerald-500/20 scale-90'
        }`}
      />

      {/* Dynamic Waveform Bars Container */}
      <div className="relative flex items-center justify-center gap-1.5 h-16 px-6 py-2 rounded-2xl bg-black/40 backdrop-blur-md border border-white/10 shadow-2xl">
        {Array.from({ length: barCount }).map((_, i) => {
          // Normal sinusoidal envelope for audio visualizer curve
          const normalized = Math.sin((i / (barCount - 1)) * Math.PI);
          const baseHeight = Math.max(8, Math.round(normalized * 44));
          
          let height = baseHeight;
          let animClass = 'transition-all duration-150';

          if (turnState === 'user_speaking') {
            animClass = 'animate-pulse';
            height = Math.max(12, (baseHeight * (((i % 4) * 0.4) + 0.9)) % 48);
          } else if (turnState === 'ai_speaking') {
            animClass = 'animate-bounce';
            height = Math.max(14, (baseHeight * (((i % 3) * 0.45) + 0.95)) % 44);
          } else if (isThinking) {
            animClass = 'transition-all duration-300 opacity-60';
            height = 10 + ((i * 3) % 18);
          } else if (isListening) {
            height = Math.max(6, baseHeight * 0.35);
          }

          return (
            <div
              key={i}
              className={`w-1.5 rounded-full ${animClass}`}
              style={{
                height: `${height}px`,
                background: isSpeaking
                  ? 'linear-gradient(to top, #0E7A4F, #34D399, #67E8F9)'
                  : isThinking
                  ? 'linear-gradient(to top, #D97706, #FBBF24)'
                  : 'linear-gradient(to top, #0E7A4F, #10B981)',
                boxShadow: isSpeaking
                  ? '0 0 10px rgba(52, 211, 153, 0.7)'
                  : 'none',
                animationDelay: `${(i * 0.05)}s`,
                animationDuration: isSpeaking ? '0.5s' : '1s'
              }}
            />
          );
        })}
      </div>
    </div>
  );
};

export const LiveConversationModal: React.FC<LiveConversationModalProps> = ({
  isOpen,
  onClose,
  language,
  onSelectLanguage,
  businesses,
  onSelectBusiness,
  onFilterCategory,
}) => {
  const [turnState, setTurnState] = useState<TurnState>('connecting');
  const [messages, setMessages] = useState<MessageTurn[]>([]);
  const [currentCaption, setCurrentCaption] = useState<string>('');
  const [friendlyStatus, setFriendlyStatus] = useState<string>('Connecting to Handy Man AI...');
  const [turnCount, setTurnCount] = useState<number>(0);
  const [sessionSecondsLeft, setSessionSecondsLeft] = useState<number>(180); // 3 mins cap
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [showTypingFallback, setShowTypingFallback] = useState<boolean>(false);
  const [typeInput, setTypeInput] = useState<string>('');
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);

  // Location State: Remembers user location across turns
  const [detectedLocation, setDetectedLocation] = useState<string | null>(null);
  const [isExpandedCoverageNoticeOpen, setIsExpandedCoverageNoticeOpen] = useState<boolean>(true);

  // Scroll tracking states
  const [showScrollToTop, setShowScrollToTop] = useState<boolean>(false);
  const [showScrollToBottom, setShowScrollToBottom] = useState<boolean>(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<any>(null);
  const sessionTimerRef = useRef<any>(null);
  const userScrolledUpRef = useRef<boolean>(false);
  const detectedLocationRef = useRef<string | null>(null);

  // Server speech adapters: ElevenLabs when configured, browser voice otherwise.
  const ttsReadyRef = useRef<Promise<TextToSpeechPort> | null>(null);
  const sttRef = useRef<SpeechToTextPort | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingStartedAtRef = useRef<number>(0);
  const recordingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Voice Conversation Context State Machine Ref
  const voiceContextRef = useRef<VoiceConversationContext>(
    createInitialVoiceConversationContext(loadUserVoicePreferences())
  );

  // Play audio chime
  const playAudioChime = (type: 'connect' | 'match') => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      if (type === 'connect') {
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.2);
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
      } else {
        osc.frequency.setValueAtTime(523.25, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.3);
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
      }
    } catch {}
  };

  // Text-to-speech audio player. ElevenLabs when configured, browser voice otherwise.
  const speakAudio = (text: string, onEnd?: () => void) => {
    if (isMuted) {
      if (onEnd) onEnd();
      return;
    }

    const finish = () => {
      setTurnState('listening');
      if (onEnd) onEnd();
    };

    setTurnState('ai_speaking');

    const ready = ttsReadyRef.current;
    if (!ready) {
      setTimeout(finish, 800);
      return;
    }

    ready
      .then((speaker) => speaker.speak(text, language as SpeechLanguage))
      .then(finish)
      .catch(() => {
        // Keep the session usable when the server voice is unavailable.
        new BrowserTextToSpeech()
          .speak(text, language as SpeechLanguage)
          .then(finish)
          .catch(finish);
      });
  };

  // Record a turn, then let the server transcribe it with Scribe.
  const startListening = () => {
    if (sttRef.current) {
      void startRecording();
      return;
    }
    startSpeechRecognition();
  };

  const startRecording = async () => {
    const locHint = detectedLocationRef.current ? ` (${detectedLocationRef.current})` : '';
    setFriendlyStatus(
      language === 'pcm'
        ? `I dey listen... talk am${locHint}`
        : `Listening... Speak now${locHint}`
    );

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const durationMs = performance.now() - recordingStartedAtRef.current;
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        void transcribeRecording(blob, durationMs);
      };

      recorder.start();
      recorderRef.current = recorder;
      recordingStartedAtRef.current = performance.now();
      setTurnState('listening');
      recordingTimerRef.current = setTimeout(() => finishRecording(), 12000);
    } catch {
      // Microphone refused or unsupported: fall back to browser recognition.
      sttRef.current = null;
      startSpeechRecognition();
    }
  };

  const finishRecording = () => {
    if (recordingTimerRef.current) {
      clearTimeout(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    recorder.stop();
    recorderRef.current = null;
  };

  const stopRecording = () => {
    if (recordingTimerRef.current) {
      clearTimeout(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null;
      recorder.stop();
      recorder.stream.getTracks().forEach((track) => track.stop());
    }
    recorderRef.current = null;
    chunksRef.current = [];
  };

  const transcribeRecording = async (blob: Blob, durationMs: number) => {
    setTurnState('thinking');
    setFriendlyStatus(language === 'pcm' ? 'Dey transcribe...' : 'Transcribing...');
    try {
      const text = await sttRef.current!.transcribe(
        blob,
        language as SpeechLanguage,
        durationMs
      );
      if (text.trim()) {
        handleUserUtterance(text.trim());
      } else {
        setFriendlyStatus('I did not catch that. Please try again.');
        setTurnState('listening');
      }
    } catch {
      setFriendlyStatus('Transcription failed. Tap to speak again.');
      setTurnState('listening');
    }
  };

  // Browser speech recognition (snappy 750ms silence detection)
  const startSpeechRecognition = () => {
    setTurnState('listening');
    const locHint = detectedLocationRef.current ? ` (${detectedLocationRef.current})` : '';
    setFriendlyStatus(language === 'pcm' ? `I dey listen... talk am${locHint}` : `Listening... Speak now${locHint}`);

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      try {
        if (recognitionRef.current) {
          recognitionRef.current.abort();
        }

        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = language === 'pcm' ? 'en-NG' : 'en-US';

        recognition.onresult = (event: any) => {
          let interim = '';
          let final = '';

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
              final += event.results[i][0].transcript;
            } else {
              interim += event.results[i][0].transcript;
            }
          }

          const spokenText = final || interim;
          if (spokenText) {
            setTurnState('user_speaking');
            setCurrentCaption(spokenText);

            clearTimeout(silenceTimerRef.current);
            // Low-latency silence trigger (750ms)
            silenceTimerRef.current = setTimeout(() => {
              handleUserUtterance(spokenText);
            }, 750);
          }
        };

        recognition.onerror = () => {
          // Graceful fallback
        };

        recognition.start();
        recognitionRef.current = recognition;
      } catch (err) {
        console.warn('Speech recognition start failed:', err);
      }
    }
  };

  const stopSpeechRecognition = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    clearTimeout(silenceTimerRef.current);
  };

  // Process user input via the domain Voice Conversation State Machine
  // Extracts location and service in a single pass, saves preferences, and avoids repetitive prompts.
  const handleUserUtterance = (text: string) => {
    stopSpeechRecognition();
    setCurrentCaption('');
    setTurnState('thinking');

    // Run transition on domain state machine with single-pass entity extraction
    const nextContext = transitionVoiceConversation(voiceContextRef.current, {
      type: 'USER_UTTERANCE',
      text,
      language,
    });
    voiceContextRef.current = nextContext;

    // Persist updated preferences to localStorage immediately
    saveUserVoicePreferences(nextContext.preferences);

    const activeLoc = nextContext.preferences.preferredLocation || null;
    detectedLocationRef.current = activeLoc;
    setDetectedLocation(activeLoc);

    setFriendlyStatus(activeLoc ? `Matching verified services in ${activeLoc}...` : 'Analyzing your request...');

    const userTurn: MessageTurn = {
      id: `turn-user-${Date.now()}`,
      sender: 'user',
      text,
    };

    setTurnCount(nextContext.turnCount);
    const updatedMessages = [...messages, userTurn];
    setMessages(updatedMessages);

    const reply = nextContext.aiReplyText || 'Understood! Looking for verified specialists near you.';
    const isFinalRecommendation = nextContext.readyForMatching;

    // Fast AI response dispatch (120ms)
    setTimeout(() => {
      const aiTurn: MessageTurn = {
        id: `turn-ai-${Date.now()}`,
        sender: 'assistant',
        text: reply,
      };

      setMessages((prev) => [...prev, aiTurn]);

      // Speak AI reply via audio
      speakAudio(reply, () => {
        if (isFinalRecommendation) {
          // Perform deterministic matching across conversation query and persistent location
          const fullQuery = updatedMessages.map((m) => m.text).join(' ');
          const match = matchArtisans(fullQuery, businesses, { area: activeLoc || undefined });
          setMatchResult(match);
          playAudioChime('match');
          setTurnState('done');
          setFriendlyStatus(activeLoc ? `Verified results ready for ${activeLoc}` : 'Verified recommendations ready!');
        } else {
          setTurnState('listening');
          startListening();
        }
      });
    }, 120);
  };

  // Scroll position change handler (never interrupts user manual scrolling)
  const handleContainerScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    
    userScrolledUpRef.current = distanceFromBottom > 60;
    setShowScrollToBottom(distanceFromBottom > 80);
    setShowScrollToTop(el.scrollTop > 100);
  };

  // Only auto-scroll when a new message is appended AND user was not reading at the top
  useEffect(() => {
    if (scrollContainerRef.current && !userScrolledUpRef.current) {
      scrollContainerRef.current.scrollTo({
        top: scrollContainerRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages.length, matchResult]);

  // Session start on open (fast 200ms initial prompt with persistent preferences hydration)
  useEffect(() => {
    if (!isOpen) return;

    ttsReadyRef.current = createTextToSpeech();
    void loadSpeechCapabilities().then((capabilities) => {
      const canTranscribe =
        capabilities.configured && isSttSupported(language as SpeechLanguage);
      sttRef.current = canTranscribe ? new ElevenLabsSpeechToText() : null;
    });

    playAudioChime('connect');
    setTurnState('connecting');
    setMessages([]);
    setMatchResult(null);
    setTurnCount(0);
    setSessionSecondsLeft(180);
    userScrolledUpRef.current = false;

    // Hydrate persistent preferences on session start
    const savedPrefs = loadUserVoicePreferences();
    voiceContextRef.current = createInitialVoiceConversationContext(savedPrefs);
    const initialLoc = savedPrefs.preferredLocation || null;
    detectedLocationRef.current = initialLoc;
    setDetectedLocation(initialLoc);

    const welcomeText = initialLoc
      ? (language === 'pcm'
          ? `How far! Handy Man AI dey here for ${initialLoc}. Wetin you need today? You fit ask for plumber, fresh bitter leaf, barber, or generator repair.`
          : `Hello! Handy Man AI is active for ${initialLoc}. Tell me what service you need today, like plumbing, generator repair, or fresh produce.`)
      : (language === 'pcm'
          ? 'How far! Handy Man AI dey here. Wetin you need today? You fit ask for plumber for Egbeda, fresh bitter leaf, barber, or generator repair.'
          : 'Hello! I am Handy Man AI. Tell me what service you need and your location in Lagos, such as a plumber in Egbeda or repairs in Ikorodu.');

    const timer = setTimeout(() => {
      setMessages([
        {
          id: `turn-welcome`,
          sender: 'assistant',
          text: welcomeText,
        },
      ]);
      speakAudio(welcomeText, () => {
        startListening();
      });
    }, 200);

    // 3-minute cap countdown
    sessionTimerRef.current = setInterval(() => {
      setSessionSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(sessionTimerRef.current);
          handleEndSession();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearTimeout(timer);
      clearInterval(sessionTimerRef.current);
      stopSpeechRecognition();
      stopRecording();
      ttsReadyRef.current?.then((speaker) => speaker.stop()).catch(() => {});
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isOpen, language]);

  const handleEndSession = () => {
    stopSpeechRecognition();
    stopRecording();
    ttsReadyRef.current?.then((speaker) => speaker.stop()).catch(() => {});
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setTurnState('done');
  };

  const handleManualTypeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typeInput.trim()) return;
    const text = typeInput.trim();
    setTypeInput('');
    setShowTypingFallback(false);
    handleUserUtterance(text);
  };

  // Handle tap-to-speak button
  const handleTapToSpeakAction = () => {
    if (turnState === 'listening' && sttRef.current) {
      finishRecording();
    } else if (turnState === 'listening') {
      if (currentCaption.trim()) {
        handleUserUtterance(currentCaption.trim());
      } else {
        stopSpeechRecognition();
        setTurnState('idle');
      }
    } else if (turnState === 'user_speaking') {
      if (currentCaption.trim()) {
        handleUserUtterance(currentCaption.trim());
      } else {
        stopSpeechRecognition();
        setTurnState('idle');
      }
    } else if (turnState === 'done' || turnState === 'idle') {
      // Tap to speak again!
      playAudioChime('connect');
      startListening();
    }
  };

  const scrollToTop = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const scrollToBottom = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: scrollContainerRef.current.scrollHeight, behavior: 'smooth' });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#14231C]/95 backdrop-blur-md flex flex-col text-white font-['Nunito',sans-serif]">
      
      {/* 1. TOP HEADER BAR */}
      <div className="h-14 shrink-0 px-4 border-b border-white/10 flex items-center justify-between z-20 max-w-lg mx-auto w-full">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#0E7A4F] flex items-center justify-center font-black text-xs text-white shadow-xs">
            HM
          </div>
          <div>
            <h3 className="text-xs font-black tracking-tight text-white flex items-center gap-1.5">
              <span>Handy Man Live AI</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            </h3>
            <div className="flex items-center gap-1.5 text-[10px] text-white/70">
              <span>{detectedLocation ? `${detectedLocation}` : 'Lagos Live Audio'}</span>
              {detectedLocation && (
                <button
                  type="button"
                  onClick={() => {
                    voiceContextRef.current = transitionVoiceConversation(voiceContextRef.current, {
                      type: 'RESET_PREFERENCES',
                    });
                    clearUserVoicePreferences();
                    setDetectedLocation(null);
                    detectedLocationRef.current = null;
                  }}
                  className="text-emerald-300 hover:text-emerald-200 underline text-[9px] font-bold"
                  title="Switch area"
                >
                  Change
                </button>
              )}
              <span>· {Math.floor(sessionSecondsLeft / 60)}:{(sessionSecondsLeft % 60).toString().padStart(2, '0')}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Mute toggle */}
          <button
            type="button"
            onClick={() => {
              setIsMuted(!isMuted);
              if (!isMuted && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
              }
            }}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white"
            title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-amber-400" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {/* Language Toggle */}
          <button
            type="button"
            onClick={() => onSelectLanguage(language === 'en' ? 'pcm' : 'en')}
            className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold border border-white/20"
          >
            {language === 'pcm' ? '🇳🇬 Pidgin' : '🇬🇧 English'}
          </button>

          {/* Close button */}
          <button
            type="button"
            onClick={() => {
              handleEndSession();
              onClose();
            }}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white"
            aria-label="Close voice call"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Floating Scroll Navigators (Ensures User Can Easily Jump to Top or Bottom) */}
      <div className="relative max-w-lg mx-auto w-full">
        {showScrollToTop && (
          <button
            type="button"
            onClick={scrollToTop}
            className="absolute top-2 right-4 z-40 px-2.5 py-1 rounded-full bg-black/70 hover:bg-black text-[10px] font-black text-white/90 border border-white/20 shadow-lg flex items-center gap-1 transition-all"
          >
            <ChevronUp className="w-3.5 h-3.5 text-emerald-400" />
            <span>Scroll to Top</span>
          </button>
        )}
      </div>

      {/* 2. FULLY SCROLLABLE MIDDLE CHAT & RECOMMENDATIONS AREA */}
      <div 
        ref={scrollContainerRef}
        onScroll={handleContainerScroll}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 w-full max-w-lg mx-auto space-y-4"
      >
        
        {/* Dynamic Pulsating Audio Waveform with Sound-Reactive Glow */}
        <div className="flex flex-col items-center justify-center py-1 text-center shrink-0">
          <AudioWaveformVisualizer turnState={turnState} />

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-emerald-300 border border-white/10 mt-1">
            <Sparkles className="w-3 h-3 text-[#F2994A]" />
            <span>{friendlyStatus}</span>
          </div>
        </div>

        {/* Conversation Turns (Messages) */}
        <div className="space-y-3">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${
                m.sender === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <span className="text-[10px] font-black uppercase tracking-wider text-white/50 mb-1 px-1">
                {m.sender === 'user' ? 'You Spoke' : 'Handy Man AI (Spoken Audio)'}
              </span>
              <div
                className={`p-3.5 rounded-2xl max-w-[85%] text-xs leading-relaxed shadow-md border ${
                  m.sender === 'user'
                    ? 'bg-[#0E7A4F] text-white border-emerald-400/30 rounded-tr-xs'
                    : 'bg-white/10 text-white backdrop-blur-md border-white/15 rounded-tl-xs'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}

          {/* Live User Caption */}
          {currentCaption && (
            <div className="flex flex-col items-end animate-fade-in">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#F2994A] mb-1 px-1">
                Live Speech Detected...
              </span>
              <div className="p-3.5 rounded-2xl max-w-[85%] text-xs italic bg-[#0E7A4F]/80 text-white border border-white/20">
                "{currentCaption}"
              </div>
            </div>
          )}
        </div>

        {/* Quick Suggestion Chips (Allows 1-tap voice interaction) */}
        {(turnState === 'listening' || turnState === 'idle') && messages.length <= 3 && (
          <div className="pt-2">
            <p className="text-[10px] font-bold text-white/60 mb-1.5">
              Tap to speak a request across Lagos:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[
                'I am in Egbeda and need a plumber',
                'Emergency pipe leak near Egbeda Bus Stop',
                'Fix my generator in Egbeda',
                'Fresh bitter leaf bundles in Elepe',
                'Barber for home haircut in Benson'
              ].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleUserUtterance(chip)}
                  className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-semibold text-white/90 text-left transition-colors"
                >
                  "{chip}"
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Expandable Coverage Notice for Egbeda & Broader Lagos Axis */}
        {detectedLocation && (detectedLocation.toLowerCase().includes('egbeda') || detectedLocation.toLowerCase().includes('alimosho')) && (
          <div className="bg-emerald-950/70 border border-emerald-500/40 rounded-2xl p-3.5 space-y-2 text-xs animate-fade-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-black text-emerald-300">
                <Compass className="w-4 h-4 text-[#F2994A]" />
                <span>Expanded Coverage Active: {detectedLocation}, Lagos</span>
              </div>
              <button
                type="button"
                onClick={() => setIsExpandedCoverageNoticeOpen(!isExpandedCoverageNoticeOpen)}
                className="text-[10px] font-black bg-emerald-500/20 text-emerald-200 px-2 py-0.5 rounded-full border border-emerald-500/30"
              >
                {isExpandedCoverageNoticeOpen ? 'Hide Notice' : 'View Notice'}
              </button>
            </div>
            {isExpandedCoverageNoticeOpen && (
              <p className="text-white/80 leading-relaxed text-[11px] pt-1 border-t border-emerald-500/20">
                Showing top verified specialists serving the <strong>{detectedLocation} & Alimosho axis</strong> (Akowonjo, Iyana Ipaja, Shasha) with on-site mobile response and direct door dispatch.
              </p>
            )}
          </div>
        )}

        {/* 3. SCROLLABLE RECOMMENDATIONS SECTION */}
        {matchResult && matchResult.results.length > 0 && (
          <div className="pt-2 space-y-3 animate-fade-in pb-4">
            <div className="flex items-center justify-between pb-1.5 border-b border-white/15">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <h4 className="text-xs font-black uppercase tracking-wider text-emerald-300">
                  Verified Matches ({matchResult.results.length})
                </h4>
              </div>
              <span className="text-[10px] font-bold bg-white/15 px-2 py-0.5 rounded text-white">
                {matchResult.matchedCategory?.name || 'Local Verified'}
              </span>
            </div>

            {/* List of Recommended Business Cards */}
            <div className="space-y-3">
              {matchResult.results.map((biz) => (
                <div
                  key={biz.id}
                  className="bg-white text-[#14231C] rounded-2xl p-4 shadow-xl border border-[#E5DED0] space-y-2.5 transition-all hover:border-[#0E7A4F]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h5 className="font-black text-xs sm:text-sm text-[#14231C] tracking-tight">
                          {biz.brandName.replace(/^\[Sample\]\s*/, '')}
                        </h5>
                        {biz.verified && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-100 text-[#0E7A4F] text-[9px] font-black">
                            <ShieldCheck className="w-2.5 h-2.5" />
                            Verified 5/5
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-semibold text-[#4A5A52] flex items-center gap-1 mt-0.5 flex-wrap">
                        <MapPin className="w-3.5 h-3.5 text-[#0E7A4F] shrink-0" />
                        <span className="font-bold text-[#14231C]">{biz.publicAreaName}</span>
                        {biz.nearestLandmark && (
                          <span className="text-emerald-700 font-extrabold">• {biz.nearestLandmark}</span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 bg-amber-50 px-2 py-1 rounded-xl border border-amber-200 shrink-0">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                      <span className="text-xs font-black text-amber-900">{biz.ratingAvg.toFixed(1)}</span>
                      <span className="text-[10px] text-amber-700 font-bold">({biz.completedJobs} jobs)</span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {biz.about}
                  </p>

                  {/* Actions */}
                  <div className="flex gap-2 pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectBusiness(biz);
                        if (onFilterCategory && matchResult.matchedCategory) {
                          onFilterCategory(matchResult.matchedCategory.id);
                        }
                        onClose();
                      }}
                      className="flex-1 py-2 px-3 rounded-xl bg-[#0E7A4F] text-white text-xs font-black flex items-center justify-center gap-1 shadow-xs hover:bg-[#0A5E3C] transition-colors"
                    >
                      <Store className="w-3.5 h-3.5" />
                      <span>View & Book</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectBusiness(biz);
                        onClose();
                      }}
                      className="py-2 px-3 rounded-xl bg-[#F6F1E7] text-[#14231C] text-xs font-black border border-[#E5DED0] flex items-center justify-center gap-1 hover:bg-slate-200 transition-colors"
                    >
                      <PhoneCall className="w-3.5 h-3.5 text-[#0E7A4F]" />
                      <span>Call</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty Area fallback */}
        {matchResult && matchResult.isNoMatch && (
          <div className="p-4 bg-amber-500/20 border border-amber-400/40 rounded-2xl text-xs space-y-2 text-white">
            <div className="flex items-center gap-1.5 font-bold text-amber-300">
              <AlertCircle className="w-4 h-4" />
              <span>No direct match in {detectedLocation || 'this area'} yet</span>
            </div>
            <p className="text-white/80">
              We couldn't find an artisan for this specific request right now. You can post a community request or widen your search.
            </p>
          </div>
        )}

      </div>

      {/* Floating Scroll to Latest Button */}
      <div className="relative max-w-lg mx-auto w-full">
        {showScrollToBottom && (
          <button
            type="button"
            onClick={scrollToBottom}
            className="absolute bottom-2 right-4 z-40 px-2.5 py-1 rounded-full bg-black/70 hover:bg-black text-[10px] font-black text-white/90 border border-white/20 shadow-lg flex items-center gap-1 transition-all"
          >
            <span>Scroll to Latest</span>
            <ChevronDown className="w-3.5 h-3.5 text-emerald-400" />
          </button>
        )}
      </div>

      {/* 4. DOCKED INTERACTION BAR (Always accessible at bottom) */}
      <div className="shrink-0 p-3 bg-[#14231C] border-t border-white/10 z-30 max-w-lg mx-auto w-full">
        {showTypingFallback ? (
          <form onSubmit={handleManualTypeSubmit} className="flex gap-2">
            <input
              type="text"
              autoFocus
              placeholder="e.g. I need a plumber in Egbeda for a burst pipe"
              value={typeInput}
              onChange={(e) => setTypeInput(e.target.value)}
              className="flex-1 bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-xs text-white placeholder-white/40 focus:outline-none focus:border-[#0E7A4F]"
            />
            <button
              type="submit"
              className="px-3.5 py-2 bg-[#0E7A4F] text-white rounded-xl text-xs font-bold hover:bg-[#0A5E3C] shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowTypingFallback(false)}
              className="p-2 bg-white/10 text-white/70 rounded-xl text-xs hover:text-white"
            >
              <Mic className="w-3.5 h-3.5" />
            </button>
          </form>
        ) : (
          <div className="flex items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setShowTypingFallback(true)}
              className="px-3 py-2.5 rounded-xl bg-white/10 text-white/80 hover:text-white text-xs font-bold flex items-center gap-1.5 border border-white/10 shrink-0"
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Type instead</span>
            </button>

            {/* Central Tap-to-Speak Mic Action Button: Supports Continuous Turn Clarification */}
            <button
              type="button"
              onClick={handleTapToSpeakAction}
              className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-black flex items-center justify-center gap-2 shadow-lg transition-all ${
                turnState === 'listening'
                  ? 'bg-rose-600 hover:bg-rose-700 text-white animate-pulse'
                  : turnState === 'user_speaking'
                  ? 'bg-amber-600 hover:bg-amber-700 text-white animate-pulse'
                  : turnState === 'done'
                  ? 'bg-gradient-to-r from-emerald-600 to-[#0E7A4F] hover:from-emerald-700 hover:to-[#0A5E3C] text-white'
                  : 'bg-gradient-to-r from-[#0E7A4F] to-emerald-500 hover:from-[#0A5E3C] hover:to-emerald-600 text-white'
              }`}
            >
              <Mic className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {turnState === 'listening'
                  ? 'Tap when done speaking'
                  : turnState === 'user_speaking'
                  ? 'Tap to send voice'
                  : turnState === 'done'
                  ? 'Tap to Speak Again'
                  : 'Tap to Speak'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                handleEndSession();
                onClose();
              }}
              className="px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white/80 hover:text-white shrink-0"
            >
              End Call
            </button>
          </div>
        )}
      </div>

    </div>
  );
};
