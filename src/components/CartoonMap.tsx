import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import * as maplibregl from 'maplibre-gl';
import { Business } from '../types';
import { 
  Sparkles, 
  Layers, 
  ZoomIn, 
  ZoomOut, 
  Navigation,
  MapPin,
  AlertCircle,
  RotateCcw,
  CheckCircle2,
  Store,
  Mic,
  Crosshair
} from 'lucide-react';
import { Button } from '../shared/ui/Button';

interface CartoonMapProps {
  businesses: Business[];
  selectedBusiness: Business | null;
  onSelectBusiness: (business: Business) => void;
  activeCategory: string;
  onSelectCategory: (cat: string) => void;
  onOpenCoverageCheck: () => void;
  onOpenVoiceModal: () => void;
  voiceTapsRemaining: number;
}

// Ikorodu center coordinates
const IKORODU_CENTER = {
  lng: 3.5105,
  lat: 6.6194,
};

// Ikorodu bounds lock (strict boundary to keep pilot contained)
const IKORODU_BOUNDS: [number, number, number, number] = [
  3.4400, 6.5500, // Southwest coords [lng, lat]
  3.5800, 6.6900  // Northeast coords [lng, lat]
];

// Area Centroids for mobile & area-only providers
const AREA_CENTROIDS: Record<string, [number, number]> = {
  'Ikorodu Garage': [3.5105, 6.6192],
  'Benson Bus Stop': [3.5080, 6.6165],
  'Benson': [3.5080, 6.6165],
  'Agric Roundabout': [3.5142, 6.6231],
  'Agric': [3.5142, 6.6231],
  'Sabo Market': [3.5175, 6.6205],
  'Ebute Jetty Road': [3.5120, 6.6150],
  'Ebute': [3.5120, 6.6150],
  'Grammar School': [3.5188, 6.6219],
  'Ipakodo': [3.5201, 6.6258],
  'Ikorodu Central': [3.5115, 6.6184],
  'Ogolonto': [3.5041, 6.6112],
  'Lowa Estate': [3.5160, 6.6280],
  'Ayangburen Market': [3.5130, 6.6195],
  'Ita Elewa': [3.5110, 6.6178],
  'Igboro Elepe': [3.5350, 6.6025],
  'Elepe': [3.5350, 6.6025],
};

// Prominent Ikorodu & Igboro Elepe Landmarks & Bus Stops
export const IKORODU_LANDMARKS = [
  { id: 'lm-elepe-junc', name: 'Elepe Junction (Ijede Rd)', coordinates: [3.5350, 6.6025] as [number, number], tag: 'Major Junction' },
  { id: 'lm-elepe-hall', name: 'Elepe Community Town Hall', coordinates: [3.5365, 6.6030] as [number, number], tag: 'Landmark' },
  { id: 'lm-elepe-ogunlesi', name: 'Ogunlesi Bus Stop (Elepe)', coordinates: [3.5330, 6.6015] as [number, number], tag: 'Bus Stop' },
  { id: 'lm-elepe-health', name: 'Igboro Elepe Health Centre', coordinates: [3.5380, 6.6040] as [number, number], tag: 'Community Hub' },
  { id: 'lm-gberigbe', name: 'Gberigbe Junction (Near Elepe)', coordinates: [3.5450, 6.6080] as [number, number], tag: 'Junction' },
  { id: 'lm-benson', name: 'Benson Bus Stop (Lagos Rd)', coordinates: [3.5080, 6.6165] as [number, number], tag: 'Major Stop' },
  { id: 'lm-garage', name: 'Ikorodu Garage Roundabout', coordinates: [3.5105, 6.6192] as [number, number], tag: 'Central Depot' },
  { id: 'lm-palace', name: 'Ayangburen Palace', coordinates: [3.5125, 6.6180] as [number, number], tag: 'Palace' },
  { id: 'lm-sabo', name: 'Sabo Market Junction', coordinates: [3.5175, 6.6210] as [number, number], tag: 'Market' },
  { id: 'lm-agric', name: 'Agric Bus Stop', coordinates: [3.4980, 6.6120] as [number, number], tag: 'Bus Stop' },
  { id: 'lm-ebute', name: 'Ebute Ferry Jetty', coordinates: [3.5160, 6.6110] as [number, number], tag: 'Waterway' },
  { id: 'lm-ogolonto', name: 'Ogolonto Bus Stop', coordinates: [3.4880, 6.6080] as [number, number], tag: 'Major Stop' },
  { id: 'lm-ita-elewa', name: 'Ita Elewa Roundabout', coordinates: [3.5110, 6.6178] as [number, number], tag: 'Junction' },
];

const CATEGORIES = [
  { id: 'all', label: 'All Services & Shops' },
  { id: 'produce', label: 'Bitter Leaf & Veggies' },
  { id: 'barber', label: 'Barber' },
  { id: 'chemist', label: 'Chemist' },
  { id: 'generator_shop', label: 'Generators' },
  { id: 'market_stall', label: 'Market & Foodstuff' },
  { id: 'food_spot', label: 'Food Canteens' },
  { id: 'workshop', label: 'Mechanics' },
  { id: 'plumber', label: 'Plumbers' },
  { id: 'salon', label: 'Salons' },
  { id: 'electronics', label: 'Phones & Gadgets' },
  { id: 'tailor', label: 'Tailors' },
  { id: 'delivers_only', label: 'Delivers to You' },
];


export const CartoonMap: React.FC<CartoonMapProps> = ({
  businesses,
  selectedBusiness,
  onSelectBusiness,
  activeCategory,
  onSelectCategory,
  onOpenCoverageCheck,
  onOpenVoiceModal,
  voiceTapsRemaining,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  const [mapStatus, setMapStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [currentZoom, setCurrentZoom] = useState<number>(14.8);
  const [retryCount, setRetryCount] = useState<number>(0);

  // Filter businesses based on selected category
  const filteredBusinesses = useMemo(() => {
    return businesses.filter((b) => {
      if (activeCategory === 'all') return true;
      if (activeCategory === 'delivers_only') return b.delivers;
      if (activeCategory === 'produce') {
        return b.categories.includes('produce') || b.buildingType === 'market_stall';
      }
      return b.categories.includes(activeCategory) || b.buildingType === activeCategory;
    });
  }, [businesses, activeCategory]);

  // Clean street names & POI icons from MapLibre style layers:
  // IMPORTANT: When zoom >= 13.5, KEEP street names, transit, and road labels visible so users can orient themselves!
  const filterStyleLayers = useCallback((map: maplibregl.Map) => {
    try {
      const currentMapZoom = map.getZoom();
      const layers = map.getStyle().layers || [];
      layers.forEach((layer) => {
        const id = layer.id.toLowerCase();
        if (layer.type === 'symbol') {
          const isAreaName = 
            id.includes('neighbourhood') || 
            id.includes('suburb') || 
            id.includes('place_') || 
            id.includes('locality') ||
            id.includes('village');

          const isStreetOrRoad = 
            id.includes('road') || 
            id.includes('street') || 
            id.includes('transit') || 
            id.includes('highway');

          // Keep area names always; keep street/road names when zoomed in (>= 13.5)
          if (isAreaName || (isStreetOrRoad && currentMapZoom >= 13.5)) {
            try {
              map.setLayoutProperty(layer.id, 'visibility', 'visible');
            } catch {}
          } else if (id.includes('poi') || id.includes('shield')) {
            // Hide cluttered foreign generic POIs
            try {
              map.setLayoutProperty(layer.id, 'visibility', 'none');
            } catch {}
          }
        }
      });
    } catch {}
  }, []);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    setMapStatus('loading');
    setErrorMessage('');

    let isCancelled = false;
    const styleUrl = 'https://tiles.openfreemap.org/styles/positron';

    try {
      const map = new maplibregl.Map({
        container: mapContainerRef.current,
        style: styleUrl,
        center: [IKORODU_CENTER.lng, IKORODU_CENTER.lat],
        zoom: 14.8,
        pitch: 45,
        bearing: -10,
        maxBounds: IKORODU_BOUNDS,
        minZoom: 12,
        maxZoom: 18.5,
        attributionControl: false,
      });

      mapInstanceRef.current = map;
      (window as any).__map = map;

      let loadTimeout: any = null;
      let isReady = false;

      const markReady = () => {
        if (isCancelled || isReady) return;
        isReady = true;
        if (loadTimeout) {
          clearTimeout(loadTimeout);
          loadTimeout = null;
        }
        setMapStatus('ready');
        filterStyleLayers(map);
        map.resize();
      };

      map.on('load', markReady);
      map.on('styledata', () => {
        if (isCancelled) return;
        filterStyleLayers(map);
        if (!isReady && map.isStyleLoaded()) {
          markReady();
        }
      });

      if (map.loaded() || map.isStyleLoaded()) {
        markReady();
      }

      map.on('zoom', () => {
        if (isCancelled) return;
        const z = map.getZoom();
        setCurrentZoom(z);
        filterStyleLayers(map);
      });

      map.on('error', (e) => {
        if (e && e.error && e.error.message && !e.error.message.includes('404')) {
          console.warn('MapLibre event:', e.error.message);
        }
      });

      loadTimeout = setTimeout(() => {
        if (isCancelled || isReady) return;
        if (map.isStyleLoaded() || map.loaded()) {
          markReady();
        } else {
          // If vector tiles are slow, don't crash the map if we can still show landmarks and markers
          console.warn('MapLibre load delayed, forcing ready state for interactive markers');
          markReady();
        }
      }, 9000);

      return () => {
        isCancelled = true;
        if (loadTimeout) {
          clearTimeout(loadTimeout);
        }
        map.remove();
        mapInstanceRef.current = null;
      };
    } catch (err: any) {
      setMapStatus('error');
      setErrorMessage(err?.message || 'WebGL not supported on this device.');
    }
  }, [retryCount, filterStyleLayers]);

  // RENDER ORIGINAL 3D ISOMETRIC BUILDING ILLUSTRATIONS ON THE MAP
  // Uses authentic high-fidelity SVG building scene diagrams from /public/buildings/
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || mapStatus !== 'ready') return;

    // Clear previous building markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    // Render each filtered business building
    filteredBusinesses.forEach((b) => {
      // Determine exact coordinate
      let lng = b.lng;
      let lat = b.lat;
      if (b.locationMode === 'area_only' || b.locationMode === 'mobile') {
        const centroid = AREA_CENTROIDS[b.publicAreaName] || [IKORODU_CENTER.lng, IKORODU_CENTER.lat];
        lng = centroid[0];
        lat = centroid[1];
      }

      const sizeTier: 'small' | 'medium' | 'tall' = 
        b.completedJobs >= 20 ? 'tall' : b.completedJobs >= 5 ? 'medium' : 'small';
      const isSelected = selectedBusiness?.id === b.id;

      // Marker container
      const el = document.createElement('div');
      el.className = 'cursor-pointer select-none group flex flex-col items-center transition-transform duration-200';
      el.style.transformOrigin = 'bottom center';
      if (isSelected) {
        el.style.transform = 'scale(1.22)';
        el.style.zIndex = '50';
      }

      // 1. Original 3D Isometric Building Illustration
      const buildingWrap = document.createElement('div');
      buildingWrap.className = 'relative flex items-center justify-center';

      const img = document.createElement('img');
      img.src = `/buildings/${b.buildingType}_${sizeTier}.svg`;
      img.alt = b.brandName;
      img.className = `select-none pointer-events-none filter drop-shadow-md transition-transform duration-200 ${
        sizeTier === 'tall' 
          ? 'w-14 h-14 sm:w-16 sm:h-16' 
          : sizeTier === 'medium' 
          ? 'w-12 h-12 sm:w-14 sm:h-14' 
          : 'w-10 h-10 sm:w-12 sm:h-12'
      }`;
      buildingWrap.appendChild(img);

      // Selection pulse ring
      if (isSelected) {
        const ring = document.createElement('div');
        ring.className = 'absolute -inset-1 rounded-full border-2 border-[#0E7A4F] animate-ping pointer-events-none opacity-75';
        buildingWrap.appendChild(ring);
      }

      el.appendChild(buildingWrap);

      // 2. Clean Brand Name Label (Visible on selection or high zoom >= 15.5)
      if (isSelected || currentZoom >= 15.5) {
        const label = document.createElement('div');
        label.className = `mt-0.5 px-2 py-0.5 rounded-lg text-[10px] font-black tracking-tight whitespace-nowrap shadow-md border transition-all ${
          isSelected 
            ? 'bg-[#0E7A4F] text-white border-emerald-400 scale-105 z-40' 
            : 'bg-white/95 text-[#14231C] border-[#E5DED0]'
        }`;
        const cleanName = b.brandName.replace(/^\[Sample\]\s*/, '');
        label.textContent = cleanName;
        el.appendChild(label);
      }

      // Click to select
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onSelectBusiness(b);
      });

      const marker = new maplibregl.Marker({
        element: el,
        anchor: 'bottom',
      })
        .setLngLat([lng, lat])
        .addTo(map);

      markersRef.current.push(marker);
    });
  }, [filteredBusinesses, selectedBusiness, currentZoom, mapStatus, onSelectBusiness]);

  // Pan to selected business
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !selectedBusiness || mapStatus !== 'ready') return;

    let targetLng = selectedBusiness.lng;
    let targetLat = selectedBusiness.lat;

    if (selectedBusiness.locationMode === 'area_only' || selectedBusiness.locationMode === 'mobile') {
      const centroid = AREA_CENTROIDS[selectedBusiness.publicAreaName] || [IKORODU_CENTER.lng, IKORODU_CENTER.lat];
      targetLng = centroid[0];
      targetLat = centroid[1];
    }

    map.flyTo({
      center: [targetLng, targetLat],
      zoom: Math.max(map.getZoom(), 16.0),
      speed: 1.2,
    });
  }, [selectedBusiness, mapStatus]);

  const handleZoomIn = () => {
    mapInstanceRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    mapInstanceRef.current?.zoomOut();
  };

  const handleResetIkorodu = () => {
    mapInstanceRef.current?.flyTo({
      center: [IKORODU_CENTER.lng, IKORODU_CENTER.lat],
      zoom: 14.8,
      pitch: 45,
      bearing: -10,
    });
  };

  return (
    <div className="relative w-full h-[calc(100vh-125px)] sm:h-[calc(100vh-135px)] bg-[#F6F1E7] overflow-hidden select-none">
      
      {/* 1. HORIZONTAL CATEGORY FILTER CHIPS BAR */}
      <div className="absolute top-2.5 left-0 right-0 z-20 px-3 overflow-x-auto no-scrollbar pointer-events-auto max-w-full">
        <div className="inline-flex gap-1.5 p-1 bg-white/95 backdrop-blur-md rounded-2xl shadow-md border border-[#E5DED0]">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap transition-all duration-150 ${
                activeCategory === cat.id
                  ? 'bg-[#0E7A4F] text-white shadow-xs'
                  : 'text-[#4A5A52] hover:text-[#14231C] hover:bg-[#F6F1E7]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* 2. MAPLIBRE CANVAS CONTAINER */}
      <div 
        ref={mapContainerRef} 
        data-testid="maplibre-container"
        className="w-full h-full max-w-full"
      />

      {/* 3. LOADING SKELETON */}
      {mapStatus === 'loading' && (
        <div className="absolute inset-0 z-20 bg-[#F6F1E7]/90 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center animate-fade-in">
          <div className="w-12 h-12 rounded-2xl bg-[#0E7A4F]/10 border-2 border-[#0E7A4F] flex items-center justify-center text-[#0E7A4F] animate-spin mb-3">
            <Store className="w-6 h-6 animate-pulse" />
          </div>
          <h4 className="text-sm font-black text-[#14231C]">Loading Ikorodu Cartoon Map...</h4>
          <p className="text-xs text-[#4A5A52] mt-1 max-w-xs">
            Drawing local 3D buildings and street names in Ikorodu, Lagos.
          </p>
        </div>
      )}

      {/* 4. ERROR CARD WITH RETRY BUTTON */}
      {mapStatus === 'error' && (
        <div className="absolute inset-0 z-30 bg-[#F6F1E7]/95 flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-sm bg-white rounded-3xl p-6 shadow-xl border border-[#E5DED0] space-y-4">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-base font-black text-[#14231C]">Map Loading Notice</h4>
              <p className="text-xs text-[#4A5A52] mt-1">
                {errorMessage || 'Unable to connect to OpenFreeMap tile servers.'}
              </p>
            </div>
            <Button
              fullWidth
              variant="primary"
              onClick={() => setRetryCount((prev) => prev + 1)}
              icon={<RotateCcw className="w-4 h-4" />}
            >
              Retry Loading Map
            </Button>
          </div>
        </div>
      )}

      {/* 5. FLOATING MAP CONTROLS */}
      <div className="absolute bottom-6 right-3 z-20 flex flex-col gap-2">
        <button
          type="button"
          onClick={handleResetIkorodu}
          className="p-2.5 rounded-2xl bg-white/95 backdrop-blur-md shadow-md border border-[#E5DED0] text-[#14231C] hover:bg-slate-100 transition-colors"
          title="Recenter to Ikorodu"
          aria-label="Recenter to Ikorodu"
        >
          <Crosshair className="w-4 h-4 text-[#0E7A4F]" />
        </button>

        <div className="flex flex-col rounded-2xl bg-white/95 backdrop-blur-md shadow-md border border-[#E5DED0] overflow-hidden">
          <button
            type="button"
            onClick={handleZoomIn}
            className="p-2.5 text-[#14231C] hover:bg-slate-100 border-b border-[#E5DED0] transition-colors"
            title="Zoom In"
            aria-label="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            className="p-2.5 text-[#14231C] hover:bg-slate-100 transition-colors"
            title="Zoom Out"
            aria-label="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 6. BOTTOM INFORMATIONAL BADGE */}
      <div className="absolute bottom-6 left-3 z-20 flex items-center gap-2">
        <div className="px-3 py-1.5 rounded-2xl bg-white/95 backdrop-blur-md border border-[#E5DED0] shadow-md flex items-center gap-1.5 text-xs font-black text-[#14231C]">
          <span className="w-2 h-2 rounded-full bg-[#0E7A4F] animate-pulse" />
          <span>Ikorodu Pilot · {filteredBusinesses.length} Verified Spots</span>
        </div>
      </div>

    </div>
  );
};
