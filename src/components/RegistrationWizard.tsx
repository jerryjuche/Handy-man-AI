import React, { useState } from 'react';
import { BusinessKind, LocationMode, Business } from '../types';
import { 
  Check, 
  MapPin, 
  Mic, 
  Phone, 
  Store, 
  ShieldCheck, 
  Sparkles, 
  ArrowRight, 
  ArrowLeft,
  X
} from 'lucide-react';

interface RegistrationWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onRegisterBusiness: (business: Business) => void;
}

export const RegistrationWizard: React.FC<RegistrationWizardProps> = ({
  isOpen,
  onClose,
  onRegisterBusiness,
}) => {
  const [step, setStep] = useState<number>(1);
  const [kind, setKind] = useState<BusinessKind>('service');
  const [selectedCategories, setSelectedCategories] = useState<string[]>(['barber']);
  const [phoneNumber, setPhoneNumber] = useState<string>('0803 123 4567');
  const [otpCode, setOtpCode] = useState<string>('4281');
  const [isOtpVerified, setIsOtpVerified] = useState<boolean>(true);
  const [brandName, setBrandName] = useState<string>('Jerry Pro Cuts & Grooming');
  const [locationMode, setLocationMode] = useState<LocationMode>('exact');
  const [publicArea, setPublicArea] = useState<string>('Ikorodu Garage');
  const [pinLat, setPinLat] = useState<number>(6.6194);
  const [pinLng, setPinLng] = useState<number>(3.5105);
  const [revealExact, setRevealExact] = useState<boolean>(false);
  const [voiceAssisted, setVoiceAssisted] = useState<boolean>(false);

  if (!isOpen) return null;

  const toggleCategory = (cat: string) => {
    if (selectedCategories.includes(cat)) {
      if (selectedCategories.length > 1) {
        setSelectedCategories(selectedCategories.filter((c) => c !== cat));
      }
    } else {
      if (selectedCategories.length < 2) {
        setSelectedCategories([...selectedCategories, cat]);
      }
    }
  };

  const handleFinishRegistration = () => {
    const newBiz: Business = {
      id: `biz-${Date.now()}`,
      ownerId: 'usr-new-registered',
      brandName,
      ownerName: 'You',
      kind,
      categories: selectedCategories,
      locationMode,
      lat: pinLat,
      lng: pinLng,
      publicAreaName: publicArea,
      revealExact,
      status: 'available',
      buildingType: (selectedCategories[0] as any) || 'workshop',
      verified: false,
      completedJobs: 0,
      ratingAvg: 5.0,
      ratingCount: 0,
      openReportsCount: 0,
      hasShop: locationMode !== 'mobile',
      delivers: true,
      about: 'Newly registered artisan on Handy Man marketplace.',
      services: [
        { id: `srv-${Date.now()}`, businessId: `biz-${Date.now()}`, name: 'Standard Service Consultation', description: 'Quote-based professional job.' },
      ],
      products: [],
    };

    onRegisterBusiness(newBiz);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg bg-[#F6F1E7] rounded-3xl shadow-2xl overflow-hidden border border-[#E5DED0] flex flex-col max-h-[92vh]">
        
        {/* Wizard Header */}
        <div className="p-4 bg-white border-b border-[#E5DED0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-[#0E7A4F] text-white flex items-center justify-center text-xs font-bold">
              {step}
            </span>
            <h3 className="text-sm font-extrabold text-[#14231C]">
              {step === 1 && 'Step 1: Choose Your Business Role'}
              {step === 2 && 'Step 2: Phone Verification (Private)'}
              {step === 3 && 'Step 3: Device Permissions'}
              {step === 4 && 'Step 4: Business & Location Mode'}
              {step === 5 && 'Step 5: Drag & Confirm Pin in Ikorodu'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#4A5A52] hover:text-[#14231C] rounded-lg"
            aria-label="Close wizard"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Wizard Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          
          {/* STEP 1: ROLE & CATEGORIES (MAX 2) */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <span className="text-xs font-bold text-[#14231C]">What do you want to do on Handy Man?</span>
                <p className="text-xs text-[#4A5A52]">You can offer a service, sell goods, or both (max 2 categories).</p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'service', label: 'Offer a Service', desc: 'Plumber, Barber, Tutor...' },
                  { id: 'goods', label: 'Sell Goods', desc: 'Shop, Stall, WhatsApp seller' },
                  { id: 'both', label: 'Both Service & Goods', desc: 'E.g. salon with hair packs' },
                  { id: 'customer', label: 'Just Find Help', desc: 'Browse and book artisans' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setKind(item.id === 'customer' ? 'service' : (item.id as BusinessKind))}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      kind === item.id
                        ? 'bg-white border-[#0E7A4F] ring-2 ring-[#0E7A4F]/20 shadow-xs'
                        : 'bg-white/70 border-[#E5DED0]'
                    }`}
                  >
                    <span className="block text-xs font-extrabold text-[#14231C]">{item.label}</span>
                    <span className="text-[11px] text-[#4A5A52]">{item.desc}</span>
                  </button>
                ))}
              </div>

              {/* Categories Selection (Cap at 2) */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#14231C]">Select Categories (Max 2):</span>
                  <span className="text-[#0E7A4F] font-bold">{selectedCategories.length}/2 selected</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    'barber', 'chemist', 'generator_repair', 'groceries', 
                    'food', 'mechanic', 'salon', 'phone_repair', 
                    'tailor', 'plumber', 'electrician', 'teacher', 'perfume'
                  ].map((cat) => {
                    const isSel = selectedCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleCategory(cat)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-all ${
                          isSel
                            ? 'bg-[#0E7A4F] text-white shadow-xs'
                            : 'bg-white border border-[#E5DED0] text-[#4A5A52] hover:bg-[#F6F1E7]'
                        }`}
                      >
                        {cat.replace('_', ' ')}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: PHONE CODE VERIFICATION */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0E7A4F] shrink-0 mt-0.5" />
                <p>
                  <strong>Privacy Rule:</strong> Your phone number is stored in a private vault readable only by the server runtime. It is NEVER shown to clients or public users.
                </p>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#14231C]">Nigerian Phone Number</label>
                <div className="flex gap-2">
                  <span className="px-3 py-2.5 bg-white rounded-xl border border-[#E5DED0] text-xs font-bold text-[#4A5A52]">
                    +234
                  </span>
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 bg-white rounded-xl border border-[#E5DED0] text-xs font-bold text-[#14231C]"
                  />
                </div>
              </div>

              <div className="space-y-1 pt-1">
                <label className="text-xs font-bold text-[#14231C]">One-Time SMS Code</label>
                <input
                  type="text"
                  maxLength={4}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white rounded-xl border border-[#E5DED0] text-sm font-bold tracking-widest text-[#14231C] text-center"
                />
                <span className="text-[11px] text-[#4A5A52] block text-center">
                  (Simulated in Demo Mode: code 4281 auto-verified)
                </span>
              </div>
            </div>
          )}

          {/* STEP 3: PERMISSIONS PROMPT */}
          {step === 3 && (
            <div className="space-y-3">
              <div className="text-xs text-[#4A5A52]">
                Handy Man is voice-first and neighbourhood-oriented. Granting these permissions ensures smooth voice booking and local match notifications.
              </div>

              {[
                { title: 'Microphone Access', desc: 'Allows push-to-talk voice notes and live AI requests', granted: true },
                { title: 'Approximate Location', desc: 'Pins your service base in Ikorodu without revealing private addresses', granted: true },
                { title: 'Push Notifications (PWA)', desc: 'Realtime alerts when neighbours call or order', granted: true },
              ].map((p, i) => (
                <div key={i} className="p-3.5 bg-white rounded-2xl border border-[#E5DED0] flex items-center justify-between">
                  <div>
                    <h5 className="text-xs font-bold text-[#14231C]">{p.title}</h5>
                    <p className="text-[11px] text-[#4A5A52]">{p.desc}</p>
                  </div>
                  <span className="px-2 py-1 bg-emerald-50 text-[#0E7A4F] text-[11px] font-extrabold rounded-lg">
                    Granted
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* STEP 4: BUSINESS PROFILE & LOCATION MODE */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#14231C]">Brand or Store Name</label>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white rounded-xl border border-[#E5DED0] text-xs font-bold text-[#14231C]"
                  placeholder="e.g. Jerry's Choice Cuts"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#14231C]">Location Mode</label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    { id: 'exact', label: 'Exact Shop', desc: 'Walk-in storefront' },
                    { id: 'stall', label: 'Market Stall', desc: 'Sabo / Agric stall' },
                    { id: 'area_only', label: 'Area Only', desc: 'Come-to-you artisan' },
                    { id: 'mobile', label: 'Mobile Seller', desc: 'WhatsApp / Delivery' },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setLocationMode(mode.id as LocationMode)}
                      className={`p-3 rounded-2xl border text-left transition-all ${
                        locationMode === mode.id
                          ? 'bg-white border-[#0E7A4F] ring-1 ring-[#0E7A4F] shadow-xs'
                          : 'bg-white/70 border-[#E5DED0]'
                      }`}
                    >
                      <span className="font-bold text-[#14231C] block">{mode.label}</span>
                      <span className="text-[11px] text-[#4A5A52]">{mode.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#14231C]">Public Area in Ikorodu</label>
                <select
                  value={publicArea}
                  onChange={(e) => setPublicArea(e.target.value)}
                  className="w-full p-2.5 bg-white rounded-xl border border-[#E5DED0] text-xs font-bold text-[#14231C]"
                >
                  <option value="Ikorodu Garage">Ikorodu Garage</option>
                  <option value="Benson Bus Stop">Benson Bus Stop</option>
                  <option value="Agric Roundabout">Agric Roundabout</option>
                  <option value="Sabo Market">Sabo Market</option>
                  <option value="Ebute">Ebute</option>
                  <option value="Grammar School">Grammar School</option>
                  <option value="Ipakodo">Ipakodo</option>
                </select>
              </div>
            </div>
          )}

          {/* STEP 5: DRAGGABLE PIN CONFIRMATION */}
          {step === 5 && (
            <div className="space-y-3">
              <div className="text-xs text-[#4A5A52]">
                Location access pinned your business base at <strong>{publicArea}</strong>. You can nudge or drag your pin.
              </div>

              <div className="h-44 bg-white rounded-2xl border border-[#E5DED0] relative overflow-hidden flex items-center justify-center">
                <div className="absolute inset-0 opacity-40 bg-[radial-gradient(#0E7A4F_1px,transparent_1px)] [background-size:16px_16px]" />
                <div className="relative flex flex-col items-center">
                  <div className="w-10 h-10 rounded-full bg-[#0E7A4F] text-white flex items-center justify-center shadow-lg border-2 border-white animate-bounce-short">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <span className="mt-1 px-2.5 py-0.5 rounded-full bg-white text-[11px] font-extrabold text-[#14231C] shadow-xs border border-[#E5DED0]">
                    {brandName}
                  </span>
                </div>
                <div className="absolute bottom-2 right-2 text-[10px] text-[#4A5A52] bg-white/90 px-2 py-0.5 rounded">
                  Lat: {pinLat.toFixed(4)}, Lng: {pinLng.toFixed(4)}
                </div>
              </div>

              {/* Reveal exact coordinate toggle */}
              <label className="flex items-center gap-2 p-3 bg-white rounded-2xl border border-[#E5DED0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={revealExact}
                  onChange={(e) => setRevealExact(e.target.checked)}
                  className="rounded text-[#0E7A4F] focus:ring-[#0E7A4F]"
                />
                <div className="text-xs">
                  <span className="font-bold text-[#14231C] block">Reveal exact spot on public map</span>
                  <span className="text-[#4A5A52] text-[11px]">
                    If unchecked, coordinates are fuzzed by ~400m to protect private workshop location.
                  </span>
                </div>
              </label>
            </div>
          )}

        </div>

        {/* Wizard Footer Nav */}
        <div className="p-4 bg-white border-t border-[#E5DED0] flex items-center justify-between">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="py-2.5 px-4 rounded-xl border border-[#E5DED0] text-xs font-bold text-[#4A5A52] hover:bg-[#F6F1E7]"
            >
              Back
            </button>
          ) : <div />}

          {step < 5 ? (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              className="py-2.5 px-5 rounded-xl bg-[#0E7A4F] text-white text-xs font-extrabold hover:bg-[#0A5E3C] flex items-center gap-1.5 shadow-xs"
            >
              <span>Next</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinishRegistration}
              className="py-2.5 px-5 rounded-xl bg-[#0E7A4F] text-white text-xs font-extrabold hover:bg-[#0A5E3C] shadow-md"
            >
              Complete Registration
            </button>
          )}
        </div>

      </div>
    </div>
  );
};
