import React, { useState } from 'react';
import { ChatMessage, Business } from '../types';
import { formatNaira } from '../utils/rules';
import { 
  Send, 
  Sparkles, 
  CheckCircle2, 
  ArrowRight, 
  ShieldCheck, 
  Phone,
  MessageSquare
} from 'lucide-react';

interface ChatViewProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  onAcceptQuote: (messageId: string) => void;
  onInitiateCall: () => void;
  recipientBusiness: Business | null;
}

export const ChatView: React.FC<ChatViewProps> = ({
  messages,
  onSendMessage,
  onAcceptQuote,
  onInitiateCall,
  recipientBusiness,
}) => {
  const [inputText, setInputText] = useState<string>('');

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    onSendMessage(inputText);
    setInputText('');
  };

  const businessName = recipientBusiness?.brandName || '[Sample] Jerry\'s Royal Cuts & Barbershop';

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col h-[calc(100vh-145px)] pb-16 bg-[#F6F1E7]">
      {/* Chat Header */}
      <div className="px-4 py-3 bg-white border-b border-[#E5DED0] flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#F6F1E7] border border-[#E5DED0] flex items-center justify-center p-1">
            <MessageSquare className="w-5 h-5 text-[#0E7A4F]" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-[#14231C] leading-snug">
              {businessName}
            </h3>
            <div className="flex items-center gap-1 text-[11px] text-[#4A5A52]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0E7A4F]" />
              <span>Private Chat · AI Relays Enabled</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onInitiateCall}
          className="p-2.5 rounded-xl bg-[#0E7A4F] text-white hover:bg-[#0A5E3C] shadow-xs flex items-center gap-1 text-xs font-bold"
          aria-label="Call business directly"
        >
          <Phone className="w-3.5 h-3.5" />
          <span>Call</span>
        </button>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
        {/* Top Info Banner */}
        <div className="p-3 bg-white/80 rounded-2xl border border-[#E5DED0] text-center text-xs text-[#4A5A52]">
          Messages are private. Handy Man AI can relay messages when the artisan is busy cutting hair or servicing engines.
        </div>

        {messages.map((msg) => {
          const isUser = msg.senderId === 'cust-current';
          const isAiRelay = msg.kind === 'ai_relay';
          const isQuote = msg.kind === 'quote';

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
            >
              {/* Message Header Tag (e.g. "Sent by AI for Jerry") */}
              {isAiRelay && msg.relayFor && (
                <div className="flex items-center gap-1 text-[11px] font-extrabold text-[#0E7A4F] mb-1 pl-1">
                  <Sparkles className="w-3 h-3 text-[#F2994A]" />
                  <span>{msg.relayFor}</span>
                </div>
              )}

              {/* Quote Card (Section 5.7: Support quote cards the other person can accept with one tap) */}
              {isQuote && msg.quoteData ? (
                <div className="w-full max-w-xs bg-white rounded-2xl p-4 border-2 border-[#0E7A4F]/40 shadow-sm space-y-2">
                  <div className="flex items-center justify-between text-xs pb-1.5 border-b border-slate-100">
                    <span className="font-extrabold uppercase text-[#0E7A4F]">Artisan Quote</span>
                    <span className="font-black text-[#14231C]">
                      {formatNaira(msg.quoteData.quoteAmountNaira)}
                    </span>
                  </div>
                  <h5 className="text-sm font-bold text-[#14231C]">
                    {msg.quoteData.serviceName}
                  </h5>
                  <p className="text-xs text-[#4A5A52]">{msg.body}</p>

                  <div className="pt-2">
                    {msg.quoteData.accepted ? (
                      <div className="w-full py-2 bg-emerald-50 text-[#0E7A4F] rounded-xl text-center text-xs font-bold flex items-center justify-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Quote Accepted</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onAcceptQuote(msg.id)}
                        className="w-full py-2.5 rounded-xl bg-[#0E7A4F] text-white text-xs font-extrabold hover:bg-[#0A5E3C] shadow-xs transition-colors"
                      >
                        Accept Quote (1 Tap)
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                /* Regular Text or AI Relay Bubble */
                <div
                  className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-xs ${
                    isUser
                      ? 'bg-[#0E7A4F] text-white rounded-tr-xs'
                      : isAiRelay
                      ? 'bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-tl-xs'
                      : 'bg-white text-[#14231C] border border-[#E5DED0] rounded-tl-xs'
                  }`}
                >
                  <p>{msg.body}</p>
                  <span
                    className={`block text-[10px] mt-1 text-right ${
                      isUser ? 'text-white/70' : 'text-[#4A5A52]'
                    }`}
                  >
                    {msg.createdAt}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={handleSend}
        className="p-3 bg-white border-t border-[#E5DED0] flex items-center gap-2"
      >
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Type message or ask AI to relay..."
          className="flex-1 px-4 py-2.5 rounded-xl bg-[#F6F1E7] border border-[#E5DED0] text-xs sm:text-sm text-[#14231C] placeholder:text-[#4A5A52]/60 focus:outline-none focus:ring-2 focus:ring-[#0E7A4F]"
        />
        <button
          type="submit"
          disabled={!inputText.trim()}
          className="p-2.5 rounded-xl bg-[#0E7A4F] text-white disabled:opacity-40 hover:bg-[#0A5E3C] transition-colors shadow-xs"
          aria-label="Send message"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
