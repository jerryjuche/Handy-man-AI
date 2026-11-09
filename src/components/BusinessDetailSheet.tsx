import React from 'react';
import { Business, ProductItem, ServiceItem } from '../types';
import { formatNaira } from '../utils/rules';
import { 
  X, 
  CheckCircle2, 
  Star, 
  Phone, 
  MessageSquare, 
  Sparkles, 
  ShieldAlert, 
  Truck, 
  Store, 
  MapPin, 
  Calendar,
  ShoppingBag,
  ExternalLink,
  Info
} from 'lucide-react';

interface BusinessDetailSheetProps {
  business: Business;
  onClose: () => void;
  onInitiateCall: (business: Business) => void;
  onOpenChat: (business: Business) => void;
  onRequestQuote: (business: Business, service?: ServiceItem) => void;
  onSelectProduct: (business: Business, product: ProductItem) => void;
  onOpenReportModal: (business: Business) => void;
}

export const BusinessDetailSheet: React.FC<BusinessDetailSheetProps> = ({
  business,
  onClose,
  onInitiateCall,
  onOpenChat,
  onRequestQuote,
  onSelectProduct,
  onOpenReportModal,
}) => {
  const getStatusBadge = () => {
    if (business.status === 'available') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          Available Now
        </span>
      );
    }
    if (business.status === 'busy') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-bold border border-amber-200">
          <span className="w-2 h-2 rounded-full bg-amber-500" />
          Busy on Job
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold border border-slate-300">
        <span className="w-2 h-2 rounded-full bg-slate-400" />
        Offline
      </span>
    );
  };

  const getLocationModeLabel = () => {
    if (business.locationMode === 'exact') return 'Physical Shop / Workshop';
    if (business.locationMode === 'stall') return 'Market Stall';
    if (business.locationMode === 'mobile') return 'Mobile / WhatsApp Seller';
    return 'Area Only (Come-to-you)';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-lg bg-[#F6F1E7] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden border border-[#E5DED0]">
        
        {/* Header with Business Building Illustration */}
        <div className="relative px-5 pt-5 pb-4 bg-white border-b border-[#E5DED0]">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-[#4A5A52] hover:text-[#14231C] rounded-xl hover:bg-slate-100 transition-colors"
            aria-label="Close details"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-start gap-3.5">
            <div className="w-16 h-16 rounded-2xl bg-[#F6F1E7] border border-[#E5DED0] flex items-center justify-center p-1 shrink-0 shadow-xs">
              <img
                src={`/buildings/${business.buildingType}_${business.completedJobs >= 20 ? 'tall' : business.completedJobs >= 5 ? 'medium' : 'small'}.svg`}
                alt={business.brandName}
                className="w-13 h-13 object-contain"
              />
            </div>

            <div className="flex-1 pr-6">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                {getStatusBadge()}
                {business.verified && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0E7A4F]/10 text-[#0E7A4F] text-xs font-extrabold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Verified
                  </span>
                )}
                {business.delivers && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-bold">
                    <Truck className="w-3.5 h-3.5" />
                    Delivers
                  </span>
                )}
              </div>

              <h2 className="text-lg font-black text-[#14231C] leading-snug">
                {business.brandName}
              </h2>

              <div className="flex items-center gap-2 mt-1 text-xs text-[#4A5A52]">
                <span className="font-bold flex items-center gap-1 text-[#14231C]">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                  {business.ratingAvg.toFixed(1)} ({business.ratingCount} reviews)
                </span>
                <span>·</span>
                <span>{business.completedJobs} completed jobs</span>
              </div>
            </div>
          </div>

          {/* Area & Location Privacy Badge with Landmark */}
          <div className="mt-3.5 flex flex-col gap-1 text-xs text-[#4A5A52] bg-[#F6F1E7] p-2.5 rounded-xl border border-[#E5DED0]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-black text-[#14231C]">
                <MapPin className="w-4 h-4 text-[#0E7A4F] shrink-0" />
                <span>{business.publicAreaName}, Ikorodu</span>
              </div>
              <span className="font-bold text-[11px] text-[#4A5A52] bg-white/80 px-2 py-0.5 rounded-lg border border-[#E5DED0]">
                {getLocationModeLabel()}
              </span>
            </div>
            {business.nearestLandmark && (
              <div className="text-[11px] font-extrabold text-emerald-800 flex items-center gap-1 pl-5">
                <span>Landmark:</span>
                <span className="text-[#14231C]">{business.nearestLandmark}</span>
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* About Bio */}
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#4A5A52] mb-1.5">
              About This Artisan / Business
            </h3>
            <p className="text-sm text-[#14231C] leading-relaxed bg-white p-3.5 rounded-2xl border border-[#E5DED0]">
              {business.about}
            </p>
          </div>

          {/* Verification Progress Card */}
          <div className="bg-white p-3.5 rounded-2xl border border-[#E5DED0] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#14231C]">Verification Status</span>
              <span className="font-extrabold text-[#0E7A4F]">
                {business.verified ? 'Fully Verified' : 'In Progress (3 criteria)'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px] text-center pt-1">
              <div className="bg-[#F6F1E7] p-2 rounded-xl">
                <span className="block font-black text-[#14231C]">{Math.min(5, business.completedJobs)}/5</span>
                <span className="text-[#4A5A52]">Jobs Target (5/5)</span>
              </div>
              <div className="bg-[#F6F1E7] p-2 rounded-xl">
                <span className="block font-black text-[#14231C]">{business.ratingAvg}★</span>
                <span className="text-[#4A5A52]">Min 4.0 Avg</span>
              </div>
              <div className="bg-[#F6F1E7] p-2 rounded-xl">
                <span className="block font-black text-[#14231C]">{business.openReportsCount}</span>
                <span className="text-[#4A5A52]">Open Reports</span>
              </div>
            </div>
          </div>

          {/* Services List (Quote-based: NO fixed prices!) */}
          {business.services.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#4A5A52]">
                  Available Services
                </h3>
                <span className="text-[11px] font-bold text-[#0E7A4F]">Quote-based only</span>
              </div>

              <div className="space-y-2">
                {business.services.map((srv) => (
                  <div
                    key={srv.id}
                    className="p-3.5 bg-white rounded-2xl border border-[#E5DED0] flex items-center justify-between gap-3 shadow-xs"
                  >
                    <div>
                      <h4 className="text-sm font-bold text-[#14231C]">{srv.name}</h4>
                      <p className="text-xs text-[#4A5A52] mt-0.5">{srv.description}</p>
                      <span className="inline-block mt-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md">
                        Price agreed via call or quote
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRequestQuote(business, srv)}
                      className="px-3 py-2 rounded-xl bg-[#0E7A4F] text-white text-xs font-extrabold hover:bg-[#0A5E3C] whitespace-nowrap shadow-xs transition-colors"
                    >
                      Get Quote
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Goods & Products Catalogue (Prices in Naira ₦) */}
          {business.products.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#4A5A52]">
                  Shop Catalogue & Goods
                </h3>
                <span className="text-[11px] font-bold text-[#4A5A52]">
                  {business.products.length} in stock
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {business.products.map((prod) => (
                  <div
                    key={prod.id}
                    onClick={() => onSelectProduct(business, prod)}
                    className="p-3 bg-white rounded-2xl border border-[#E5DED0] hover:border-[#0E7A4F] cursor-pointer transition-colors shadow-xs flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-[10px] uppercase font-bold text-[#4A5A52] tracking-wider">
                          {prod.category}
                        </span>
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                          {prod.stock} left
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-[#14231C] line-clamp-1">{prod.name}</h4>
                    </div>

                    <div className="mt-3 flex items-center justify-between pt-2 border-t border-slate-100">
                      <span className="text-sm font-black text-[#0E7A4F]">
                        {formatNaira(prod.priceKobo / 100)}
                      </span>
                      <button
                        type="button"
                        className="px-2.5 py-1 rounded-lg bg-[#0E7A4F]/10 text-[#0E7A4F] text-xs font-extrabold hover:bg-[#0E7A4F] hover:text-white transition-colors"
                      >
                        Order
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Privacy Guarantee Note */}
          <div className="p-3 bg-[#E7F3EC] rounded-2xl border border-[#0E7A4F]/20 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[#0E7A4F] shrink-0 mt-0.5" />
            <p className="text-xs text-[#0A5E3C] leading-relaxed">
              <strong>Private In-App Calls:</strong> Calls and chats are private. Numbers are never exposed to customers or providers; only store name or username is displayed.
            </p>
          </div>
        </div>

        {/* Primary Action Buttons Bar */}
        <div className="p-4 bg-white border-t border-[#E5DED0] flex items-center gap-2">
          {/* Call Artisan (Primary) */}
          <button
            type="button"
            onClick={() => onInitiateCall(business)}
            className="flex-1 py-3 px-4 rounded-2xl bg-[#0E7A4F] text-white font-extrabold text-sm shadow-md hover:bg-[#0A5E3C] flex items-center justify-center gap-2 active:scale-98 transition-all"
          >
            <Phone className="w-4 h-4" />
            <span>Call Artisan</span>
          </button>

          {/* Chat with Artisan */}
          <button
            type="button"
            onClick={() => onOpenChat(business)}
            className="py-3 px-4 rounded-2xl bg-[#F6F1E7] border border-[#E5DED0] text-[#14231C] font-extrabold text-sm hover:bg-white flex items-center justify-center gap-1.5 transition-colors"
            aria-label="Chat with artisan"
          >
            <MessageSquare className="w-4 h-4 text-[#0E7A4F]" />
            <span>Chat</span>
          </button>

          {/* Report or Block Button */}
          <button
            type="button"
            onClick={() => onOpenReportModal(business)}
            className="p-3 rounded-2xl bg-[#F6F1E7] border border-[#E5DED0] text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors"
            aria-label="Report or block business"
            title="Report or Block"
          >
            <ShieldAlert className="w-4 h-4" />
          </button>
        </div>

      </div>
    </div>
  );
};
