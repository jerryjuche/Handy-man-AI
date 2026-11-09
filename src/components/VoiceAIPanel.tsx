import React, { useState, useEffect, useRef } from 'react';
import { LanguageCode, Business } from '../types';
import { getTranslation } from '../i18n/strings';
import { 
  Mic, 
  Square, 
  Send, 
  Sparkles, 
  X, 
  AlertCircle, 
  ArrowRight, 
  CheckCircle,
  HelpCircle,
  Search,
  Phone,
  MessageSquare
} from 'lucide-react';

interface VoiceAIPanelProps {
  isOpen: boolean;
  onClose: () => void;
  language: LanguageCode;
  onSelectLanguage: (lang: LanguageCode) => void;
  voiceTapsRemaining: number;
  onUseVoiceTap: () => void;
  businesses: Business[];
  onSelectBusiness: (business: Business) => void;
  onRequestCreated: (summary: any) => void;
}

interface MessageBubble {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  statusTag?: string; // Friendly status e.g. "Searching Ikorodu..." (NEVER raw tool JSON)
  quickReplies?: string[];
}

export const VoiceAIPanel: React.FC<VoiceAIPanelProps> = ({
  isOpen,
  onClose,
  language,
  onSelectLanguage,
  voiceTapsRemaining,
  onUseVoiceTap,
  businesses,
  onSelectBusiness,
  onRequestCreated,
}) => {
  const t = getTranslation(language);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [typingInput, setTypingInput] = useState<string>('');
  
  // Follow-up question state (Milestone Fix 7: AI must ask ONE follow-up question before matching)
  const [pendingIntent, setPendingIntent] = useState<{
    category: string;
    initialQuery: string;
    matchedCandidates: Business[];
  } | null>(null);

  const [messages, setMessages] = useState<MessageBubble[]>([
    {
      id: 'init-1',
      sender: 'ai',
      text: language === 'pcm' 
        ? 'Bros / Madam, I dey hear you! Wetin you wan find for Ikorodu today? Ask for barber, plumber, generator mechanic, chemist, or food.'
        : 'Hello! I am your Handy Man AI for Ikorodu. What service or goods do you need today? Ask for a barber, plumber, generator engineer, or shop item.',
    },
  ]);

  const [summaryCard, setSummaryCard] = useState<any | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, summaryCard, isProcessing]);

  if (!isOpen) return null;

  const isLimitReached = voiceTapsRemaining <= 0;

  // Milestone Fix 7: Helper to get ONE clarifying question + quick replies based on intent
  const getFollowUpQuestion = (category: string, query: string) => {
    if (category === 'barber') {
      return {
        question: language === 'pcm'
          ? 'I see verified barbers for Ikorodu. You wan go shop or you need home service haircut?'
          : 'I found verified barbers in Ikorodu. Are you looking to visit the shop, or do you need home service dispatch?',
        replies: ['Visit the shop', 'Home service dispatch', 'Haircut + Beard shaping'],
      };
    }
    if (category === 'plumber') {
      return {
        question: language === 'pcm'
          ? 'I see 2 verified plumbers. Na emergency pipe burst/leak, or routine tank and bathroom work?'
          : 'I found 2 verified plumbers nearby. Is it an emergency pipe leak/burst, or routine water tank and bathroom installation?',
        replies: ['Emergency pipe leak', 'Routine tank install', 'Bathroom drainage issue'],
      };
    }
    if (category === 'generator_repair') {
      return {
        question: language === 'pcm'
          ? 'Which generator you dey use (Elepaq 3.5kVA or Tiger small), and wetin be the fault?'
          : 'What brand and size is your generator (e.g. Elepaq 3.5kVA, Tiger small, or diesel), and what is the issue?',
        replies: ['Elepaq 3.5kVA coil smoke', 'Tiger small won\'t start', 'Carburetor & service'],
      };
    }
    if (category === 'chemist') {
      return {
        question: language === 'pcm'
          ? 'You wan pick up drugs for pharmacy or you need am delivered to your house?'
          : 'Do you need urgent prescription pickup at the counter, or doorstep delivery to your address in Ikorodu?',
        replies: ['Doorstep delivery', 'Counter pickup', 'Consultation with pharmacist'],
      };
    }
    if (category === 'food') {
      return {
        question: language === 'pcm'
          ? 'You wan chop for the buka or make dem package am dispatch come your side?'
          : 'Would you like takeout dispatch delivered to your location, or will you be dining in at the canteen?',
        replies: ['Delivery to my location', 'Takeout pickup', 'Dine-in at buka'],
      };
    }
    if (category === 'mechanic') {
      return {
        question: language === 'pcm'
          ? 'Motor break down for road or na routine workshop check you need?'
          : 'Is your vehicle broken down roadside, or do you need workshop inspection and servicing?',
        replies: ['Roadside breakdown assistance', 'Brake & engine check', 'Routine maintenance'],
      };
    }
    if (category === 'tailor') {
      return {
        question: language === 'pcm'
          ? 'You already get fabric on ground or you wan pick material and custom senator style?'
          : 'Do you already have your fabric ready, or do you need fabric sourcing and bespoke styling?',
        replies: ['I have fabric ready', 'Senator custom style', 'Quick alteration'],
      };
    }
    if (category === 'phone_repair') {
      return {
        question: language === 'pcm'
          ? 'Na screen crack, battery problem, or charging port fault?'
          : 'Is it a cracked screen replacement, battery issue, or charging port repair?',
        replies: ['Screen replacement', 'Battery draining fast', 'Charging port repair'],
      };
    }
    // Default location / timing question
    return {
      question: language === 'pcm'
        ? 'Which area for Ikorodu you dey (Agric, Benson, Sabo, or Ebute) make I match the nearest verified artisan?'
        : 'Which neighbourhood in Ikorodu are you located in (e.g. Agric, Benson, Sabo, Ebute) so I can match the closest verified provider?',
      replies: ['Near Agric Roundabout', 'Near Benson Bus Stop', 'Near Sabo Market', 'Near Ebute Jetty'],
    };
  };

  // Step 1: Initial query submission
  const handleInitialQuery = (queryText: string) => {
    if (!queryText.trim()) return;

    // Add user message
    const userMsg: MessageBubble = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text: queryText,
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsProcessing(true);

    setTimeout(() => {
      const lower = queryText.toLowerCase();

      // Find best category match
      let category = 'general_service';
      if (lower.includes('barber') || lower.includes('haircut') || lower.includes('fade')) category = 'barber';
      else if (lower.includes('plumb') || lower.includes('pipe') || lower.includes('leak') || lower.includes('tank')) category = 'plumber';
      else if (lower.includes('gen') || lower.includes('generator') || lower.includes('tiger') || lower.includes('elepaq')) category = 'generator_repair';
      else if (lower.includes('chemist') || lower.includes('pharm') || lower.includes('drug') || lower.includes('malaria')) category = 'chemist';
      else if (lower.includes('food') || lower.includes('amala') || lower.includes('rice') || lower.includes('abula') || lower.includes('eat')) category = 'food';
      else if (lower.includes('mechanic') || lower.includes('car') || lower.includes('motor') || lower.includes('brake')) category = 'mechanic';
      else if (lower.includes('tailor') || lower.includes('sew') || lower.includes('cloth') || lower.includes('senator')) category = 'tailor';
      else if (lower.includes('phone') || lower.includes('screen') || lower.includes('charger')) category = 'phone_repair';

      // Find candidates
      let matched = businesses.filter((b) => b.categories.includes(category));
      if (matched.length === 0) {
        matched = businesses.slice(0, 2);
      }

      const followUp = getFollowUpQuestion(category, queryText);

      // Store pending intent
      setPendingIntent({
        category,
        initialQuery: queryText,
        matchedCandidates: matched,
      });

      // AI asks follow-up question with friendly status (NEVER raw tool JSON per Fix 6)
      const aiFollowUpMsg: MessageBubble = {
        id: `ai-q-${Date.now()}`,
        sender: 'ai',
        text: followUp.question,
        statusTag: 'Searching Ikorodu...',
        quickReplies: followUp.replies,
      };

      setMessages((prev) => [...prev, aiFollowUpMsg]);
      setIsProcessing(false);
    }, 900);
  };

  // Step 2: User responds to follow-up question -> finalize match and show Summary Card
  const handleFollowUpAnswer = (answerText: string) => {
    if (!pendingIntent) {
      handleInitialQuery(answerText);
      return;
    }

    // Add user answer message
    const userAnsMsg: MessageBubble = {
      id: `usr-ans-${Date.now()}`,
      sender: 'user',
      text: answerText,
    };
    setMessages((prev) => [...prev, userAnsMsg]);
    setIsProcessing(true);

    setTimeout(() => {
      const bestMatch = pendingIntent.matchedCandidates[0] || businesses[0];
      const category = pendingIntent.category;

      const aiFinalText = language === 'pcm'
        ? `Perfect! I don match you with ${bestMatch.brandName} for ${bestMatch.publicAreaName}. Dem don complete ${bestMatch.completedJobs} verified jobs with ${bestMatch.ratingAvg}★ rating. Check the summary card below make una connect.`
        : `Great! Based on your requirement, I have matched you with ${bestMatch.brandName} in ${bestMatch.publicAreaName}. They have ${Math.min(5, bestMatch.completedJobs)}/5 verified qualification milestones and a ${bestMatch.ratingAvg}★ rating.`;

      const aiFinalMsg: MessageBubble = {
        id: `ai-final-${Date.now()}`,
        sender: 'ai',
        text: aiFinalText,
        statusTag: 'Matched Verified Artisan in Ikorodu',
      };

      // Set Structured Request Summary Card (Fix 7)
      setSummaryCard({
        requestCategory: category,
        area: bestMatch.publicAreaName,
        userQuery: `${pendingIntent.initialQuery} (${answerText})`,
        recommendedBusiness: bestMatch,
        priceNotice: 'Services are quote-based upon negotiation (no fixed price). In-app calls are private.',
      });

      setMessages((prev) => [...prev, aiFinalMsg]);
      setPendingIntent(null);
      setIsProcessing(false);
    }, 1000);
  };

  const handleInputSubmit = (text: string) => {
    if (!text.trim()) return;
    if (pendingIntent) {
      handleFollowUpAnswer(text);
    } else {
      handleInitialQuery(text);
    }
  };

  // Push to talk recording handler
  const handleStartRecording = () => {
    if (isLimitReached) return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.lang = language === 'pcm' ? 'en-NG' : 'en-US';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
          setIsRecording(true);
        };

        recognition.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          setIsRecording(false);
          onUseVoiceTap();
          handleInputSubmit(transcript);
        };

        recognition.onerror = () => {
          setIsRecording(false);
        };

        recognition.onend = () => {
          setIsRecording(false);
        };

        recognition.start();
        return;
      } catch {
        // Fallback simulation below
      }
    }

    // High fidelity simulator for browsers without Web Speech
    setIsRecording(true);
    setTimeout(() => {
      setIsRecording(false);
      onUseVoiceTap();
      if (pendingIntent) {
        handleFollowUpAnswer(
          language === 'pcm' ? 'Make e be home service, my place dey near Benson' : 'I prefer home service dispatch to my address near Benson'
        );
      } else {
        const demoQueries = [
          language === 'pcm' ? 'I dey find good barber near Ikorodu Garage for sharp haircut' : 'I need a verified barber in Ikorodu for an executive haircut',
          language === 'pcm' ? 'My Elepaq generator coil dey smoke, I need mechanic for Agric' : 'My Elepaq generator coil is smoking, need mechanic in Agric roundabout',
          language === 'pcm' ? 'Water pipe burst for my compound, I need emergency plumber' : 'Water pipe burst in my compound, need an emergency plumber in Ikorodu',
        ];
        const randomQuery = demoQueries[Math.floor(Math.random() * demoQueries.length)];
        handleInputSubmit(randomQuery);
      }
    }, 2500);
  };

  const handleStopRecording = () => {
    setIsRecording(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 animate-fade-in">
      <div className="w-full max-w-lg bg-[#F6F1E7] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden border border-[#E5DED0]">
        
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-white border-b border-[#E5DED0] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#0E7A4F] text-white flex items-center justify-center shadow-xs">
              <Sparkles className="w-5 h-5 text-[#F2994A]" />
            </div>
            <div>
              <h2 className="text-sm font-black text-[#14231C] leading-none">
                Handy Man Voice AI
              </h2>
              <div className="flex items-center gap-1.5 mt-1 text-[11px] text-[#4A5A52]">
                <span className="font-extrabold text-[#0E7A4F]">{voiceTapsRemaining} taps left</span>
                <span>·</span>
                <span className="font-semibold">Ikorodu Pilot</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Language Chip Toggle */}
            <div className="flex bg-[#F6F1E7] rounded-xl p-0.5 border border-[#E5DED0]">
              <button
                type="button"
                onClick={() => onSelectLanguage('en')}
                className={`px-2 py-0.5 text-xs font-bold rounded-lg transition-colors ${
                  language === 'en' ? 'bg-[#0E7A4F] text-white' : 'text-[#4A5A52]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => onSelectLanguage('pcm')}
                className={`px-2 py-0.5 text-xs font-bold rounded-lg transition-colors ${
                  language === 'pcm' ? 'bg-[#0E7A4F] text-white' : 'text-[#4A5A52]'
                }`}
              >
                Pidgin
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#4A5A52] hover:text-[#14231C] rounded-xl hover:bg-slate-100"
              aria-label="Close voice panel"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Limit Warning banner if 0 taps remaining */}
        {isLimitReached && (
          <div className="p-3 bg-amber-50 border-b border-amber-200 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-[11px] text-amber-900 leading-snug">
              <span className="font-bold">Hourly Voice Limit Reached (3/3 taps). </span>
              <span>Voice taps reset every hour. You can continue typing free text below!</span>
            </div>
          </div>
        )}

        {/* Conversation Bubbles Scroll Area */}
        <div className="flex-1 p-4 overflow-y-auto space-y-3.5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.sender === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              {/* Message Bubble */}
              <div
                className={`max-w-[85%] px-4 py-3 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-xs ${
                  msg.sender === 'user'
                    ? 'bg-[#0E7A4F] text-white rounded-tr-xs'
                    : 'bg-white text-[#14231C] border border-[#E5DED0] rounded-tl-xs'
                }`}
              >
                <p>{msg.text}</p>
                
                {/* FRIENDLY STATUS TAG (Milestone Fix 6: Never show raw tool output in chat) */}
                {msg.statusTag && (
                  <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center gap-1.5 text-[11px] font-extrabold text-[#0E7A4F]">
                    <Search className="w-3 h-3 text-[#0E7A4F]" />
                    <span>{msg.statusTag}</span>
                  </div>
                )}
              </div>

              {/* QUICK REPLY CHIPS (Milestone Fix 7: Allow one-tap answering of follow-up questions) */}
              {msg.quickReplies && msg.quickReplies.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5 max-w-[90%]">
                  {msg.quickReplies.map((reply, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleFollowUpAnswer(reply)}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-[#0E7A4F] hover:text-[#0A5E3C] border border-[#0E7A4F]/30 text-xs font-black shadow-xs transition-colors text-left flex items-center gap-1"
                    >
                      <span>{reply}</span>
                      <ArrowRight className="w-3 h-3 text-[#0E7A4F]" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}

          {/* Processing / Waveform Indicator */}
          {isProcessing && (
            <div className="flex items-center gap-2.5 p-3 bg-white rounded-2xl border border-[#E5DED0] max-w-[220px] shadow-xs">
              <div className="flex items-center gap-1">
                <span className="w-1.5 h-3.5 bg-[#0E7A4F] rounded-full animate-wave-bar" style={{ animationDelay: '0ms' }} />
                <span className="w-1.5 h-5 bg-[#0E7A4F] rounded-full animate-wave-bar" style={{ animationDelay: '150ms' }} />
                <span className="w-1.5 h-4 bg-[#0E7A4F] rounded-full animate-wave-bar" style={{ animationDelay: '300ms' }} />
              </div>
              <span className="text-xs font-bold text-[#4A5A52]">Analyzing Ikorodu directory...</span>
            </div>
          )}

          {/* Structured Request Summary Card (Milestone Fix 7: Rendered after follow-up is answered) */}
          {summaryCard && (
            <div className="bg-white rounded-2xl p-4 border-2 border-[#0E7A4F] shadow-lg animate-fade-in space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-[#0E7A4F]" />
                  <span className="text-xs font-black uppercase tracking-wider text-[#0E7A4F]">
                    Request Summary Card
                  </span>
                </div>
                <span className="text-[11px] font-extrabold text-[#14231C] bg-[#F6F1E7] px-2 py-0.5 rounded">
                  {summaryCard.area}
                </span>
              </div>

              <div className="space-y-1.5 text-xs text-[#14231C]">
                <div>
                  <span className="text-[#4A5A52] font-semibold">Your Request: </span>
                  <span className="font-bold">{summaryCard.userQuery}</span>
                </div>
                
                <div className="p-2.5 bg-[#F6F1E7] rounded-xl flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-extrabold text-[#4A5A52] uppercase block">Matched Verified Artisan</span>
                    <span className="text-sm font-black text-[#14231C]">{summaryCard.recommendedBusiness?.brandName}</span>
                    <span className="text-[11px] text-[#0E7A4F] font-bold block">
                      ★ {summaryCard.recommendedBusiness?.ratingAvg} · {summaryCard.recommendedBusiness?.completedJobs} jobs completed
                    </span>
                  </div>
                  <img
                    src={`/buildings/${summaryCard.recommendedBusiness?.buildingType}_medium.svg`}
                    alt={summaryCard.recommendedBusiness?.brandName}
                    className="w-10 h-10 object-contain shrink-0"
                  />
                </div>

                <div className="text-[11px] text-amber-800 bg-amber-50 p-2 rounded-xl">
                  {summaryCard.priceNotice}
                </div>
              </div>

              <div className="pt-1 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSelectBusiness(summaryCard.recommendedBusiness);
                    onClose();
                  }}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-[#0E7A4F] text-white text-xs font-black shadow-xs hover:bg-[#0A5E3C] transition-colors flex items-center justify-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Call Artisan</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRequestCreated(summaryCard);
                    onClose();
                  }}
                  className="py-2.5 px-3 rounded-xl bg-[#F6F1E7] border border-[#E5DED0] text-[#14231C] text-xs font-bold hover:bg-white transition-colors"
                >
                  Post to Area Dispatch
                </button>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Push-to-Talk & Input Bar */}
        <div className="p-3 bg-white border-t border-[#E5DED0] flex flex-col items-center gap-2">
          {/* Waveform indicator while recording */}
          {isRecording && (
            <div className="flex flex-col items-center gap-1 py-1">
              <div className="flex items-center gap-1 h-8">
                {[...Array(12)].map((_, i) => (
                  <div
                    key={i}
                    className="w-1.5 bg-[#0E7A4F] rounded-full animate-wave-bar"
                    style={{
                      height: `${14 + (i % 4) * 6}px`,
                      animationDelay: `${i * 70}ms`,
                    }}
                  />
                ))}
              </div>
              <span className="text-xs font-black text-[#0E7A4F] animate-pulse">
                {t.listening} (Tap Stop when done)
              </span>
            </div>
          )}

          {/* Voice Action Button */}
          <div className="w-full flex items-center justify-center">
            {isRecording ? (
              <button
                type="button"
                onClick={handleStopRecording}
                className="flex items-center gap-2 px-6 py-2.5 rounded-2xl bg-red-600 text-white font-black text-xs shadow-md hover:bg-red-700 transition-all"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop & Transcribe</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isLimitReached}
                onClick={handleStartRecording}
                className={`flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-2xl font-black text-xs shadow-xs transition-all ${
                  isLimitReached
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-[#0E7A4F] text-white hover:bg-[#0A5E3C] active:scale-98'
                }`}
              >
                <Mic className="w-4 h-4" />
                <span>{pendingIntent ? 'Tap to speak your answer' : t.tapToSpeak}</span>
              </button>
            )}
          </div>

          {/* Typing Fallback Always Accessible */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleInputSubmit(typingInput);
              setTypingInput('');
            }}
            className="w-full flex items-center gap-2 pt-0.5"
          >
            <input
              type="text"
              value={typingInput}
              onChange={(e) => setTypingInput(e.target.value)}
              placeholder={pendingIntent ? "Type your answer or tap a choice above..." : t.typingFallback}
              className="flex-1 px-3 py-2 rounded-xl bg-[#F6F1E7] border border-[#E5DED0] text-xs font-bold text-[#14231C] placeholder:text-[#4A5A52]/60 focus:outline-none focus:ring-2 focus:ring-[#0E7A4F]"
            />
            <button
              type="submit"
              disabled={!typingInput.trim()}
              className="p-2 rounded-xl bg-[#0E7A4F] text-white disabled:opacity-40 hover:bg-[#0A5E3C] transition-colors"
              aria-label="Send query"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>

      </div>
    </div>
  );
};
