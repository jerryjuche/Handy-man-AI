import React from 'react';
import { 
  X, 
  Map, 
  Sparkles, 
  Store, 
  Phone, 
  MessageSquare, 
  Calendar, 
  User, 
  ShieldCheck, 
  Layers, 
  FileCheck, 
  AlertTriangle,
  ShoppingBag,
  ExternalLink,
  ChevronRight
} from 'lucide-react';

export interface ScreenIndexModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (screenKey: string) => void;
}

interface ScreenItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'Core Flow' | 'Artisan Experience' | 'Platform & Safety';
  icon: React.ReactNode;
  badge?: string;
  actionText: string;
}

export const ScreenIndexModal: React.FC<ScreenIndexModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
}) => {
  if (!isOpen) return null;

  const screens: ScreenItem[] = [
    {
      id: 'map',
      title: '1. Live MapLibre 3D Map',
      subtitle: 'OpenFreeMap vector tiles, area labels only (no street/POI clutter), 10 distinct building silhouettes, zoom collision avoidance.',
      category: 'Core Flow',
      icon: <Map className="w-5 h-5 text-[#0E7A4F]" />,
      badge: 'Active Map',
      actionText: 'Open Map',
    },
    {
      id: 'business_sheet',
      title: '2. Business Detail Sheet',
      subtitle: 'Verified badge, 5/5 jobs progress capped, quote-based services only, stock catalogue in ₦, private Call & Chat buttons.',
      category: 'Core Flow',
      icon: <Store className="w-5 h-5 text-blue-600" />,
      badge: 'Artisan Sheet',
      actionText: 'View Jerry\'s Cuts',
    },
    {
      id: 'voice_ai',
      title: '3. Voice AI Assistant',
      subtitle: 'Push-to-Talk, Pidgin/English toggle, 3 taps/hr counter, asks 1 clarifying follow-up question before matching, Request Summary Card.',
      category: 'Core Flow',
      icon: <Sparkles className="w-5 h-5 text-[#F2994A]" />,
      badge: 'Voice First',
      actionText: 'Launch Voice AI',
    },
    {
      id: 'calling_modal',
      title: '4. Direct Calling Modal',
      subtitle: 'Private simulated call between customer & provider without revealing phone numbers, real-time post-call AI notes & dispatch cascade.',
      category: 'Core Flow',
      icon: <Phone className="w-5 h-5 text-emerald-600" />,
      badge: 'Private Voice',
      actionText: 'Simulate Call',
    },
    {
      id: 'chats',
      title: '5. Artisan Private Chat',
      subtitle: 'In-app chat with AI relay assistant when artisan is busy, plus 1-tap quote cards that can be accepted immediately.',
      category: 'Core Flow',
      icon: <MessageSquare className="w-5 h-5 text-purple-600" />,
      badge: '1-Tap Quotes',
      actionText: 'Open Chats',
    },
    {
      id: 'bookings',
      title: '6. Bookings & Orders Hub',
      subtitle: 'Lifecycle stages: requested, quote, booked, arrived, completed; order status tracker, and post-service rating modal.',
      category: 'Core Flow',
      icon: <Calendar className="w-5 h-5 text-amber-600" />,
      badge: 'Lifecycle',
      actionText: 'View Bookings',
    },
    {
      id: 'provider_studio',
      title: '7. Provider Studio (Jerry\'s Cuts)',
      subtitle: 'Big Available/Busy/Offline switch, 2-minute incoming customer cascade countdown, private AI advice cards, voice catalogue editor.',
      category: 'Artisan Experience',
      icon: <Store className="w-5 h-5 text-[#0E7A4F]" />,
      badge: 'Provider Role',
      actionText: 'Open Studio',
    },
    {
      id: 'registration_wizard',
      title: '8. Artisan Registration Wizard',
      subtitle: 'Multi-step onboarding: brand name, shop vs mobile seller mode, category picker (capped at 2), KYC area verification.',
      category: 'Artisan Experience',
      icon: <FileCheck className="w-5 h-5 text-indigo-600" />,
      badge: 'Onboarding',
      actionText: 'Start Registration',
    },
    {
      id: 'profile',
      title: '9. Customer Account & Settings',
      subtitle: 'Customer profile, language switcher (English/Pidgin), notification feed, and Ikorodu pilot area information.',
      category: 'Artisan Experience',
      icon: <User className="w-5 h-5 text-slate-700" />,
      badge: 'Settings',
      actionText: 'Open Account',
    },
    {
      id: 'admin',
      title: '10. Admin & Moderation Panel (/admin)',
      subtitle: 'Pilot operations dashboard: review reported artisans, approve verifications, audit blocked users, review dispatch logs.',
      category: 'Platform & Safety',
      icon: <ShieldCheck className="w-5 h-5 text-red-600" />,
      badge: 'Operations',
      actionText: 'Open Admin',
    },
    {
      id: 'coverage_check',
      title: '11. Dev OSM Coverage Inspector',
      subtitle: 'Ikorodu area OSM building footprint density, road connectivity metrics, and pilot boundary sanity checks.',
      category: 'Platform & Safety',
      icon: <Layers className="w-5 h-5 text-teal-600" />,
      badge: 'GIS Tools',
      actionText: 'Inspect Coverage',
    },
    {
      id: 'product_modal',
      title: '12. Shop Product Order Modal',
      subtitle: 'Instant ordering modal for physical goods (clippers, medicines, engine oil, snacks) with pickup or dispatch.',
      category: 'Platform & Safety',
      icon: <ShoppingBag className="w-5 h-5 text-blue-500" />,
      badge: 'Commerce',
      actionText: 'Order Product',
    },
    {
      id: 'report_modal',
      title: '13. Safety Report & Block Modal',
      subtitle: 'Complaint modal with categorized reasons (overcharging, no-show, harassment) and instant artisan blocking.',
      category: 'Platform & Safety',
      icon: <AlertTriangle className="w-5 h-5 text-amber-600" />,
      badge: 'Safety',
      actionText: 'Test Report',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-6 animate-fade-in">
      <div className="w-full max-w-3xl bg-[#F6F1E7] rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden border border-[#E5DED0]">
        
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-[#E5DED0] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#0E7A4F] text-white flex items-center justify-center font-black shadow-xs">
              HM
            </div>
            <div>
              <h2 className="text-base font-black text-[#14231C] leading-none">
                Screen Index & Architecture Map
              </h2>
              <p className="text-xs text-[#4A5A52] mt-1 font-semibold">
                Milestone 1 Implementation · 13 Completed Screens & Subsystems
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#4A5A52] hover:text-[#14231C] rounded-xl hover:bg-slate-100 transition-colors"
            aria-label="Close Screen Index"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Subheader info pill */}
        <div className="px-6 py-2.5 bg-emerald-50 border-b border-emerald-100 flex items-center justify-between text-xs text-emerald-900">
          <span className="font-bold">Pilot Area: Ikorodu, Lagos (All other cities Coming Soon)</span>
          <span className="font-extrabold text-[#0E7A4F]">MapLibre GL + OpenFreeMap</span>
        </div>

        {/* Screens Grid */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {screens.map((screen) => (
            <div
              key={screen.id}
              onClick={() => {
                onNavigate(screen.id);
                onClose();
              }}
              className="p-4 bg-white rounded-2xl border border-[#E5DED0] hover:border-[#0E7A4F] hover:shadow-md cursor-pointer transition-all duration-200 flex items-center justify-between gap-4 group"
            >
              <div className="flex items-start gap-3.5 flex-1">
                <div className="w-10 h-10 rounded-2xl bg-[#F6F1E7] border border-[#E5DED0] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  {screen.icon}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black text-[#14231C] group-hover:text-[#0E7A4F] transition-colors">
                      {screen.title}
                    </h3>
                    {screen.badge && (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#F6F1E7] text-[#4A5A52] border border-[#E5DED0]">
                        {screen.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#4A5A52] mt-1 leading-relaxed">
                    {screen.subtitle}
                  </p>
                </div>
              </div>

              <div className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F6F1E7] group-hover:bg-[#0E7A4F] text-[#14231C] group-hover:text-white font-bold text-xs transition-colors">
                <span>{screen.actionText}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-white border-t border-[#E5DED0] flex items-center justify-between text-xs text-[#4A5A52]">
          <span>Tap any screen above to jump directly into it</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-[#14231C] text-white font-extrabold text-xs"
          >
            Close Index
          </button>
        </div>

      </div>
    </div>
  );
};
