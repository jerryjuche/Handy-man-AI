/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Business, 
  Booking, 
  Order, 
  ChatMessage, 
  LanguageCode, 
  ProductItem, 
  ServiceItem, 
  AISuggestionCard, 
  ReportItem, 
  NotificationItem,
  BookingStage,
  BusinessStatus
} from './types';
import { 
  SEEDED_BUSINESSES, 
  SEEDED_BOOKINGS, 
  SEEDED_ORDERS, 
  SEEDED_CHATS, 
  SEEDED_AI_SUGGESTIONS, 
  SEEDED_REPORTS, 
  SEEDED_NOTIFICATIONS 
} from './data/seedData';
import { getTranslation } from './i18n/strings';
const CartoonMap = React.lazy(() =>
  import('./components/CartoonMap').then((m) => ({ default: m.CartoonMap }))
);
const LiveConversationModal = React.lazy(() =>
  import('./features/voice/LiveConversationModal').then((m) => ({ default: m.LiveConversationModal }))
);
import { LandingPage } from './features/landing/LandingPage';
import { AuthModal } from './features/auth/AuthModal';
import { OnboardingModal } from './features/onboarding/OnboardingModal';
import { BusinessDetailSheet } from './components/BusinessDetailSheet';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CallingModal } from './components/CallingModal';
import { BookingsView } from './components/BookingsView';
import { ChatView } from './components/ChatView';
import { ProviderStudio } from './components/ProviderStudio';
import { AccountView } from './components/AccountView';
import { RegistrationWizard } from './components/RegistrationWizard';
import { AdminPanel } from './components/AdminPanel';
import { DevCoverageModal } from './components/DevCoverageModal';
import { ReportModal } from './components/ReportModal';
import { ScreenIndexModal } from './components/ScreenIndexModal';
import { 
  Map, 
  Calendar, 
  MessageSquare, 
  User, 
  Mic, 
  X,
  CheckCircle2,
  ChevronDown,
  Globe,
  Grid
} from 'lucide-react';

export default function App() {
  // Global State
  const [language, setLanguage] = useState<LanguageCode>('en');
  const t = getTranslation(language);

  // User Authentication State
  const [currentUser, setCurrentUser] = useState<{
    id: string;
    name: string;
    role: 'customer' | 'provider' | 'admin';
    email: string;
  } | null>({
    id: 'cust-current',
    name: 'Max',
    email: 'max@handyman.ng',
    role: 'customer',
  });

  // Active navigation tab
  const [activeTab, setActiveTab] = useState<'map' | 'bookings' | 'chats' | 'profile'>('map');

  // Businesses data state
  const [businesses, setBusinesses] = useState<Business[]>(SEEDED_BUSINESSES);
  const [selectedBusiness, setSelectedBusiness] = useState<Business | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('all');

  // Voice AI Modal State
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState<boolean>(false);

  // Modals & Panels State
  const [selectedProduct, setSelectedProduct] = useState<{ business: Business; product: ProductItem } | null>(null);
  const [callingBusiness, setCallingBusiness] = useState<Business | null>(null);
  const [isRegistrationOpen, setIsRegistrationOpen] = useState<boolean>(false);
  const [isAdminOpen, setIsAdminOpen] = useState<boolean>(false);
  const [isCoverageOpen, setIsCoverageOpen] = useState<boolean>(false);
  const [isScreenIndexOpen, setIsScreenIndexOpen] = useState<boolean>(false);
  const [reportingBusiness, setReportingBusiness] = useState<Business | null>(null);
  
  // Auth, Landing, Onboarding Modals
  const [isLandingOpen, setIsLandingOpen] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(false);

  // Area Picker State (Locked to Ikorodu pilot, all others disabled Coming Soon)
  const [showAreaPicker, setShowAreaPicker] = useState<boolean>(false);
  const [isDemoBannerDismissed, setIsDemoBannerDismissed] = useState<boolean>(false);

  // Demo mode check: Demo ribbon ONLY appears when ?demo=1 or demo=true (Prompt A requirement)
  const isDemoQueryActive = typeof window !== 'undefined' && 
    (new URLSearchParams(window.location.search).get('demo') === '1' || 
     new URLSearchParams(window.location.search).get('demo') === 'true');

  // Direct /admin path check
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      const search = window.location.search;
      if (path === '/admin' || search.includes('admin=1')) {
        setIsAdminOpen(true);
      }
    }
  }, []);

  // Activity Records State
  const [bookings, setBookings] = useState<Booking[]>(SEEDED_BOOKINGS);
  const [orders, setOrders] = useState<Order[]>(SEEDED_ORDERS);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(SEEDED_CHATS);
  const [suggestions, setSuggestions] = useState<AISuggestionCard[]>(SEEDED_AI_SUGGESTIONS);
  const [reports, setReports] = useState<ReportItem[]>(SEEDED_REPORTS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(SEEDED_NOTIFICATIONS);

  // Handlers
  const handleBookingCreated = (newBooking: Booking) => {
    setBookings((prev) => [newBooking, ...prev]);
  };

  const handleUpdateBookingStage = (bookingId: string, stage: BookingStage) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, stage } : b))
    );
  };

  const handleCancelBooking = (bookingId: string, reason: string) => {
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId ? { ...b, stage: 'cancelled' as BookingStage, cancelReason: reason } : b
      )
    );
  };

  const handlePlaceOrder = (newOrder: Order) => {
    setOrders((prev) => [newOrder, ...prev]);
  };

  const handleUpdateOrderStatus = (orderId: string, status: Order['status']) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status } : o))
    );
  };

  const handleRateBusiness = (businessId: string, stars: number) => {
    setBusinesses((prev) =>
      prev.map((biz) => {
        if (biz.id !== businessId) return biz;
        const newCount = biz.ratingCount + 1;
        const newAvg = Number(((biz.ratingAvg * biz.ratingCount + stars) / newCount).toFixed(1));
        const newJobs = biz.completedJobs + 1;
        const isVerified = newJobs >= 5 && newAvg >= 4.0 && biz.openReportsCount === 0;
        return {
          ...biz,
          ratingCount: newCount,
          ratingAvg: newAvg,
          completedJobs: newJobs,
          verified: isVerified,
        };
      })
    );
  };

  const handleSendMessage = (text: string) => {
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      threadId: 'th-1',
      senderId: currentUser?.id || 'cust-current',
      senderName: currentUser?.name || '[Customer] Max',
      kind: 'text',
      body: text,
      createdAt: 'Just now',
    };
    setChatMessages((prev) => [...prev, userMsg]);

    setTimeout(() => {
      const replyMsg: ChatMessage = {
        id: `msg-reply-${Date.now()}`,
        threadId: 'th-1',
        senderId: 'usr-barber-1',
        senderName: '[Jerry] Barber',
        kind: 'text',
        body: 'Sharp! I don copy your message. Once you reach shop or need me to head out, give me a shout.',
        createdAt: 'Just now',
      };
      setChatMessages((prev) => [...prev, replyMsg]);
    }, 1100);
  };

  const handleAcceptQuote = (messageId: string) => {
    setChatMessages((prev) =>
      prev.map((m) =>
        m.id === messageId && m.quoteData
          ? { ...m, quoteData: { ...m.quoteData, accepted: true } }
          : m
      )
    );
  };

  const handleRegisterBusiness = (newBiz: Business) => {
    setBusinesses((prev) => [newBiz, ...prev]);
    setSelectedBusiness(newBiz);
  };

  const handleUpdateProviderStatus = (status: BusinessStatus) => {
    setBusinesses((prev) =>
      prev.map((b) => (b.id === 'biz-1' ? { ...b, status } : b))
    );
  };

  const handleSuggestNextProvider = (currentBusinessId: string) => {
    const nextBiz = businesses.find((b) => b.id !== currentBusinessId && b.status === 'available');
    if (nextBiz) {
      setSelectedBusiness(nextBiz);
      setCallingBusiness(nextBiz);
    }
  };

  const handleSubmitReport = (businessId: string, reason: string, details: string) => {
    const newReport: ReportItem = {
      id: `rep-${Date.now()}`,
      reporterId: currentUser?.id || 'cust-current',
      reporterName: currentUser?.name || '[Customer] Max',
      targetBusinessId: businessId,
      targetBusinessName: businesses.find((b) => b.id === businessId)?.brandName || 'Artisan',
      reason,
      details,
      status: 'open',
      createdAt: 'Just now',
    };
    setReports((prev) => [newReport, ...prev]);
    setBusinesses((prev) =>
      prev.map((b) =>
        b.id === businessId
          ? { ...b, openReportsCount: b.openReportsCount + 1, verified: false }
          : b
      )
    );
  };

  const handleBlockBusiness = (businessId: string) => {
    setBusinesses((prev) =>
      prev.map((b) => (b.id === businessId ? { ...b, status: 'offline' } : b))
    );
  };

  const handleToggleBlockUser = (businessId: string) => {
    setBusinesses((prev) =>
      prev.map((b) =>
        b.id === businessId
          ? { ...b, status: b.status === 'offline' ? 'available' : 'offline' }
          : b
      )
    );
  };

  const handleApproveVerification = (businessId: string) => {
    setBusinesses((prev) =>
      prev.map((b) => (b.id === businessId ? { ...b, verified: true } : b))
    );
  };

  // Screen Index navigation router
  const handleNavigateFromIndex = (screenKey: string) => {
    if (screenKey === 'map') {
      setActiveTab('map');
    } else if (screenKey === 'business_sheet') {
      setSelectedBusiness(businesses[0]);
      setActiveTab('map');
    } else if (screenKey === 'voice_ai') {
      setIsVoiceModalOpen(true);
    } else if (screenKey === 'calling_modal') {
      setCallingBusiness(businesses[0]);
    } else if (screenKey === 'chats') {
      setActiveTab('chats');
    } else if (screenKey === 'bookings') {
      setActiveTab('bookings');
    } else if (screenKey === 'provider_studio') {
      setActiveTab('profile');
    } else if (screenKey === 'registration_wizard') {
      setIsRegistrationOpen(true);
    } else if (screenKey === 'profile') {
      setActiveTab('profile');
    } else if (screenKey === 'admin') {
      setIsAdminOpen(true);
    } else if (screenKey === 'coverage_check') {
      setIsCoverageOpen(true);
    } else if (screenKey === 'product_modal') {
      setSelectedProduct({ business: businesses[0], product: businesses[0].products[0] });
    } else if (screenKey === 'report_modal') {
      setReportingBusiness(businesses[0]);
    } else if (screenKey === 'landing') {
      setIsLandingOpen(true);
    } else if (screenKey === 'onboarding') {
      setIsOnboardingOpen(true);
    }
  };

  // If user chooses to view public landing page
  if (isLandingOpen) {
    return (
      <LandingPage
        onExploreMap={() => setIsLandingOpen(false)}
        onOpenAuth={(m?: 'login' | 'register') => {
          setAuthInitialMode(m || 'login');
          setIsAuthModalOpen(true);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col min-h-screen max-w-full overflow-x-hidden bg-[#F6F1E7] text-[#14231C] font-['Nunito',sans-serif]">
      
      {/* 1. DEMO MODE RIBBON - Only appears when ?demo=1 query is present (Prompt A requirement) */}
      {isDemoQueryActive && !isDemoBannerDismissed && (
        <div className="bg-[#14231C] text-white px-3 py-1 text-[11px] font-bold flex items-center justify-between border-b border-[#0E7A4F]/40 select-none">
          <div className="flex items-center gap-1.5 truncate">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F2994A] shrink-0" />
            <span className="truncate text-[10px] sm:text-[11px]">
              <strong>Demo Mode:</strong> Sample data for Ikorodu pilot.
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0 pl-1">
            <button
              type="button"
              onClick={() => setIsScreenIndexOpen(true)}
              className="text-[11px] font-bold text-[#F2994A] hover:underline flex items-center gap-1"
            >
              <Grid className="w-3 h-3" />
              <span>Screens</span>
            </button>
            <button
              type="button"
              onClick={() => setIsAdminOpen(true)}
              className="text-[11px] font-bold text-[#E5DED0] hover:text-white underline"
            >
              /admin
            </button>
            <button
              type="button"
              onClick={() => setIsDemoBannerDismissed(true)}
              className="text-[#E5DED0] hover:text-white p-0.5"
              aria-label="Dismiss banner"
              title="Dismiss banner"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}

      {/* 2. COMPACT SINGLE-LINE APP HEADER (Fix 1: Zero overflow or logo wrapping on 320px/360px/390px) */}
      <header className="bg-white border-b border-[#E5DED0] sticky top-0 z-30 shadow-xs px-2 sm:px-4 py-1.5 sm:py-2 w-full overflow-x-hidden">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-1">
          
          {/* Left: Logo & Ikorodu Area Selector */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('map')}
              className="flex items-center gap-1 focus:outline-none shrink-0"
            >
              <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-[#0E7A4F] text-white flex items-center justify-center font-black text-[11px] sm:text-xs shadow-xs shrink-0">
                HM
              </div>
              <span className="text-xs sm:text-sm font-black text-[#14231C] tracking-tight whitespace-nowrap">
                Handy Man
              </span>
            </button>

            {/* Area Switcher Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowAreaPicker(!showAreaPicker)}
                className="flex items-center gap-0.5 px-1.5 py-0.5 sm:py-1 rounded-lg bg-[#F6F1E7] border border-[#E5DED0] text-[10px] sm:text-xs font-extrabold text-[#14231C] hover:bg-slate-100"
                aria-label="Select Area"
              >
                <span>Ikorodu</span>
                <ChevronDown className="w-2.5 h-2.5 text-[#4A5A52]" />
              </button>

              {showAreaPicker && (
                <div className="absolute left-0 mt-1 w-44 bg-white rounded-2xl shadow-xl border border-[#E5DED0] py-1.5 z-40">
                  <div className="px-3 py-1 text-[10px] font-black uppercase text-[#4A5A52] tracking-wider">
                    Pilot Operational Area
                  </div>
                  <div className="w-full px-3 py-1.5 text-xs text-left font-black text-[#0E7A4F] bg-emerald-50 flex items-center justify-between">
                    <span>Ikorodu, Lagos</span>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </div>
                  
                  <div className="px-3 pt-2 pb-1 text-[10px] font-black uppercase text-[#4A5A52]/70 tracking-wider">
                    Expansion (Coming Soon)
                  </div>
                  {['Yaba', 'Surulere', 'Festac', 'Anthony', 'Ikeja', 'Abuja', 'Port Harcourt'].map((area) => (
                    <div
                      key={area}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-400 flex items-center justify-between opacity-80 cursor-not-allowed"
                    >
                      <span>{area}</span>
                      <span className="text-[9px] font-extrabold bg-slate-100 px-1.5 py-0.5 rounded text-slate-500">
                        Coming soon
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Language Switcher, Voice AI Button, User Avatar */}
          <div className="flex items-center gap-1 shrink-0">
            {/* Language Switcher */}
            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'pcm' : 'en')}
              className="px-1.5 py-1 rounded-lg bg-[#F6F1E7] border border-[#E5DED0] text-[10px] sm:text-xs font-bold text-[#14231C] hover:bg-white flex items-center gap-0.5"
              title="Toggle English / Pidgin"
            >
              <Globe className="w-2.5 h-2.5 text-[#0E7A4F]" />
              <span>{language === 'en' ? 'EN' : 'Pidgin'}</span>
            </button>

            {/* Voice AI Button */}
            <button
              type="button"
              onClick={() => setIsVoiceModalOpen(true)}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0E7A4F] text-white text-[10px] sm:text-xs font-black shadow-xs hover:bg-[#0A5E3C] transition-colors"
              aria-label="Open Voice AI"
            >
              <Mic className="w-3 h-3 shrink-0" />
              <span>Voice</span>
            </button>

            {/* User Profile / Auth Toggle Button */}
            <button
              type="button"
              onClick={() => {
                if (!currentUser) {
                  setAuthInitialMode('login');
                  setIsAuthModalOpen(true);
                } else {
                  setActiveTab('profile');
                }
              }}
              className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-[#FAF8F5] border border-[#E5DED0] flex items-center justify-center text-[#14231C] hover:bg-slate-100 text-[11px] font-bold shrink-0"
              title={currentUser ? currentUser.name : 'Log In'}
            >
              {currentUser ? currentUser.name[0] : <User className="w-3 h-3" />}
            </button>
          </div>

        </div>
      </header>

      {/* 3. MAIN VIEW (Map, Bookings, Chats, Profile) */}
      <main className="flex-1 w-full flex flex-col relative">
        {activeTab === 'map' && (
          <React.Suspense fallback={<div className="flex-1 w-full bg-[#E5DED0] animate-pulse" />}>
            <CartoonMap
              businesses={businesses}
              selectedBusiness={selectedBusiness}
              onSelectBusiness={(b) => setSelectedBusiness(b)}
              activeCategory={activeCategory}
              onSelectCategory={(c) => setActiveCategory(c)}
              onOpenCoverageCheck={() => setIsCoverageOpen(true)}
              onOpenVoiceModal={() => setIsVoiceModalOpen(true)}
              voiceTapsRemaining={2}
            />
          </React.Suspense>
        )}

        {activeTab === 'bookings' && (
          <BookingsView
            bookings={bookings}
            orders={orders}
            onUpdateBookingStage={handleUpdateBookingStage}
            onCancelBooking={handleCancelBooking}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onRateBusiness={handleRateBusiness}
            onOpenChat={(bizId: string) => {
              const b = businesses.find((biz) => biz.id === bizId) || businesses[0];
              setSelectedBusiness(b);
              setActiveTab('chats');
            }}
          />
        )}

        {activeTab === 'chats' && (
          <ChatView
            messages={chatMessages}
            onSendMessage={handleSendMessage}
            onAcceptQuote={handleAcceptQuote}
            onInitiateCall={() => {
              const biz = businesses[0];
              setCallingBusiness(biz);
            }}
            recipientBusiness={selectedBusiness || businesses[0]}
          />
        )}

        {activeTab === 'profile' && (
          <div className="w-full">
            <div className="max-w-2xl mx-auto px-4 pt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {}}
                className="flex-1 py-1.5 text-xs font-black rounded-xl bg-[#0E7A4F] text-white shadow-xs"
              >
                Customer Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedBusiness(businesses[0]);
                }}
                className="flex-1 py-1.5 text-xs font-extrabold rounded-xl bg-white text-[#4A5A52] border border-[#E5DED0]"
              >
                Provider Studio (Jerry's Cuts)
              </button>
            </div>

            <AccountView
              language={language}
              onSelectLanguage={setLanguage}
              notifications={notifications}
              onOpenVoiceModal={() => setIsVoiceModalOpen(true)}
              onOpenRegistration={() => setIsRegistrationOpen(true)}
              onOpenAdmin={() => setIsAdminOpen(true)}
              userRole={currentUser?.role || 'customer'}
            />

            <ProviderStudio
              business={businesses[0]}
              onUpdateStatus={handleUpdateProviderStatus}
              onAddProduct={(name, price, stock) => {
                const newProd: ProductItem = {
                  id: `prd-${Date.now()}`,
                  businessId: 'biz-1',
                  name,
                  priceKobo: price * 100,
                  stock,
                  category: 'Tools',
                };
                setBusinesses((prev) =>
                  prev.map((b) =>
                    b.id === 'biz-1' ? { ...b, products: [newProd, ...b.products] } : b
                  )
                );
              }}
              onAddService={(name, desc) => {
                const newSrv: ServiceItem = {
                  id: `srv-${Date.now()}`,
                  businessId: 'biz-1',
                  name,
                  description: desc,
                };
                setBusinesses((prev) =>
                  prev.map((b) =>
                    b.id === 'biz-1' ? { ...b, services: [newSrv, ...b.services] } : b
                  )
                );
              }}
              suggestions={suggestions}
              onDismissSuggestion={(id) =>
                setSuggestions((prev) =>
                  prev.map((s) => (s.id === id ? { ...s, dismissed: true } : s))
                )
              }
            />
          </div>
        )}
      </main>

      {/* 4. MODALS & OVERLAYS */}

      {/* Live Voice Conversation Modal (Full-Screen Turn-Taking with Animated Orb) */}
      <React.Suspense fallback={null}>
        {isVoiceModalOpen && (
          <LiveConversationModal
            isOpen={isVoiceModalOpen}
            onClose={() => setIsVoiceModalOpen(false)}
            language={language}
            onSelectLanguage={setLanguage}
            businesses={businesses}
            onSelectBusiness={(b) => setSelectedBusiness(b)}
            onFilterCategory={(c) => {
              setActiveCategory(c);
              setActiveTab('map');
            }}
          />
        )}
      </React.Suspense>

      {/* Auth Modal (Login & 4-Step Sign Up Wizard) */}
      <AuthModal
        isOpen={isAuthModalOpen}
        initialMode={authInitialMode}
        onClose={() => setIsAuthModalOpen(false)}
        onLoginSuccess={(user) => {
          setCurrentUser(user);
        }}
      />

      {/* Onboarding Modal (4 Swipeable Cards + Map Tour) */}
      <OnboardingModal
        isOpen={isOnboardingOpen}
        onComplete={() => setIsOnboardingOpen(false)}
      />

      {/* Screen Index Modal (Milestone Fix 9) */}
      <ScreenIndexModal
        isOpen={isScreenIndexOpen}
        onClose={() => setIsScreenIndexOpen(false)}
        onNavigate={handleNavigateFromIndex}
      />

      {/* Business Detail Sheet */}
      {selectedBusiness && (
        <BusinessDetailSheet
          business={selectedBusiness}
          onClose={() => setSelectedBusiness(null)}
          onInitiateCall={(biz) => setCallingBusiness(biz)}
          onOpenChat={(biz) => {
            setSelectedBusiness(biz);
            setActiveTab('chats');
          }}
          onRequestQuote={(biz, srv) => {
            const newBooking: Booking = {
              id: `bk-${Date.now()}`,
              customerId: currentUser?.id || 'cust-current',
              customerName: currentUser?.name || '[Customer] Max',
              businessId: biz.id,
              businessName: biz.brandName,
              serviceName: srv ? srv.name : 'Quote Request',
              scheduledAt: 'Pending Confirmation',
              stage: 'requested',
              notes: 'Customer requested a quote via app',
              createdAt: new Date().toISOString(),
            };
            handleBookingCreated(newBooking);
            setActiveTab('bookings');
            setSelectedBusiness(null);
          }}
          onSelectProduct={(biz, prod) => setSelectedProduct({ business: biz, product: prod })}
          onOpenReportModal={(biz) => setReportingBusiness(biz)}
        />
      )}

      {/* Product Detail Modal */}
      {selectedProduct && (
        <ProductDetailModal
          business={selectedProduct.business}
          product={selectedProduct.product}
          onClose={() => setSelectedProduct(null)}
          onPlaceOrder={(ord) => {
            handlePlaceOrder(ord);
            setActiveTab('bookings');
          }}
        />
      )}

      {/* Calling Modal & Post-Call AI Summary */}
      {callingBusiness && (
        <CallingModal
          business={callingBusiness}
          onClose={() => setCallingBusiness(null)}
          onBookingCreated={(b) => {
            handleBookingCreated(b);
            setActiveTab('bookings');
          }}
          onSuggestNextProvider={handleSuggestNextProvider}
        />
      )}

      {/* Registration Wizard */}
      <RegistrationWizard
        isOpen={isRegistrationOpen}
        onClose={() => setIsRegistrationOpen(false)}
        onRegisterBusiness={handleRegisterBusiness}
      />

      {/* Admin Panel */}
      <AdminPanel
        isOpen={isAdminOpen}
        onClose={() => setIsAdminOpen(false)}
        reports={reports}
        onDismissReport={(id) => setReports((prev) => prev.filter((r) => r.id !== id))}
        businesses={businesses}
        onToggleBlockUser={handleToggleBlockUser}
        onApproveVerification={handleApproveVerification}
      />

      {/* Dev Coverage Modal */}
      <DevCoverageModal
        isOpen={isCoverageOpen}
        onClose={() => setIsCoverageOpen(false)}
      />

      {/* Report & Block Modal */}
      <ReportModal
        business={reportingBusiness}
        onClose={() => setReportingBusiness(null)}
        onSubmitReport={handleSubmitReport}
        onBlockBusiness={handleBlockBusiness}
      />

      {/* 5. BOTTOM NAVIGATION BAR WITH ELEVATED CENTER VOICE BUTTON */}
      <nav
        aria-label="Bottom Navigation"
        className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E5DED0] pt-1.5 pb-2 px-3 shadow-lg select-none"
      >
        <div className="max-w-md mx-auto flex items-center justify-around">
          
          <button
            type="button"
            onClick={() => setActiveTab('map')}
            className={`flex flex-col items-center gap-0.5 transition-colors min-w-[50px] ${
              activeTab === 'map' ? 'text-[#0E7A4F]' : 'text-[#4A5A52] hover:text-[#14231C]'
            }`}
            aria-label="Map view"
          >
            <Map className="w-5 h-5" />
            <span className="text-[10px] font-black">{t.navMap}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('bookings')}
            className={`flex flex-col items-center gap-0.5 transition-colors min-w-[50px] relative ${
              activeTab === 'bookings' ? 'text-[#0E7A4F]' : 'text-[#4A5A52] hover:text-[#14231C]'
            }`}
            aria-label="Bookings and orders"
          >
            <Calendar className="w-5 h-5" />
            <span className="text-[10px] font-black">{t.navBookings}</span>
            {bookings.length > 0 && (
              <span className="absolute top-0 right-2.5 w-2 h-2 rounded-full bg-[#0E7A4F]" />
            )}
          </button>

          {/* Large Central Voice AI Button (Prompt Requirement) */}
          <div className="flex flex-col items-center -mt-6">
            <button
              type="button"
              onClick={() => setIsVoiceModalOpen(true)}
              className="w-13 h-13 rounded-full bg-gradient-to-tr from-[#0E7A4F] to-emerald-500 text-white flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition-all border-4 border-white cursor-pointer relative"
              aria-label="Tap to speak with Handy Man Voice AI"
            >
              <Mic className="w-6 h-6 animate-pulse" />
              <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#F2994A] text-white text-[9px] font-black flex items-center justify-center border-2 border-white shadow-xs">
                3
              </span>
            </button>
            <span className="text-[9px] font-black text-[#0E7A4F] mt-0.5 tracking-tight">
              Tap to Speak
            </span>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('chats')}
            className={`flex flex-col items-center gap-0.5 transition-colors min-w-[50px] relative ${
              activeTab === 'chats' ? 'text-[#0E7A4F]' : 'text-[#4A5A52] hover:text-[#14231C]'
            }`}
            aria-label="Chats"
          >
            <MessageSquare className="w-5 h-5" />
            <span className="text-[10px] font-black">{t.navChats}</span>
            <span className="absolute top-0 right-2.5 w-2 h-2 rounded-full bg-[#F2994A]" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`flex flex-col items-center gap-0.5 transition-colors min-w-[50px] ${
              activeTab === 'profile' ? 'text-[#0E7A4F]' : 'text-[#4A5A52] hover:text-[#14231C]'
            }`}
            aria-label="Profile and Settings"
          >
            <User className="w-5 h-5" />
            <span className="text-[10px] font-black">{t.navProfile}</span>
          </button>

        </div>
      </nav>

    </div>
  );
}
