import React, { useState, useEffect } from 'react';
import { Business, BusinessStatus, AISuggestionCard } from '../types';
import { formatNaira } from '../utils/rules';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';
import { 
  Sparkles, 
  Power, 
  Plus, 
  Mic, 
  Check, 
  X, 
  Clock, 
  Calendar as CalendarIcon, 
  Package, 
  Store, 
  UserCheck
} from 'lucide-react';

interface ProviderStudioProps {
  business: Business;
  onUpdateStatus: (status: BusinessStatus) => void;
  onAddProduct: (name: string, priceNaira: number, stock: number) => void;
  onAddService: (name: string, description: string) => void;
  suggestions: AISuggestionCard[];
  onDismissSuggestion: (id: string) => void;
}

export const ProviderStudio: React.FC<ProviderStudioProps> = ({
  business,
  onUpdateStatus,
  onAddProduct,
  onAddService,
  suggestions,
  onDismissSuggestion,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'catalogue' | 'calendar'>('overview');

  const [incomingRequest, setIncomingRequest] = useState<any | null>({
    id: 'req-cascade-1',
    customerName: '[Customer] Tunde',
    area: 'Benson Bus Stop',
    serviceNeeded: 'Emergency Haircut & Beard Shaping',
    notes: 'Home call requested. Needs sharp razor fade.',
    secondsLeft: 120, // 2 minutes countdown
  });

  const [voiceCatalogueInput, setVoiceCatalogueInput] = useState<boolean>(false);
  const [newProductName, setNewProductName] = useState<string>('');
  const [newProductPrice, setNewProductPrice] = useState<string>('');
  const [newProductStock, setNewProductStock] = useState<string>('5');
  const [showAddForm, setShowAddForm] = useState<boolean>(false);

  // Provider working hours state (Prompt A: moved to Provider Studio Calendar tab)
  const [workingSchedule, setWorkingSchedule] = useState([
    { day: 'Monday', hours: '8:00 AM - 6:30 PM', open: true },
    { day: 'Tuesday', hours: '8:00 AM - 6:30 PM', open: true },
    { day: 'Wednesday', hours: '8:00 AM - 6:30 PM', open: true },
    { day: 'Thursday', hours: '8:00 AM - 6:30 PM', open: true },
    { day: 'Friday', hours: '8:00 AM - 7:00 PM', open: true },
    { day: 'Saturday', hours: '9:00 AM - 7:00 PM', open: true },
    { day: 'Sunday', hours: '12:00 PM - 5:00 PM', open: false },
  ]);

  // 2-minute countdown timer for incoming cascade request
  useEffect(() => {
    let interval: any;
    if (incomingRequest && incomingRequest.secondsLeft > 0) {
      interval = setInterval(() => {
        setIncomingRequest((prev: any) => {
          if (!prev || prev.secondsLeft <= 1) return null;
          return { ...prev, secondsLeft: prev.secondsLeft - 1 };
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [incomingRequest]);

  const handleVoiceCatalogueRecord = () => {
    setVoiceCatalogueInput(true);
    setTimeout(() => {
      setNewProductName('Professional Carbon Hair Clippers');
      setNewProductPrice('14500');
      setNewProductStock('4');
      setVoiceCatalogueInput(false);
      setShowAddForm(true);
    }, 1800);
  };

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProductName || !newProductPrice) return;
    onAddProduct(newProductName, parseFloat(newProductPrice), parseInt(newProductStock, 10) || 1);
    setNewProductName('');
    setNewProductPrice('');
    setShowAddForm(false);
  };

  const toggleDayStatus = (index: number) => {
    setWorkingSchedule((prev) =>
      prev.map((item, i) => (i === index ? { ...item, open: !item.open } : item))
    );
  };

  return (
    <div className="w-full max-w-2xl mx-auto p-4 space-y-5 pb-28">
      {/* Studio Header & Profile */}
      <div className="p-4 bg-white rounded-3xl border border-[#E5DED0] shadow-xs flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#F6F1E7] border border-[#E5DED0] flex items-center justify-center p-1">
            <img
              src={`/buildings/${business.buildingType}_medium.svg`}
              alt={business.brandName}
              className="w-10 h-10 object-contain"
            />
          </div>
          <div>
            <h2 className="text-base font-black text-[#14231C] leading-snug">
              {business.brandName}
            </h2>
            <div className="flex items-center gap-2 text-xs text-[#4A5A52] mt-0.5">
              <span>{business.publicAreaName}</span>
              <span>·</span>
              <span className="font-bold text-[#0E7A4F]">{business.completedJobs} jobs done</span>
            </div>
          </div>
        </div>

        {/* Verification Status Pill */}
        <div className="text-right">
          <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-extrabold ${
            business.verified
              ? 'bg-[#0E7A4F]/10 text-[#0E7A4F]'
              : 'bg-slate-100 text-[#4A5A52]'
          }`}>
            {business.verified ? 'Verified (5/5)' : 'Unverified'}
          </span>
        </div>
      </div>

      {/* Provider Studio Sub-navigation: Overview | Catalogue | Calendar */}
      <div className="flex bg-white p-1 rounded-2xl border border-[#E5DED0] shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`flex-1 py-2 text-xs font-black rounded-xl transition-all ${
            activeTab === 'overview'
              ? 'bg-[#0E7A4F] text-white shadow-xs'
              : 'text-[#4A5A52] hover:text-[#14231C]'
          }`}
        >
          Overview
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('catalogue')}
          className={`flex-1 py-2 text-xs font-black rounded-xl transition-all ${
            activeTab === 'catalogue'
              ? 'bg-[#0E7A4F] text-white shadow-xs'
              : 'text-[#4A5A52] hover:text-[#14231C]'
          }`}
        >
          Catalogue ({business.products.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('calendar')}
          className={`flex-1 py-2 text-xs font-black rounded-xl transition-all ${
            activeTab === 'calendar'
              ? 'bg-[#0E7A4F] text-white shadow-xs'
              : 'text-[#4A5A52] hover:text-[#14231C]'
          }`}
        >
          Calendar & Hours
        </button>
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          {/* BIG AVAILABLE / BUSY / OFFLINE SWITCH */}
          <div className="p-4 bg-white rounded-3xl border border-[#E5DED0] shadow-xs space-y-2.5">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#4A5A52] block">
              Current Availability Status
            </span>

            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'available', label: 'Available', dot: 'bg-emerald-500', activeBg: 'bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-500/20' },
                { id: 'busy', label: 'Busy on Job', dot: 'bg-amber-500', activeBg: 'bg-amber-50 border-amber-500 text-amber-900 ring-2 ring-amber-500/20' },
                { id: 'offline', label: 'Offline', dot: 'bg-slate-400', activeBg: 'bg-slate-100 border-slate-400 text-slate-800 ring-2 ring-slate-400/20' },
              ].map((item) => {
                const isCurrent = business.status === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onUpdateStatus(item.id as BusinessStatus)}
                    className={`py-3 px-2 rounded-2xl border text-center font-extrabold text-xs transition-all flex flex-col items-center gap-1.5 ${
                      isCurrent ? item.activeBg : 'bg-white border-[#E5DED0] text-[#4A5A52] hover:bg-[#F6F1E7]'
                    }`}
                  >
                    <span className={`w-2.5 h-2.5 rounded-full ${item.dot}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* INCOMING CASCADE REQUEST WITH 2-MINUTE COUNTDOWN */}
          {incomingRequest && business.status === 'available' && (
            <div className="p-4 bg-amber-50 border-2 border-amber-300 rounded-3xl shadow-md space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-amber-200">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-ping" />
                  <span className="text-xs font-black uppercase tracking-wider text-amber-900">
                    Incoming Customer Match
                  </span>
                </div>
                <div className="flex items-center gap-1 text-xs font-black text-amber-800 bg-white px-2.5 py-1 rounded-full border border-amber-200">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{Math.floor(incomingRequest.secondsLeft / 60)}:{(incomingRequest.secondsLeft % 60).toString().padStart(2, '0')}</span>
                </div>
              </div>

              <div className="text-xs space-y-1 text-amber-950">
                <p><strong>Customer:</strong> {incomingRequest.customerName} ({incomingRequest.area})</p>
                <p><strong>Service:</strong> {incomingRequest.serviceNeeded}</p>
                <p><strong>Notes:</strong> {incomingRequest.notes}</p>
              </div>

              <div className="pt-1 flex items-center gap-2">
                <Button
                  fullWidth
                  variant="primary"
                  onClick={() => {
                    alert('Request Accepted! Connecting you to customer via private chat & call...');
                    setIncomingRequest(null);
                  }}
                >
                  Accept Match
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setIncomingRequest(null)}
                >
                  Pass
                </Button>
              </div>
            </div>
          )}

          {/* AI SUGGESTION CARDS */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#4A5A52] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#F2994A]" />
                <span>AI Business Insights (Private)</span>
              </h3>
              <span className="text-[11px] text-[#4A5A52]">Ikorodu Market Trends</span>
            </div>

            {suggestions.filter((s) => !s.dismissed).map((sug) => (
              <div
                key={sug.id}
                className="p-4 bg-white rounded-2xl border border-[#E5DED0] shadow-xs space-y-2 relative"
              >
                <button
                  type="button"
                  onClick={() => onDismissSuggestion(sug.id)}
                  className="absolute top-3 right-3 p-1 text-[#4A5A52] hover:text-[#14231C]"
                  aria-label="Dismiss advice"
                >
                  <X className="w-4 h-4" />
                </button>

                <h4 className="text-xs font-black text-[#14231C] pr-6">{sug.title}</h4>
                <p className="text-xs text-[#4A5A52] leading-relaxed">{sug.body}</p>

                <div className="pt-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => alert(`Action "${sug.actionText}" triggered!`)}
                  >
                    {sug.actionText}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: CATALOGUE */}
      {activeTab === 'catalogue' && (
        <div className="p-4 bg-white rounded-3xl border border-[#E5DED0] shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#14231C]">
                Products & Services
              </h3>
              <p className="text-[11px] text-[#4A5A52]">Update items and prices by typing or voice note</p>
            </div>

            <Button
              variant="primary"
              size="sm"
              icon={<Mic className="w-3.5 h-3.5" />}
              onClick={handleVoiceCatalogueRecord}
            >
              Voice Add
            </Button>
          </div>

          {voiceCatalogueInput && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-2 text-xs text-[#0E7A4F] font-bold">
              <span className="w-2 h-2 rounded-full bg-[#0E7A4F] animate-ping" />
              <span>Transcribing: "I just got new clippers, price ₦14,500"...</span>
            </div>
          )}

          {showAddForm && (
            <form onSubmit={handleCreateProduct} className="p-3 bg-[#FAF8F5] rounded-2xl space-y-3 border border-[#E5DED0]">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-[#4A5A52] block">Item Name</label>
                  <input
                    type="text"
                    required
                    value={newProductName}
                    onChange={(e) => setNewProductName(e.target.value)}
                    className="w-full p-2 bg-white rounded-xl text-xs font-bold border border-[#E5DED0]"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-[#4A5A52] block">Price (₦)</label>
                  <input
                    type="number"
                    required
                    value={newProductPrice}
                    onChange={(e) => setNewProductPrice(e.target.value)}
                    className="w-full p-2 bg-white rounded-xl text-xs font-bold border border-[#E5DED0]"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button fullWidth variant="primary" size="sm" type="submit">
                  Save to Catalogue
                </Button>
                <Button variant="secondary" size="sm" type="button" onClick={() => setShowAddForm(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          )}

          {/* Existing Products List */}
          <div className="space-y-2 pt-1">
            {business.products.map((p) => (
              <div key={p.id} className="p-3 bg-[#FAF8F5] rounded-xl flex items-center justify-between text-xs border border-[#E5DED0]">
                <div>
                  <span className="font-bold text-[#14231C] block">{p.name}</span>
                  <span className="text-[#0E7A4F] font-black">{formatNaira(p.priceKobo / 100)}</span>
                </div>
                <span className="text-[11px] font-semibold text-[#4A5A52] bg-white px-2.5 py-1 rounded-lg border border-[#E5DED0]">
                  {p.stock} in stock
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: CALENDAR & WORKING HOURS (Prompt A requirement) */}
      {activeTab === 'calendar' && (
        <div className="p-4 bg-white rounded-3xl border border-[#E5DED0] shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-[#0E7A4F]" />
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#14231C]">
                Weekly Working Hours & Schedule
              </h3>
              <p className="text-[11px] text-[#4A5A52]">Set the days and hours customers can book appointments</p>
            </div>
          </div>

          <div className="space-y-2 divide-y divide-[#E5DED0]">
            {workingSchedule.map((schedule, idx) => (
              <div key={schedule.day} className="pt-2.5 pb-1 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggleDayStatus(idx)}
                    className={`w-4 h-4 rounded flex items-center justify-center transition-colors ${
                      schedule.open ? 'bg-[#0E7A4F] text-white' : 'border border-slate-300'
                    }`}
                  >
                    {schedule.open && <Check className="w-3 h-3" />}
                  </button>
                  <span className={`font-bold ${schedule.open ? 'text-[#14231C]' : 'text-slate-400 line-through'}`}>
                    {schedule.day}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`text-[11px] font-semibold ${schedule.open ? 'text-[#4A5A52]' : 'text-slate-400'}`}>
                    {schedule.open ? schedule.hours : 'Closed / Off Day'}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[#E5DED0]">
            <Button
              fullWidth
              variant="secondary"
              size="sm"
              onClick={() => alert('Schedule updated successfully!')}
            >
              Save Schedule Changes
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
