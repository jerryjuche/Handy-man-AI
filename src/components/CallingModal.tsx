import React, { useState, useEffect } from 'react';
import { Business, CallSession, Booking } from '../types';
import { 
  Phone, 
  PhoneOff, 
  Mic, 
  MicOff, 
  Sparkles, 
  CheckCircle2, 
  X, 
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Volume2
} from 'lucide-react';

interface CallingModalProps {
  business: Business;
  onClose: () => void;
  onBookingCreated: (booking: Booking) => void;
  onSuggestNextProvider: (currentBusinessId: string) => void;
}

export const CallingModal: React.FC<CallingModalProps> = ({
  business,
  onClose,
  onBookingCreated,
  onSuggestNextProvider,
}) => {
  const [callState, setCallState] = useState<'ringing' | 'connected' | 'ended'>('ringing');
  const [callSeconds, setCallSeconds] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [customerConfirmed, setCustomerConfirmed] = useState<boolean>(false);
  const [providerConfirmed, setProviderConfirmed] = useState<boolean>(false);
  const [bookingCreated, setBookingCreated] = useState<boolean>(false);

  // Play audio chime simulation when call connects
  const playConnectChime = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.25); // A5
      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.45);
    } catch {
      // AudioContext not allowed or not supported
    }
  };

  // Ringing to connected transition
  useEffect(() => {
    if (callState === 'ringing') {
      const timer = setTimeout(() => {
        setCallState('connected');
        playConnectChime();
      }, 2400);
      return () => clearTimeout(timer);
    }
  }, [callState]);

  // Call duration timer
  useEffect(() => {
    let interval: any;
    if (callState === 'connected') {
      interval = setInterval(() => {
        setCallSeconds((s) => s + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [callState]);

  const formatCallTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleEndCall = () => {
    setCallState('ended');
  };

  // Mocked AI structured summary generated post-call
  const aiSummary = {
    agreedService: business.services[0]?.name || 'On-site Inspection and Service',
    priceNote: '₦4,500 estimate discussed (final after inspection)',
    dateTime: 'Tomorrow at 10:00 AM',
    area: `${business.publicAreaName}, Ikorodu`,
    openQuestions: 'Confirm gate code upon arrival',
    suggestedNextStep: 'Lock booking with mutual confirmation below',
  };

  // Check mutual confirmation to create booking
  useEffect(() => {
    if (customerConfirmed && providerConfirmed && !bookingCreated) {
      setBookingCreated(true);
      const newBooking: Booking = {
        id: `bk-${Date.now()}`,
        customerId: 'cust-current',
        customerName: '[Customer] Max',
        businessId: business.id,
        businessName: business.brandName,
        serviceName: aiSummary.agreedService,
        scheduledAt: aiSummary.dateTime,
        stage: 'booked',
        quoteAmountNaira: 4500,
        notes: `Call agreed terms: ${aiSummary.openQuestions}`,
        createdAt: new Date().toISOString(),
      };
      onBookingCreated(newBooking);
      setTimeout(() => {
        onClose();
      }, 1500);
    }
  }, [customerConfirmed, providerConfirmed, bookingCreated, business, aiSummary, onBookingCreated, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-[#F6F1E7] rounded-3xl shadow-2xl overflow-hidden border border-[#E5DED0]">
        
        {/* RINGING / IN-CALL VIEW */}
        {callState !== 'ended' ? (
          <div className="p-6 flex flex-col items-center justify-between min-h-[480px] bg-gradient-to-b from-white to-[#F6F1E7]">
            {/* Top Privacy Notice */}
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-[#0E7A4F] text-xs font-bold border border-emerald-200">
              <ShieldCheck className="w-4 h-4" />
              <span>Private In-App Call · Phone Hidden</span>
            </div>

            {/* In-Call AI Notification Banner (Hard requirement) */}
            {callState === 'connected' && (
              <div className="w-full mt-3 p-2.5 rounded-2xl bg-[#0E7A4F]/10 border border-[#0E7A4F]/20 flex items-center justify-center gap-2 text-xs font-extrabold text-[#0E7A4F] animate-fade-in">
                <Sparkles className="w-4 h-4 animate-spin-slow" />
                <span>This call is summarised by AI</span>
              </div>
            )}

            {/* Callee Identity (Name Only, NEVER Phone Numbers) */}
            <div className="my-auto flex flex-col items-center text-center space-y-3">
              <div className="relative">
                <div className="w-24 h-24 rounded-full bg-white p-2 shadow-xl border-2 border-[#0E7A4F]/30 flex items-center justify-center">
                  <img
                    src={`/buildings/${business.buildingType}_medium.svg`}
                    alt={business.brandName}
                    className="w-18 h-18 object-contain"
                  />
                </div>
                {callState === 'ringing' && (
                  <span className="absolute inset-0 rounded-full border-4 border-[#0E7A4F] animate-ping opacity-30" />
                )}
              </div>

              <div>
                <h3 className="text-lg font-black text-[#14231C]">
                  {business.brandName}
                </h3>
                <p className="text-xs font-bold text-[#4A5A52] mt-0.5">
                  {business.publicAreaName}, Ikorodu
                </p>
                <div className="mt-2 text-xs font-extrabold text-[#0E7A4F]">
                  {callState === 'ringing' ? 'Ringing provider...' : `Call in progress · ${formatCallTime(callSeconds)}`}
                </div>
              </div>
            </div>

            {/* Call Controls */}
            <div className="w-full flex items-center justify-center gap-6 pt-4">
              <button
                type="button"
                onClick={() => setIsMuted(!isMuted)}
                className={`p-4 rounded-full border transition-all ${
                  isMuted
                    ? 'bg-amber-100 text-amber-800 border-amber-300'
                    : 'bg-white text-[#14231C] border-[#E5DED0] hover:bg-slate-50'
                }`}
                aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
              >
                {isMuted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
              </button>

              {/* End Call Button */}
              <button
                type="button"
                onClick={handleEndCall}
                className="p-5 rounded-full bg-red-600 text-white shadow-xl hover:bg-red-700 active:scale-95 transition-all"
                aria-label="End call"
              >
                <PhoneOff className="w-7 h-7" />
              </button>
            </div>
          </div>
        ) : (
          /* POST-CALL AI SUMMARY & CONFIRMATION SCREEN */
          <div className="p-5 space-y-4 bg-white max-h-[85vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[#E5DED0]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#0E7A4F] text-white flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-[#14231C] text-sm">Post-Call AI Summary</h3>
                  <p className="text-[11px] text-[#4A5A52]">Audio deleted · Text preserved</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-[#4A5A52] hover:text-[#14231C] rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Structured Summary Card (Section 5.3 & 5.6) */}
            <div className="p-4 bg-[#F6F1E7] rounded-2xl border border-[#E5DED0] space-y-2.5 text-xs text-[#14231C]">
              <div>
                <span className="text-[#4A5A52] font-semibold block">Agreed Service:</span>
                <span className="font-extrabold text-sm text-[#0E7A4F]">{aiSummary.agreedService}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[#4A5A52] font-semibold block">Discussed Price:</span>
                  <span className="font-bold">{aiSummary.priceNote}</span>
                </div>
                <div>
                  <span className="text-[#4A5A52] font-semibold block">Date & Time:</span>
                  <span className="font-bold">{aiSummary.dateTime}</span>
                </div>
              </div>
              <div>
                <span className="text-[#4A5A52] font-semibold block">Location:</span>
                <span className="font-medium">{aiSummary.area}</span>
              </div>
              <div>
                <span className="text-[#4A5A52] font-semibold block">Notes & Open Questions:</span>
                <span className="font-medium">{aiSummary.openQuestions}</span>
              </div>
            </div>

            {/* Mutual Confirmation Requirement (Section 5.3 & Acceptance Checks: Booking created ONLY when both confirm) */}
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
              <span className="text-xs font-bold text-[#14231C] block">
                Mutual Booking Confirmation:
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCustomerConfirmed(!customerConfirmed)}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    customerConfirmed
                      ? 'bg-[#0E7A4F] text-white border-[#0E7A4F]'
                      : 'bg-white text-[#14231C] border-[#E5DED0]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{customerConfirmed ? 'Customer: Confirmed' : 'Confirm as Customer'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setProviderConfirmed(!providerConfirmed)}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    providerConfirmed
                      ? 'bg-[#0E7A4F] text-white border-[#0E7A4F]'
                      : 'bg-white text-[#14231C] border-[#E5DED0]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{providerConfirmed ? 'Provider: Confirmed' : 'Confirm as Provider'}</span>
                </button>
              </div>

              {bookingCreated ? (
                <div className="p-2.5 rounded-xl bg-emerald-50 text-[#0E7A4F] text-xs font-extrabold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Booking successfully created and synced to Bookings panel!</span>
                </div>
              ) : (
                <p className="text-[11px] text-[#4A5A52]">
                  Per safety rules, booking is created only when both tap Confirm.
                </p>
              )}
            </div>

            {/* Fallback Option if Call Went Badly (Section 5.3) */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  onSuggestNextProvider(business.id);
                  onClose();
                }}
                className="text-xs font-bold text-amber-700 hover:text-amber-900 flex items-center gap-1"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>Call went badly? Suggest next provider</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[#0E7A4F] text-white text-xs font-extrabold hover:bg-[#0A5E3C]"
              >
                Done
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
