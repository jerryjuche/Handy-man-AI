import React, { useState } from 'react';
import { LanguageCode, NotificationItem } from '../types';
import { 
  User, 
  Bell, 
  Globe, 
  Shield, 
  HelpCircle, 
  Phone, 
  MessageSquare, 
  ChevronRight, 
  Sparkles,
  CheckCircle2,
  Lock,
  Radio
} from 'lucide-react';

interface AccountViewProps {
  language: LanguageCode;
  onSelectLanguage: (lang: LanguageCode) => void;
  notifications: NotificationItem[];
  onOpenVoiceModal: () => void;
  onOpenRegistration: () => void;
  onOpenAdmin: () => void;
  userRole?: 'customer' | 'provider' | 'admin';
}

export const AccountView: React.FC<AccountViewProps> = ({
  language,
  onSelectLanguage,
  notifications,
  onOpenVoiceModal,
  onOpenRegistration,
  onOpenAdmin,
  userRole = 'customer',
}) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'notifications' | 'settings'>('profile');
  const [whatsappAlerts, setWhatsappAlerts] = useState<boolean>(true);
  const [telegramAlerts, setTelegramAlerts] = useState<boolean>(false);
  const [inAppPush, setInAppPush] = useState<boolean>(true);

  return (
    <div className="w-full max-w-2xl mx-auto p-4 space-y-5 pb-24">
      {/* Top Profile Card */}
      <div className="p-4 bg-white rounded-3xl border border-[#E5DED0] shadow-xs flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-[#0E7A4F] text-white flex items-center justify-center font-black text-lg">
            M
          </div>
          <div>
            <h2 className="text-base font-black text-[#14231C]">[Customer] Max</h2>
            <p className="text-xs text-[#4A5A52]">Ikorodu Resident · Level 2 Verified Member</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenRegistration}
          className="px-3 py-1.5 rounded-xl bg-[#0E7A4F]/10 text-[#0E7A4F] text-xs font-extrabold hover:bg-[#0E7A4F] hover:text-white transition-colors"
        >
          Register as Artisan
        </button>
      </div>

      {/* Tabs */}
      <div className="flex bg-white p-1 rounded-2xl border border-[#E5DED0]">
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`flex-1 py-2 text-xs font-extrabold rounded-xl transition-all ${
            activeTab === 'profile' ? 'bg-[#0E7A4F] text-white' : 'text-[#4A5A52]'
          }`}
        >
          Activity & Profile
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('notifications')}
          className={`flex-1 py-2 text-xs font-extrabold rounded-xl transition-all ${
            activeTab === 'notifications' ? 'bg-[#0E7A4F] text-white' : 'text-[#4A5A52]'
          }`}
        >
          Notifications ({notifications.filter((n) => !n.read).length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`flex-1 py-2 text-xs font-extrabold rounded-xl transition-all ${
            activeTab === 'settings' ? 'bg-[#0E7A4F] text-white' : 'text-[#4A5A52]'
          }`}
        >
          Settings
        </button>
      </div>

      {/* NOTIFICATIONS TAB: Includes Tap-to-Join Card for AI-Initiated Contact (Section 5.2 & 5.13) */}
      {activeTab === 'notifications' && (
        <div className="space-y-3">
          {/* Tap-to-Join AI Contact Notification Card */}
          <div className="p-4 bg-gradient-to-r from-emerald-50 to-teal-50 rounded-2xl border-2 border-[#0E7A4F]/30 shadow-xs space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[#0E7A4F] font-black text-xs uppercase tracking-wider">
                <Sparkles className="w-4 h-4 text-[#F2994A]" />
                <span>AI Call Summary Available</span>
              </div>
              <span className="text-[10px] text-[#4A5A52]">Just now</span>
            </div>
            <p className="text-xs text-[#14231C]">
              Jerry Barbershop and Handy Man AI are waiting to review your agreed 4:00 PM appointment.
            </p>
            <button
              type="button"
              onClick={onOpenVoiceModal}
              className="mt-1 w-full py-2.5 bg-[#0E7A4F] text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-xs"
            >
              <span>Tap to Join AI Session</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Standard Notifications */}
          {notifications.map((n) => (
            <div
              key={n.id}
              className="p-3.5 bg-white rounded-2xl border border-[#E5DED0] shadow-xs flex items-start gap-3"
            >
              <div className="w-8 h-8 rounded-xl bg-[#F6F1E7] flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4 text-[#0E7A4F]" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-[#14231C]">{n.title}</h4>
                  <span className="text-[10px] text-[#4A5A52]">{n.createdAt}</span>
                </div>
                <p className="text-xs text-[#4A5A52] mt-0.5">{n.message}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SETTINGS TAB */}
      {activeTab === 'settings' && (
        <div className="space-y-4">
          {/* Language Selector (English, Pidgin active; Hausa, Yoruba, Igbo Coming Soon) */}
          <div className="p-4 bg-white rounded-2xl border border-[#E5DED0] space-y-3">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#0E7A4F]" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#14231C]">
                Marketplace Language
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => onSelectLanguage('en')}
                className={`p-3 rounded-xl border font-bold text-left transition-all ${
                  language === 'en'
                    ? 'bg-[#0E7A4F] text-white border-[#0E7A4F]'
                    : 'bg-[#F6F1E7] border-[#E5DED0] text-[#14231C]'
                }`}
              >
                <span>English</span>
                <span className="block text-[10px] opacity-80">Default</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectLanguage('pcm')}
                className={`p-3 rounded-xl border font-bold text-left transition-all ${
                  language === 'pcm'
                    ? 'bg-[#0E7A4F] text-white border-[#0E7A4F]'
                    : 'bg-[#F6F1E7] border-[#E5DED0] text-[#14231C]'
                }`}
              >
                <span>Nigerian Pidgin</span>
                <span className="block text-[10px] opacity-80">Full audio & UI</span>
              </button>

              {/* Coming soon languages (Section 2 & 12) */}
              {[
                { name: 'Hausa', hint: 'Coming soon' },
                { name: 'Yorùbá', hint: 'Coming soon' },
                { name: 'Asụsụ Igbo', hint: 'Coming soon' },
              ].map((langItem) => (
                <div
                  key={langItem.name}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-400 opacity-70"
                >
                  <span className="font-bold block">{langItem.name}</span>
                  <span className="text-[10px]">{langItem.hint}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Alert Channels & Reminders (Section 5.8: WhatsApp & Telegram stubs) */}
          <div className="p-4 bg-white rounded-2xl border border-[#E5DED0] space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#14231C]">
              Booking Reminders & Channels (24h & 2h before)
            </h3>

            <div className="space-y-2 text-xs">
              <label className="flex items-center justify-between p-2.5 bg-[#F6F1E7] rounded-xl cursor-pointer">
                <span className="font-bold text-[#14231C]">In-App & Web Push (Primary)</span>
                <input
                  type="checkbox"
                  checked={inAppPush}
                  onChange={(e) => setInAppPush(e.target.checked)}
                  className="rounded text-[#0E7A4F]"
                />
              </label>

              <label className="flex items-center justify-between p-2.5 bg-[#F6F1E7] rounded-xl cursor-pointer">
                <div>
                  <span className="font-bold text-[#14231C] block">WhatsApp Alerts (Backup)</span>
                  <span className="text-[10px] text-[#4A5A52]">Receive booking SMS / WhatsApp ping</span>
                </div>
                <input
                  type="checkbox"
                  checked={whatsappAlerts}
                  onChange={(e) => setWhatsappAlerts(e.target.checked)}
                  className="rounded text-[#0E7A4F]"
                />
              </label>

              <label className="flex items-center justify-between p-2.5 bg-[#F6F1E7] rounded-xl cursor-pointer">
                <div>
                  <span className="font-bold text-[#14231C] block">Telegram Alerts (Backup)</span>
                  <span className="text-[10px] text-[#4A5A52]">Optional bot alert stub</span>
                </div>
                <input
                  type="checkbox"
                  checked={telegramAlerts}
                  onChange={(e) => setTelegramAlerts(e.target.checked)}
                  className="rounded text-[#0E7A4F]"
                />
              </label>
            </div>
          </div>

          {/* Privacy & Phone Shield */}
          <div className="p-4 bg-white rounded-2xl border border-[#E5DED0] space-y-2">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#0E7A4F]" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#14231C]">
                Privacy & Data Retention
              </h3>
            </div>
            <p className="text-xs text-[#4A5A52] leading-relaxed">
              Call audio is permanently deleted immediately after text transcription. Coordinates are fuzzed by ~400m to prevent door-to-door tracking.
            </p>
          </div>
        </div>
      )}

      {/* ACTIVITY & PROFILE TAB */}
      {activeTab === 'profile' && (
        <div className="space-y-4">
          <div className="p-4 bg-white rounded-2xl border border-[#E5DED0] space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#14231C]">
              Your Neighbourhood Summary
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-3 bg-[#F6F1E7] rounded-xl">
                <span className="text-[#4A5A52] block text-[11px]">Primary Area</span>
                <span className="font-black text-[#14231C]">Ikorodu Central</span>
              </div>
              <div className="p-3 bg-[#F6F1E7] rounded-xl">
                <span className="text-[#4A5A52] block text-[11px]">Completed Services</span>
                <span className="font-black text-[#0E7A4F]">2 Jobs Reviewed</span>
              </div>
            </div>
          </div>

          {/* Admin link for Jerry - strictly guarded by role */}
          {userRole === 'admin' && (
            <div className="p-4 bg-slate-900 text-white rounded-2xl flex items-center justify-between">
              <div>
                <span className="text-xs font-extrabold block">Handy Man Admin Panel</span>
                <span className="text-[11px] text-slate-400">Reports queue, verification review & users</span>
              </div>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="px-3 py-1.5 bg-[#0E7A4F] text-white rounded-xl text-xs font-bold hover:bg-[#0A5E3C]"
              >
                Open /admin
              </button>
            </div>
          )}
        </div>
      )}

    </div>
  );
};
