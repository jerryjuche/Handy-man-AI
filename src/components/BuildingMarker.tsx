import React from 'react';
import { Business } from '../types';
import { calculateBuildingSize } from '../utils/rules';
import { 
  Scissors, 
  PlusCircle, 
  Zap, 
  Store, 
  Wrench, 
  Utensils, 
  Sparkles, 
  Smartphone, 
  ShoppingBag, 
  Compass, 
  MapPin,
  CheckCircle2,
  DollarSign
} from 'lucide-react';

interface BuildingMarkerProps {
  business: Business;
  onClick: (business: Business) => void;
  isSelected?: boolean;
}

export const BuildingMarker: React.FC<BuildingMarkerProps> = ({
  business,
  onClick,
  isSelected,
}) => {
  const size = calculateBuildingSize(business.completedJobs);
  const isNoShop = !business.hasShop;

  // Floating category icon helper
  const renderCategoryIcon = () => {
    const cat = business.categories[0] || '';
    if (cat === 'barber') return <Scissors className="w-3.5 h-3.5 text-blue-600" />;
    if (cat === 'chemist') return <PlusCircle className="w-3.5 h-3.5 text-emerald-600" />;
    if (cat === 'generator_repair') return <Zap className="w-3.5 h-3.5 text-amber-600" />;
    if (cat === 'groceries') return <ShoppingBag className="w-3.5 h-3.5 text-teal-600" />;
    if (cat === 'mechanic') return <Wrench className="w-3.5 h-3.5 text-slate-700" />;
    if (cat === 'food') return <Utensils className="w-3.5 h-3.5 text-red-600" />;
    if (cat === 'salon') return <Sparkles className="w-3.5 h-3.5 text-purple-600" />;
    if (cat === 'phone_repair' || cat === 'electrician') return <Smartphone className="w-3.5 h-3.5 text-cyan-600" />;
    if (cat === 'perfume') return <Compass className="w-3.5 h-3.5 text-pink-600" />;
    return <Store className="w-3.5 h-3.5 text-emerald-700" />;
  };

  // Tint shifts redder as verification progress and completed jobs grow
  const getVerificationTint = () => {
    if (!business.verified) return '';
    if (business.completedJobs >= 25) return 'filter drop-shadow-[0_4px_8px_rgba(217,56,30,0.45)] saturate-125';
    return 'filter drop-shadow-[0_4px_8px_rgba(14,122,79,0.35)]';
  };

  const getStatusDot = () => {
    if (business.status === 'available') return 'bg-emerald-500 ring-2 ring-white';
    if (business.status === 'busy') return 'bg-amber-500 ring-2 ring-white';
    return 'bg-slate-400 ring-2 ring-white';
  };

  // If no-shop seller (Section 5.3): ONE shared pin labelled Brand (Category)
  if (isNoShop) {
    return (
      <button
        type="button"
        onClick={() => onClick(business)}
        className={`group relative flex flex-col items-center focus:outline-none transition-transform ${
          isSelected ? 'scale-110 z-30' : 'hover:scale-105 z-10'
        }`}
        aria-label={`Open ${business.brandName}`}
      >
        <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white shadow-md border border-[#0E7A4F]/30 text-xs font-bold text-[#14231C]">
          <MapPin className="w-3.5 h-3.5 text-[#0E7A4F]" />
          <span className="truncate max-w-[130px]">{business.brandName}</span>
          <span className={`w-2 h-2 rounded-full ${getStatusDot()}`} />
        </div>
        <div className="w-1.5 h-2 bg-[#0E7A4F] mx-auto rounded-b" />
      </button>
    );
  }

  // Illustrated 3D cartoon building marker
  const svgPath = `/buildings/${business.buildingType}_${size}.svg`;

  return (
    <button
      type="button"
      onClick={() => onClick(business)}
      className={`group relative flex flex-col items-center focus:outline-none transition-all duration-200 ${
        isSelected ? 'scale-115 z-30 -translate-y-1' : 'hover:scale-105 z-10'
      }`}
      aria-label={`View ${business.brandName}, ${business.buildingType}`}
    >
      {/* Floating Category Icon and Status Badge */}
      <div className="absolute -top-3 flex items-center gap-1 z-20">
        <div className="w-7 h-7 rounded-full bg-white shadow-md border border-slate-200 flex items-center justify-center transition-transform group-hover:-translate-y-0.5">
          {renderCategoryIcon()}
        </div>
        <span className={`w-2.5 h-2.5 rounded-full ${getStatusDot()}`} />
      </div>

      {/* Isometric Illustrated Building SVG */}
      <div className={`relative transition-all ${getVerificationTint()}`}>
        <img
          src={svgPath}
          alt={business.brandName}
          className="select-none pointer-events-none transition-all duration-200"
          style={{
            width: size === 'tall' ? 68 : size === 'medium' ? 60 : 52,
            height: size === 'tall' ? 78 : size === 'medium' ? 66 : 56,
          }}
        />

        {/* Verified Badge Icon on Building if verified */}
        {business.verified && (
          <div className="absolute bottom-1.5 right-1 w-4 h-4 bg-[#0E7A4F] text-white rounded-full flex items-center justify-center shadow-sm">
            <CheckCircle2 className="w-3 h-3" />
          </div>
        )}
      </div>

      {/* Building Label */}
      <div className="mt-0.5 max-w-[110px] text-center">
        <span className="inline-block px-1.5 py-0.5 text-[10px] font-semibold text-[#14231C] bg-white/95 rounded shadow-xs truncate border border-[#14231C]/10 backdrop-blur-xs">
          {business.brandName.replace('[Sample] ', '')}
        </span>
      </div>
    </button>
  );
};
