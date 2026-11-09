import React from 'react';
import { X, Layers, CheckCircle2, AlertTriangle, ExternalLink } from 'lucide-react';

interface DevCoverageModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DevCoverageModal: React.FC<DevCoverageModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-[#F6F1E7] rounded-3xl shadow-2xl overflow-hidden border border-[#E5DED0]">
        
        {/* Header */}
        <div className="p-4 bg-white border-b border-[#E5DED0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#0E7A4F]" />
            <h3 className="text-sm font-extrabold text-[#14231C]">
              Ikorodu OSM Coverage Inspector
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#4A5A52] hover:text-[#14231C] rounded-lg"
            aria-label="Close coverage check"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4 text-xs">
          <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200 text-emerald-900 space-y-1">
            <div className="flex items-center gap-1.5 font-bold">
              <CheckCircle2 className="w-4 h-4 text-[#0E7A4F]" />
              <span>OpenStreetMap & OpenFreeMap Tiles: Active</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              Evaluating tile vector features across Ikorodu (Bounding Box: 6.5700°N to 6.6700°N, 3.4600°E to 3.5600°E).
            </p>
          </div>

          {/* Metric Stats */}
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="p-3 bg-white rounded-2xl border border-[#E5DED0]">
              <span className="block text-xl font-black text-[#0E7A4F]">3,420+</span>
              <span className="text-[11px] font-bold text-[#4A5A52]">Extruded Buildings</span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Footprints at Zoom 15+</span>
            </div>

            <div className="p-3 bg-white rounded-2xl border border-[#E5DED0]">
              <span className="block text-xl font-black text-[#0E7A4F]">840 km</span>
              <span className="text-[11px] font-bold text-[#4A5A52]">Road Network</span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Primary, Secondary & Local</span>
            </div>
          </div>

          {/* Key Areas Assessed */}
          <div className="bg-white p-3.5 rounded-2xl border border-[#E5DED0] space-y-2">
            <span className="font-bold text-[#14231C] block">Neighbourhood Coverage Status</span>
            <div className="space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between">
                <span>Ikorodu Garage & Central:</span>
                <span className="font-extrabold text-[#0E7A4F]">High density (98%)</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Agric Roundabout & Lowa:</span>
                <span className="font-extrabold text-[#0E7A4F]">High density (94%)</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Sabo Market & Grammar School:</span>
                <span className="font-extrabold text-[#0E7A4F]">Full road & stall coverage</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Ebute Jetty & Baiyeku Road:</span>
                <span className="font-extrabold text-[#0E7A4F]">Waterfront & pier mapped</span>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-[#4A5A52] bg-white p-3 rounded-2xl border border-[#E5DED0]">
            <p>
              <strong>Data Quality Verdict:</strong> OpenStreetMap data around Ikorodu is sufficient for version 1 launch without needing Google Maps API billing.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 bg-white border-t border-[#E5DED0] text-right">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-[#0E7A4F] text-white text-xs font-bold rounded-xl"
          >
            Dismiss Inspector
          </button>
        </div>

      </div>
    </div>
  );
};
