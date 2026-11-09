import React from 'react';
import { Button } from '../../shared/ui/Button';
import { 
  ShieldCheck, 
  MapPin, 
  Mic, 
  Sparkles, 
  CheckCircle2, 
  ChevronRight, 
  Store, 
  Users, 
  Lock
} from 'lucide-react';

interface LandingPageProps {
  onExploreMap: () => void;
  onOpenAuth: (initialMode?: 'login' | 'register') => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onExploreMap,
  onOpenAuth,
}) => {
  return (
    <div className="min-h-screen bg-[#F6F1E7] text-[#14231C] font-['Nunito',sans-serif] flex flex-col justify-between">
      {/* Top Bar */}
      <header className="px-4 py-3 bg-white/90 backdrop-blur-md border-b border-[#E5DED0] sticky top-0 z-20 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#0E7A4F] text-white flex items-center justify-center font-black text-sm shadow-xs">
            HM
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-base font-black tracking-tight text-[#14231C]">Handy Man</span>
            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#0E7A4F]/10 text-[#0E7A4F] border border-[#0E7A4F]/20">
              Ikorodu Pilot
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onOpenAuth('login')}
          >
            Log In
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => onOpenAuth('register')}
          >
            Sign Up
          </Button>
        </div>
      </header>

      {/* Hero Section */}
      <main className="max-w-2xl mx-auto px-4 py-8 space-y-8 flex-1">
        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAF8F5] border border-[#E5DED0] text-xs font-bold text-[#0E7A4F]">
            <MapPin className="w-3.5 h-3.5" />
            <span>Serving Ikorodu, Lagos Neighbourhoods</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-black text-[#14231C] tracking-tight leading-tight">
            Find Trusted Artisans & Fresh Goods in Your Neighborhood.
          </h1>

          <p className="text-sm text-[#4A5A52] max-w-lg mx-auto leading-relaxed">
            Connect with verified barbers, mechanics, produce sellers, and electricians in Ikorodu. Speak or type your request in <strong>English</strong> or <strong>Nigerian Pidgin</strong>.
          </p>

          {/* Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              fullWidth
              size="lg"
              variant="primary"
              icon={<Store className="w-5 h-5" />}
              onClick={onExploreMap}
              className="sm:w-auto px-6"
            >
              Explore Ikorodu Map
            </Button>
            <Button
              fullWidth
              size="lg"
              variant="secondary"
              icon={<Mic className="w-5 h-5 text-[#0E7A4F]" />}
              onClick={() => onOpenAuth('register')}
              className="sm:w-auto px-6"
            >
              Join as Artisan / Seller
            </Button>
          </div>
        </div>

        {/* 3 Core Trust Pillars */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4">
          <div className="bg-white p-4 rounded-2xl border border-[#E5DED0] shadow-xs space-y-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#0E7A4F] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-black text-[#14231C]">Strict Verification</h3>
            <p className="text-xs text-[#4A5A52] leading-relaxed">
              Providers must complete 5 jobs with a 4.0+ rating and zero open reports to earn the verified badge.
            </p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-[#E5DED0] shadow-xs space-y-2">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-[#F2994A] flex items-center justify-center">
              <Mic className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-black text-[#14231C]">Voice in Pidgin & English</h3>
            <p className="text-xs text-[#4A5A52] leading-relaxed">
              Push-to-talk in natural Nigerian Pidgin or English. Our AI accurately understands local requests.
            </p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-[#E5DED0] shadow-xs space-y-2">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-black text-[#14231C]">Privacy Protected</h3>
            <p className="text-xs text-[#4A5A52] leading-relaxed">
              Direct phone numbers are never exposed to clients. Calls and chats route securely within the platform.
            </p>
          </div>
        </div>

        {/* How It Works */}
        <div className="bg-white rounded-3xl p-6 border border-[#E5DED0] shadow-xs space-y-4">
          <h2 className="text-sm font-black uppercase tracking-wider text-[#14231C] text-center">
            How Handy Man Works
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#0E7A4F] text-white flex items-center justify-center font-black shrink-0 text-xs">
                1
              </span>
              <div>
                <h4 className="font-bold text-[#14231C]">Speak or Search</h4>
                <p className="text-[#4A5A52] mt-0.5">
                  Say "I need fresh bitter leaf" or "plumber to fix leaking pipe".
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#0E7A4F] text-white flex items-center justify-center font-black shrink-0 text-xs">
                2
              </span>
              <div>
                <h4 className="font-bold text-[#14231C]">Get Fair Quotes</h4>
                <p className="text-[#4A5A52] mt-0.5">
                  Review transparent quotes from verified neighbors before booking.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#0E7A4F] text-white flex items-center justify-center font-black shrink-0 text-xs">
                3
              </span>
              <div>
                <h4 className="font-bold text-[#14231C]">Job Done & Rated</h4>
                <p className="text-[#4A5A52] mt-0.5">
                  Confirm completion and leave a verified rating for Ikorodu.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Pilot Areas */}
        <div className="p-4 bg-[#FAF8F5] rounded-2xl border border-[#E5DED0] text-center space-y-2">
          <h3 className="text-xs font-black uppercase tracking-wider text-[#4A5A52]">
            Active Pilot Neighborhoods in Ikorodu
          </h3>
          <p className="text-xs font-semibold text-[#14231C]">
            Ikorodu Garage · Benson · Agric Roundabout · Sabo Market · Ebute Jetty · Grammar School · Ogolonto · Ayangburen
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-4 border-t border-[#E5DED0] bg-white text-center text-xs text-[#4A5A52]">
        Handy Man Lagos · Ikorodu Pilot Edition · Built for local trust
      </footer>
    </div>
  );
};
