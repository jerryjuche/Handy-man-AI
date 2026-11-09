import React, { useState } from 'react';
import { Button } from '../../shared/ui/Button';
import { Field } from '../../shared/ui/Field';
import { 
  X, 
  Check, 
  MapPin, 
  ShieldCheck, 
  Mail, 
  Lock, 
  Phone, 
  User, 
  Briefcase, 
  Store,
  Sparkles
} from 'lucide-react';
import { BuildingType } from '../../types';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
  onLoginSuccess: (user: { id: string; name: string; role: 'customer' | 'provider' | 'admin'; email: string }) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'login',
  onClose,
  onLoginSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);

  // Login Form State
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [useMagicLink, setUseMagicLink] = useState(false);
  const [magicLinkSent, setMagicLinkSent] = useState(false);

  // Sign-up 4-Step Wizard State
  const [step, setStep] = useState<number>(1);
  const [regGoal, setRegGoal] = useState<'customer' | 'provider'>('customer');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  // Provider specific details
  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState<string>('barber');
  const [buildingType, setBuildingType] = useState<BuildingType>('barbershop');
  const [selectedArea, setSelectedArea] = useState<string>('Ikorodu Garage');

  if (!isOpen) return null;

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (useMagicLink) {
      setMagicLinkSent(true);
      return;
    }
    onLoginSuccess({
      id: 'cust-logged-in',
      name: loginEmail.split('@')[0] || 'Max',
      email: loginEmail,
      role: loginEmail.includes('admin') ? 'admin' : loginEmail.includes('jerry') ? 'provider' : 'customer',
    });
    onClose();
  };

  const handleQuickDemoLogin = (role: 'customer' | 'provider' | 'admin') => {
    if (role === 'admin') {
      onLoginSuccess({
        id: 'usr-admin-1',
        name: 'Chief Admin',
        email: 'admin@handyman.ng',
        role: 'admin',
      });
    } else if (role === 'provider') {
      onLoginSuccess({
        id: 'usr-barber-1',
        name: 'Jerry Royal Cuts',
        email: 'jerry@cuts.ng',
        role: 'provider',
      });
    } else {
      onLoginSuccess({
        id: 'cust-current',
        name: 'Max (Customer)',
        email: 'max@customer.ng',
        role: 'customer',
      });
    }
    onClose();
  };

  const handleRegisterNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      setStep(2);
    } else if (step === 2) {
      if (regGoal === 'provider') {
        setStep(3);
      } else {
        setStep(4);
      }
    } else if (step === 3) {
      setStep(4);
    } else if (step === 4) {
      onLoginSuccess({
        id: `usr-${Date.now()}`,
        name: fullName || 'New User',
        email,
        role: regGoal,
      });
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 font-['Nunito',sans-serif]">
      <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-[#E5DED0] shadow-2xl relative space-y-5 max-h-[90vh] overflow-y-auto">
        
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-slate-100 text-[#4A5A52]"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Header */}
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#0E7A4F] text-white flex items-center justify-center font-black text-xs">
              HM
            </div>
            <h2 className="text-base font-black text-[#14231C]">
              {mode === 'login' ? 'Welcome Back' : 'Create an Account'}
            </h2>
          </div>
          <p className="text-xs text-[#4A5A52]">
            {mode === 'login'
              ? 'Sign in to access bookings, chat with artisans, and track orders.'
              : 'Join the verified Ikorodu neighbourhood marketplace.'}
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="flex bg-[#FAF8F5] p-1 rounded-xl border border-[#E5DED0]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setStep(1);
            }}
            className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
              mode === 'login'
                ? 'bg-[#0E7A4F] text-white shadow-xs'
                : 'text-[#4A5A52] hover:text-[#14231C]'
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setStep(1);
            }}
            className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
              mode === 'register'
                ? 'bg-[#0E7A4F] text-white shadow-xs'
                : 'text-[#4A5A52] hover:text-[#14231C]'
            }`}
          >
            Sign Up
          </button>
        </div>

        {/* LOGIN MODE */}
        {mode === 'login' && (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            {magicLinkSent ? (
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-center space-y-2">
                <Check className="w-8 h-8 text-[#0E7A4F] mx-auto" />
                <h3 className="text-sm font-black text-[#0E7A4F]">Magic Link Sent!</h3>
                <p className="text-xs text-slate-700">
                  We sent a sign-in link to <strong>{loginEmail}</strong>. Click it on this device to log in instantly.
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setMagicLinkSent(false)}
                >
                  Back to Password Login
                </Button>
              </div>
            ) : (
              <>
                <Field
                  label="Email Address"
                  type="email"
                  required
                  placeholder="e.g. max@example.com"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                />

                {!useMagicLink && (
                  <Field
                    label="Password"
                    type="password"
                    required
                    placeholder="••••••••"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                  />
                )}

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => setUseMagicLink(!useMagicLink)}
                    className="font-bold text-[#0E7A4F] hover:underline"
                  >
                    {useMagicLink ? 'Use password instead' : 'Email me a Magic Link'}
                  </button>

                  <span className="text-[11px] text-[#4A5A52]">
                    SMS off (Free tier)
                  </span>
                </div>

                <Button fullWidth variant="primary" type="submit">
                  {useMagicLink ? 'Send Magic Link' : 'Sign In'}
                </Button>
              </>
            )}

            {/* Quick Demo Shortcuts */}
            <div className="pt-3 border-t border-[#E5DED0] space-y-2">
              <span className="text-[10px] font-black uppercase text-[#4A5A52] tracking-wider block text-center">
                Instant Demo Access
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleQuickDemoLogin('customer')}
                  className="p-2 rounded-xl bg-[#FAF8F5] border border-[#E5DED0] text-[11px] font-bold text-[#14231C] hover:bg-emerald-50 text-center"
                >
                  Customer Max
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickDemoLogin('provider')}
                  className="p-2 rounded-xl bg-[#FAF8F5] border border-[#E5DED0] text-[11px] font-bold text-[#14231C] hover:bg-emerald-50 text-center"
                >
                  Artisan Jerry
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickDemoLogin('admin')}
                  className="p-2 rounded-xl bg-[#FAF8F5] border border-[#E5DED0] text-[11px] font-bold text-[#14231C] hover:bg-emerald-50 text-center"
                >
                  Admin Guard
                </button>
              </div>
            </div>
          </form>
        )}

        {/* SIGN UP 4-STEP WIZARD */}
        {mode === 'register' && (
          <form onSubmit={handleRegisterNext} className="space-y-4">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#4A5A52] pb-2 border-b border-[#E5DED0]">
              <span>Step {step} of 4</span>
              <span>
                {step === 1 && 'Goal'}
                {step === 2 && 'Account Info'}
                {step === 3 && 'Provider Profile'}
                {step === 4 && 'Location Setup'}
              </span>
            </div>

            {/* STEP 1: GOAL */}
            {step === 1 && (
              <div className="space-y-3">
                <span className="text-xs font-bold text-[#14231C] block">
                  What would you like to do on Handy Man?
                </span>

                <div
                  onClick={() => setRegGoal('customer')}
                  className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 ${
                    regGoal === 'customer'
                      ? 'border-[#0E7A4F] bg-[#E7F3EC]/50 ring-2 ring-[#0E7A4F]/20'
                      : 'border-[#E5DED0] hover:bg-[#FAF8F5]'
                  }`}
                >
                  <div className="w-8 h-8 rounded-xl bg-white border border-[#E5DED0] flex items-center justify-center text-[#0E7A4F] shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-[#14231C]">Hire Artisans & Buy Goods</h4>
                    <p className="text-[11px] text-[#4A5A52] mt-0.5">
                      Find verified local barbers, mechanics, and produce sellers in Ikorodu.
                    </p>
                  </div>
                </div>

                <div
                  onClick={() => setRegGoal('provider')}
                  className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 ${
                    regGoal === 'provider'
                      ? 'border-[#0E7A4F] bg-[#E7F3EC]/50 ring-2 ring-[#0E7A4F]/20'
                      : 'border-[#E5DED0] hover:bg-[#FAF8F5]'
                  }`}
                >
                  <div className="w-8 h-8 rounded-xl bg-white border border-[#E5DED0] flex items-center justify-center text-[#0E7A4F] shrink-0">
                    <Store className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-[#14231C]">Offer Services or Sell Goods</h4>
                    <p className="text-[11px] text-[#4A5A52] mt-0.5">
                      Register your workshop, salon, stall, or mobile service for Ikorodu neighbors.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: ACCOUNT CREDENTIALS */}
            {step === 2 && (
              <div className="space-y-3">
                <Field
                  label="Full Name"
                  required
                  placeholder="e.g. Babatunde Max"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
                <Field
                  label="Email Address"
                  type="email"
                  required
                  placeholder="e.g. max@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Field
                  label="Phone Number (Private)"
                  type="tel"
                  required
                  placeholder="0803 000 0000"
                  helperText="Never shown publicly; used only for verified masked calling."
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                <Field
                  label="Password"
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            )}

            {/* STEP 3: PROVIDER DETAILS */}
            {step === 3 && (
              <div className="space-y-3">
                <Field
                  label="Business / Brand Name"
                  required
                  placeholder="e.g. Tunde Royal Electric Clinic"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                />

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#14231C]">Primary Trade Category</label>
                  <select
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      if (e.target.value === 'barber') setBuildingType('barbershop');
                      else if (e.target.value === 'chemist') setBuildingType('chemist');
                      else if (e.target.value === 'generator') setBuildingType('generator_shop');
                      else if (e.target.value === 'produce') setBuildingType('market_stall');
                      else if (e.target.value === 'plumber') setBuildingType('workshop');
                      else if (e.target.value === 'tailor') setBuildingType('tailor');
                      else if (e.target.value === 'salon') setBuildingType('salon');
                    }}
                    className="w-full p-2.5 bg-[#FAF8F5] border border-[#E5DED0] rounded-xl text-xs font-bold text-[#14231C]"
                  >
                    <option value="barber">Barbershop & Grooming</option>
                    <option value="chemist">Pharmacy & Chemist</option>
                    <option value="generator">Generator Repair & Sales</option>
                    <option value="produce">Farm Produce & Bitter Leaf</option>
                    <option value="plumber">Plumber & Pipe Works</option>
                    <option value="tailor">Tailoring & Native Wears</option>
                    <option value="salon">Hair Salon & Braids</option>
                    <option value="mechanic">Auto Mechanic Workshop</option>
                    <option value="electronics">Phones & Electronics</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#14231C]">Map Building Silhouette</label>
                  <div className="flex items-center gap-3 p-2 bg-[#FAF8F5] rounded-xl border border-[#E5DED0]">
                    <img
                      src={`/buildings/${buildingType}_medium.svg`}
                      alt={buildingType}
                      className="w-10 h-10 object-contain"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-[#14231C] capitalize block">{buildingType.replace('_', ' ')}</span>
                      <span className="text-[11px] text-[#4A5A52]">Silhouette placed on the Ikorodu cartoon map</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4: LOCATION SETUP */}
            {step === 4 && (
              <div className="space-y-4">
                <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-xs space-y-2">
                  <div className="flex items-center gap-1.5 text-[#0E7A4F] font-black">
                    <MapPin className="w-4 h-4" />
                    <span>Why We Ask for Your Location</span>
                  </div>
                  <p className="text-slate-700 leading-relaxed">
                    Handy Man connects you exclusively with verified artisans within walking or fast bike distance in <strong>Ikorodu</strong>. Your exact GPS is never displayed to other users without consent.
                  </p>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#14231C]">Select Your Ikorodu Area</label>
                  <select
                    value={selectedArea}
                    onChange={(e) => setSelectedArea(e.target.value)}
                    className="w-full p-2.5 bg-[#FAF8F5] border border-[#E5DED0] rounded-xl text-xs font-bold text-[#14231C]"
                  >
                    <option value="Ikorodu Garage">Ikorodu Garage</option>
                    <option value="Benson Bus Stop">Benson Bus Stop</option>
                    <option value="Agric Roundabout">Agric Roundabout</option>
                    <option value="Sabo Market">Sabo Market</option>
                    <option value="Ebute Jetty Road">Ebute Jetty Road</option>
                    <option value="Grammar School">Grammar School</option>
                    <option value="Ayangburen Market">Ayangburen Market</option>
                    <option value="Ita Elewa">Ita Elewa</option>
                    <option value="Ogolonto">Ogolonto</option>
                  </select>
                </div>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              {step > 1 && (
                <Button
                  variant="secondary"
                  type="button"
                  onClick={() => setStep(step === 4 && regGoal === 'customer' ? 2 : step - 1)}
                >
                  Back
                </Button>
              )}
              <Button fullWidth variant="primary" type="submit">
                {step === 4 ? 'Complete Registration' : 'Continue'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
