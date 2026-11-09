import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve('public/buildings');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

// 1. Barbershop with Barber Pole
function getBarbershopSvg(size) {
  const heightMultiplier = size === 'tall' ? 1.35 : size === 'medium' ? 1.15 : 1.0;
  const wallTopY = size === 'tall' ? 24 : size === 'medium' ? 30 : 36;
  const wallFloor2Y = size === 'tall' ? 36 : size === 'medium' ? 42 : null;
  
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none">
  <defs>
    <filter id="b-shad-${size}" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#14231C" flood-opacity="0.22" />
    </filter>
    <linearGradient id="b-pole" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#EF4444" />
      <stop offset="35%" stop-color="#FFFFFF" />
      <stop offset="70%" stop-color="#2563EB" />
      <stop offset="100%" stop-color="#FFFFFF" />
    </linearGradient>
  </defs>

  <!-- Ground drop shadow -->
  <ellipse cx="32" cy="59" rx="25" ry="5.5" fill="#14231C" fill-opacity="0.18" />

  <g filter="url(#b-shad-${size})">
    <!-- Left Wall (Cream White) -->
    <path d="M 8 46 L 30 54 L 30 ${wallTopY} L 8 ${wallTopY - 8} Z"
          fill="#FAF8F5" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />

    <!-- Right Wall (Light Royal Blue) -->
    <path d="M 30 54 L 54 45 L 54 ${wallTopY - 9} L 30 ${wallTopY} Z"
          fill="#1E40AF" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />

    <!-- Isometric Roof Floor -->
    <path d="M 8 ${wallTopY - 8} L 30 ${wallTopY - 16} L 54 ${wallTopY - 9} L 30 ${wallTopY} Z"
          fill="#3B82F6" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />

    ${wallFloor2Y ? `
    <!-- Upper Floor Windows -->
    <path d="M 12 ${wallFloor2Y - 12} L 26 ${wallFloor2Y - 7} L 26 ${wallFloor2Y - 3} L 12 ${wallFloor2Y - 8} Z"
          fill="#93C5FD" stroke="#14231C" stroke-width="1.2" />
    <path d="M 34 ${wallFloor2Y - 8} L 50 ${wallFloor2Y - 14} L 50 ${wallFloor2Y - 10} L 34 ${wallFloor2Y - 4} Z"
          fill="#DBEAFE" stroke="#14231C" stroke-width="1.2" />
    ` : ''}

    <!-- Shop Front Glass Window -->
    <path d="M 11 43 L 26 48 L 26 38 L 11 33 Z"
          fill="#BAE6FD" fill-opacity="0.85" stroke="#14231C" stroke-width="1.4" />
    <!-- Window Scissor Decal -->
    <path d="M 16 39 L 21 42 M 16 42 L 21 39" stroke="#1E40AF" stroke-width="1.8" stroke-linecap="round" />

    <!-- Entrance Doorway -->
    <path d="M 34 52 L 44 48 L 44 38 L 34 42 Z"
          fill="#1E293B" stroke="#14231C" stroke-width="1.4" />

    <!-- PROMINENT BARBER POLE (On the corner column) -->
    <g transform="translate(28, ${wallTopY - 6})">
      <!-- Pole body cylinder -->
      <rect x="0" y="0" width="4.5" height="24" rx="2" fill="#FFFFFF" stroke="#14231C" stroke-width="1.5" />
      <path d="M 0 4 L 4.5 7 M 0 9 L 4.5 12 M 0 14 L 4.5 17 M 0 19 L 4.5 22" stroke="#EF4444" stroke-width="1.8" stroke-linecap="round" />
      <path d="M 0 6.5 L 4.5 9.5 M 0 11.5 L 4.5 14.5 M 0 16.5 L 4.5 19.5" stroke="#2563EB" stroke-width="1.6" stroke-linecap="round" />
      <!-- Golden finials top & bottom -->
      <circle cx="2.2" cy="0" r="2.5" fill="#F59E0B" stroke="#14231C" stroke-width="1" />
      <circle cx="2.2" cy="24" r="2.5" fill="#F59E0B" stroke="#14231C" stroke-width="1" />
    </g>

    <!-- Roof Scissor Signboard -->
    <g transform="translate(30, ${wallTopY - 18})">
      <circle cx="0" cy="0" r="6" fill="#F59E0B" stroke="#14231C" stroke-width="1.5" />
      <path d="M -3 -3 L 3 3 M -3 3 L 3 -3" stroke="#14231C" stroke-width="1.6" stroke-linecap="round" />
    </g>
  </g>
</svg>`;
}

// 2. Chemist with 3D Medical Cross
function getChemistSvg(size) {
  const wallTopY = size === 'tall' ? 24 : size === 'medium' ? 30 : 36;
  const wallFloor2Y = size === 'tall' ? 36 : size === 'medium' ? 42 : null;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none">
  <defs>
    <filter id="c-shad-${size}" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#14231C" flood-opacity="0.22" />
    </filter>
  </defs>

  <ellipse cx="32" cy="59" rx="25" ry="5.5" fill="#14231C" fill-opacity="0.18" />

  <g filter="url(#c-shad-${size})">
    <!-- Left Wall (Clean Medical White) -->
    <path d="M 8 46 L 31 54 L 31 ${wallTopY} L 8 ${wallTopY - 8} Z"
          fill="#F0FDF4" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />

    <!-- Right Wall (Emerald Accent) -->
    <path d="M 31 54 L 54 45 L 54 ${wallTopY - 9} L 31 ${wallTopY} Z"
          fill="#10B981" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />

    <!-- Isometric Roof -->
    <path d="M 8 ${wallTopY - 8} L 31 ${wallTopY - 16} L 54 ${wallTopY - 9} L 31 ${wallTopY} Z"
          fill="#065F46" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />

    ${wallFloor2Y ? `
    <!-- Upper Floor Clinic Glass -->
    <path d="M 12 ${wallFloor2Y - 11} L 27 ${wallFloor2Y - 6} L 27 ${wallFloor2Y - 2} L 12 ${wallFloor2Y - 7} Z"
          fill="#A7F3D0" stroke="#14231C" stroke-width="1.2" />
    ` : ''}

    <!-- Dispenser Counter Window on Left -->
    <path d="M 12 43 L 26 48 L 26 36 L 12 31 Z"
          fill="#D1FAE5" stroke="#14231C" stroke-width="1.4" />
    <line x1="19" y1="33" x2="19" y2="46" stroke="#047857" stroke-width="1.2" />

    <!-- Sliding Pharmacy Door on Right -->
    <path d="M 35 52 L 48 47 L 48 37 L 35 42 Z"
          fill="#FFFFFF" stroke="#14231C" stroke-width="1.4" />
    <!-- Small Green Cross on Door -->
    <path d="M 40 43 h 3 v 3 h -3 v -3 Z" fill="#10B981" />

    <!-- PROMINENT 3D MEDICAL GREEN CROSS ON ROOF -->
    <g transform="translate(31, ${wallTopY - 21})">
      <path d="M -3 -8 h 6 v 5 h 5 v 6 h -5 v 5 h -6 v -5 h -5 v -6 h 5 Z"
            fill="#10B981" stroke="#14231C" stroke-width="1.8" stroke-linejoin="round" />
      <path d="M -1.5 -6.5 h 3 v 4 h 4 v 3 h -4 v 4 h -3 v -4 h -4 v -3 h 4 Z"
            fill="#FFFFFF" />
    </g>
  </g>
</svg>`;
}

// 3. Generator Shop with Generator Block, Exhaust & Hazard Stripes
function getGeneratorShopSvg(size) {
  const wallTopY = size === 'tall' ? 24 : size === 'medium' ? 30 : 36;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none">
  <defs>
    <filter id="g-shad-${size}" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#14231C" flood-opacity="0.22" />
    </filter>
  </defs>

  <ellipse cx="32" cy="59" rx="25" ry="5.5" fill="#14231C" fill-opacity="0.18" />

  <g filter="url(#g-shad-${size})">
    <!-- Industrial Workshop Main Walls (Charcoal Grey / Raw Brick) -->
    <path d="M 10 46 L 32 54 L 32 ${wallTopY} L 10 ${wallTopY - 8} Z"
          fill="#64748B" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />
    <path d="M 32 54 L 54 45 L 54 ${wallTopY - 9} L 32 ${wallTopY} Z"
          fill="#475569" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />

    <!-- Heavy Corrugated Metal Roof -->
    <path d="M 10 ${wallTopY - 8} L 32 ${wallTopY - 16} L 54 ${wallTopY - 9} L 32 ${wallTopY} Z"
          fill="#D97706" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />

    <!-- Metal Rollup Shutter Door with Hazard Stripes -->
    <path d="M 35 52 L 50 46 L 50 36 L 35 42 Z"
          fill="#E2E8F0" stroke="#14231C" stroke-width="1.5" />
    <line x1="35" y1="44" x2="50" y2="38" stroke="#14231C" stroke-width="1" />
    <line x1="35" y1="47" x2="50" y2="41" stroke="#14231C" stroke-width="1" />
    <line x1="35" y1="50" x2="50" y2="44" stroke="#14231C" stroke-width="1" />

    <!-- HEAVY GENERATOR ENGINE BLOCK IN FRONT (Elepaq / Tiger Yellow) -->
    <g transform="translate(11, 40)">
      <!-- Generator Chassis -->
      <rect x="0" y="2" width="16" height="12" rx="2" fill="#F59E0B" stroke="#14231C" stroke-width="1.6" />
      <!-- Engine Ventilation Grille -->
      <line x1="3" y1="6" x2="8" y2="6" stroke="#14231C" stroke-width="1" />
      <line x1="3" y1="8" x2="8" y2="8" stroke="#14231C" stroke-width="1" />
      <line x1="3" y1="10" x2="8" y2="10" stroke="#14231C" stroke-width="1" />
      <!-- Pull-cord recoil wheel & fuel cap -->
      <circle cx="12" cy="7" r="2.2" fill="#DC2626" stroke="#14231C" stroke-width="1" />
      <rect x="10" y="0" width="3" height="2" fill="#1E293B" />
      <!-- Generator Exhaust Pipe with Smoke Ring -->
      <path d="M 0 5 L -3 3 L -3 0" stroke="#1E293B" stroke-width="1.5" stroke-linecap="round" />
      <circle cx="-3" cy="-3" r="1.5" stroke="#94A3B8" stroke-width="0.8" fill="none" opacity="0.8" />
    </g>

    <!-- Roof Electrical Lightning / Spark Signboard -->
    <g transform="translate(32, ${wallTopY - 18})">
      <circle cx="0" cy="0" r="6.5" fill="#F59E0B" stroke="#14231C" stroke-width="1.5" />
      <path d="M 0 -4 L -2.5 0 L 0 0 L -1 4 L 3 -1 L 0 -1 Z" fill="#DC2626" stroke="#14231C" stroke-width="0.8" />
    </g>
  </g>
</svg>`;
}

// 4. Market Stall with Striped Fabric Canopy & Produce Baskets
function getMarketStallSvg(size) {
  const canopyHeight = size === 'tall' ? 22 : size === 'medium' ? 26 : 30;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none">
  <defs>
    <filter id="m-shad-${size}" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#14231C" flood-opacity="0.22" />
    </filter>
  </defs>

  <ellipse cx="32" cy="59" rx="25" ry="5.5" fill="#14231C" fill-opacity="0.18" />

  <g filter="url(#m-shad-${size})">
    <!-- Timber Frame Support Poles -->
    <line x1="12" y1="52" x2="12" y2="${canopyHeight + 8}" stroke="#78350F" stroke-width="2.5" stroke-linecap="round" />
    <line x1="32" y1="56" x2="32" y2="${canopyHeight + 12}" stroke="#78350F" stroke-width="2.5" stroke-linecap="round" />
    <line x1="52" y1="48" x2="52" y2="${canopyHeight + 6}" stroke="#78350F" stroke-width="2.5" stroke-linecap="round" />
    <line x1="28" y1="42" x2="28" y2="${canopyHeight}" stroke="#92400E" stroke-width="2" stroke-linecap="round" />

    <!-- Wooden Market Counter Table -->
    <path d="M 12 50 L 32 55 L 52 47 L 32 42 Z"
          fill="#B45309" stroke="#14231C" stroke-width="1.8" stroke-linejoin="round" />
    <path d="M 12 50 L 32 55 L 32 58 L 12 53 Z"
          fill="#92400E" stroke="#14231C" stroke-width="1.8" />
    <path d="M 32 55 L 52 47 L 52 50 L 32 58 Z"
          fill="#78350F" stroke="#14231C" stroke-width="1.8" />

    <!-- Colorful Baskets of Tomatoes, Peppers, Plantains -->
    <circle cx="20" cy="48" r="3" fill="#EF4444" stroke="#7F1D1D" stroke-width="0.8" />
    <circle cx="25" cy="50" r="3.2" fill="#F97316" stroke="#7C2D12" stroke-width="0.8" />
    <circle cx="38" cy="49" r="3" fill="#EAB308" stroke="#713F12" stroke-width="0.8" />
    <circle cx="44" cy="46" r="2.8" fill="#16A34A" stroke="#14532D" stroke-width="0.8" />

    <!-- STRIPED FABRIC AWNING / CANOPY -->
    <!-- Awning Left Slope (Red & White or Green & White stripes) -->
    <path d="M 8 ${canopyHeight + 6} L 32 ${canopyHeight + 12} L 32 ${canopyHeight} L 10 ${canopyHeight - 6} Z"
          fill="#EF4444" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />
    <!-- White stripe on left -->
    <path d="M 16 ${canopyHeight + 8} L 24 ${canopyHeight + 10} L 24 ${canopyHeight - 2} L 16 ${canopyHeight - 4} Z"
          fill="#FFFFFF" />

    <!-- Awning Right Slope -->
    <path d="M 32 ${canopyHeight + 12} L 56 ${canopyHeight + 4} L 52 ${canopyHeight - 8} L 32 ${canopyHeight} Z"
          fill="#DC2626" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />
    <!-- White stripe on right -->
    <path d="M 40 ${canopyHeight + 9} L 48 ${canopyHeight + 7} L 45 ${canopyHeight - 4} L 38 ${canopyHeight - 2} Z"
          fill="#FFFFFF" />

    <!-- Scalloped Awning Fringe on Front Edge -->
    <path d="M 8 ${canopyHeight + 6} Q 14 ${canopyHeight + 9} 20 ${canopyHeight + 9} Q 26 ${canopyHeight + 11} 32 ${canopyHeight + 12} Q 38 ${canopyHeight + 10} 44 ${canopyHeight + 8} Q 50 ${canopyHeight + 6} 56 ${canopyHeight + 4}"
          stroke="#14231C" stroke-width="1.5" fill="none" />
  </g>
</svg>`;
}

// 5. Mechanic Workshop with Curved Corrugated Barrel Roof & Rollup Door
function getWorkshopSvg(size) {
  const wallTopY = size === 'tall' ? 26 : size === 'medium' ? 32 : 38;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none">
  <defs>
    <filter id="w-shad-${size}" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#14231C" flood-opacity="0.22" />
    </filter>
  </defs>

  <ellipse cx="32" cy="59" rx="25" ry="5.5" fill="#14231C" fill-opacity="0.18" />

  <g filter="url(#w-shad-${size})">
    <!-- Workshop Walls -->
    <path d="M 9 46 L 31 54 L 31 ${wallTopY} L 9 ${wallTopY - 6} Z"
          fill="#94A3B8" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />
    <path d="M 31 54 L 55 45 L 55 ${wallTopY - 8} L 31 ${wallTopY} Z"
          fill="#64748B" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />

    <!-- DISTINCTIVE CURVED / BARREL CORRUGATED ROOF -->
    <path d="M 9 ${wallTopY - 6} Q 20 ${wallTopY - 18} 31 ${wallTopY - 14} Q 43 ${wallTopY - 16} 55 ${wallTopY - 8} L 31 ${wallTopY} Z"
          fill="#0284C7" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />
    <path d="M 12 ${wallTopY - 7} Q 20 ${wallTopY - 15} 31 ${wallTopY - 11}" stroke="#38BDF8" stroke-width="1.2" fill="none" />

    <!-- WIDE OPEN MECHANIC ROLLUP SHUTTER (Left Bay) -->
    <path d="M 12 45 L 28 50 L 28 35 L 12 30 Z"
          fill="#1E293B" stroke="#14231C" stroke-width="1.8" />
    <!-- Tool Cart / Spanners inside bay -->
    <rect x="15" y="40" width="5" height="5" fill="#EF4444" stroke="#14231C" stroke-width="1" />

    <!-- Small Service Door & Window (Right Bay) -->
    <path d="M 36 52 L 44 48 L 44 38 L 36 42 Z"
          fill="#CBD5E1" stroke="#14231C" stroke-width="1.4" />
    <path d="M 46 45 L 52 42 L 52 36 L 46 39 Z"
          fill="#38BDF8" stroke="#14231C" stroke-width="1.2" />

    <!-- CROSSED WRENCHES / SPANNERS EMBLEM ON GABLE -->
    <g transform="translate(31, ${wallTopY - 18})">
      <circle cx="0" cy="0" r="6.5" fill="#F1F5F9" stroke="#14231C" stroke-width="1.5" />
      <path d="M -3 -3 L 3 3 M -3 3 L 3 -3" stroke="#0284C7" stroke-width="2" stroke-linecap="round" />
      <circle cx="-3" cy="-3" r="1.2" fill="#FFFFFF" stroke="#0284C7" stroke-width="0.8" />
      <circle cx="3" cy="3" r="1.2" fill="#FFFFFF" stroke="#0284C7" stroke-width="0.8" />
    </g>
  </g>
</svg>`;
}

// 6. Food Spot / Buka Hut with Steep Sloping Thatched/Tin Roof & Steaming Pot
function getFoodSpotSvg(size) {
  const roofApexY = size === 'tall' ? 14 : size === 'medium' ? 18 : 22;
  const wallTopY = size === 'tall' ? 30 : size === 'medium' ? 34 : 38;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none">
  <defs>
    <filter id="f-shad-${size}" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#14231C" flood-opacity="0.22" />
    </filter>
  </defs>

  <ellipse cx="32" cy="59" rx="25" ry="5.5" fill="#14231C" fill-opacity="0.18" />

  <g filter="url(#f-shad-${size})">
    <!-- Buka Walls (Warm Terracotta / Ochre) -->
    <path d="M 10 46 L 31 54 L 31 ${wallTopY} L 10 ${wallTopY - 6} Z"
          fill="#F97316" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />
    <path d="M 31 54 L 54 45 L 54 ${wallTopY - 8} L 31 ${wallTopY} Z"
          fill="#EA580C" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />

    <!-- STEEP SLOPING OVERHANGING BUKA ROOF (Classic pitched canteen) -->
    <path d="M 6 ${wallTopY} L 31 ${roofApexY} L 31 ${wallTopY + 2} Z"
          fill="#B45309" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />
    <path d="M 31 ${roofApexY} L 58 ${wallTopY - 4} L 31 ${wallTopY + 2} Z"
          fill="#78350F" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />

    <!-- Food Serving Counter Window -->
    <path d="M 13 44 L 28 49 L 28 37 L 13 32 Z"
          fill="#FEF3C7" stroke="#14231C" stroke-width="1.5" />

    <!-- STEAMING BLACK IRON SOUP POT / CAULDRON ON COUNTER -->
    <g transform="translate(19, 41)">
      <!-- Black iron pot body -->
      <ellipse cx="4" cy="4" rx="4" ry="3" fill="#1E293B" stroke="#14231C" stroke-width="1.2" />
      <path d="M 0 3 Q 4 1 8 3" stroke="#F59E0B" stroke-width="1" />
      <!-- Steam Wisps -->
      <path d="M 2 1 Q 1 -2 3 -4 M 5 1 Q 6 -2 5 -4" stroke="#FFFFFF" stroke-width="1" stroke-linecap="round" opacity="0.85" />
    </g>

    <!-- Entrance Door on Right -->
    <path d="M 35 52 L 46 47 L 46 37 L 35 41 Z"
          fill="#78350F" stroke="#14231C" stroke-width="1.4" />

    <!-- "BUKA" / HOT FOOD SIGNBOARD ON ROOF -->
    <g transform="translate(31, ${roofApexY - 4})">
      <rect x="-8" y="-6" width="16" height="8" rx="2" fill="#DC2626" stroke="#14231C" stroke-width="1.2" />
      <text x="0" y="0" font-size="5" font-weight="900" fill="#FFFFFF" text-anchor="middle" font-family="sans-serif">BUKA</text>
    </g>
  </g>
</svg>`;
}

// 7. Hair & Beauty Salon with Arched Boutique Facade & Styling Hood
function getSalonSvg(size) {
  const wallTopY = size === 'tall' ? 24 : size === 'medium' ? 30 : 36;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none">
  <defs>
    <filter id="s-shad-${size}" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#14231C" flood-opacity="0.22" />
    </filter>
  </defs>

  <ellipse cx="32" cy="59" rx="25" ry="5.5" fill="#14231C" fill-opacity="0.18" />

  <g filter="url(#s-shad-${size})">
    <!-- Chic Pastel Walls (Soft Pink / Violet) -->
    <path d="M 9 46 L 31 54 L 31 ${wallTopY} L 9 ${wallTopY - 6} Z"
          fill="#FDF2F8" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />
    <path d="M 31 54 L 54 45 L 54 ${wallTopY - 8} L 31 ${wallTopY} Z"
          fill="#EC4899" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />

    <!-- Decorative Parapet Roof with Crown Arch -->
    <path d="M 9 ${wallTopY - 6} Q 20 ${wallTopY - 14} 31 ${wallTopY - 12} Q 42 ${wallTopY - 14} 54 ${wallTopY - 8} L 31 ${wallTopY} Z"
          fill="#DB2777" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />

    <!-- ELEGANT ARCHED BOUTIQUE WINDOW -->
    <path d="M 12 43 L 26 48 L 26 34 Q 19 30 12 33 Z"
          fill="#FCE7F3" stroke="#14231C" stroke-width="1.5" />
    <path d="M 19 33 L 19 46" stroke="#EC4899" stroke-width="1" />

    <!-- Arched Salon Doorway -->
    <path d="M 35 52 L 46 47 L 46 36 Q 40 33 35 37 Z"
          fill="#BE185D" stroke="#14231C" stroke-width="1.5" />

    <!-- RETRO HAIR DRYER HOOD SILHOUETTE SIGN ON ROOF -->
    <g transform="translate(31, ${wallTopY - 19})">
      <circle cx="0" cy="0" r="6" fill="#FDF2F8" stroke="#14231C" stroke-width="1.5" />
      <!-- Dryer dome & stand -->
      <path d="M -3 0 Q 0 -4 3 0 L 2 3 L -2 3 Z" fill="#DB2777" />
      <line x1="0" y1="3" x2="0" y2="5" stroke="#14231C" stroke-width="1" />
      <path d="M -2 5 L 2 5" stroke="#14231C" stroke-width="1" />
    </g>
  </g>
</svg>`;
}

// 8. Phone / Electronics Shop with Giant Smartphone Billboard Marquee
function getElectronicsSvg(size) {
  const wallTopY = size === 'tall' ? 24 : size === 'medium' ? 30 : 36;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none">
  <defs>
    <filter id="e-shad-${size}" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#14231C" flood-opacity="0.22" />
    </filter>
  </defs>

  <ellipse cx="32" cy="59" rx="25" ry="5.5" fill="#14231C" fill-opacity="0.18" />

  <g filter="url(#e-shad-${size})">
    <!-- Modern Tech Kiosk Walls (Cyan / Dark Slate) -->
    <path d="M 9 46 L 31 54 L 31 ${wallTopY} L 9 ${wallTopY - 6} Z"
          fill="#0F172A" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />
    <path d="M 31 54 L 54 45 L 54 ${wallTopY - 8} L 31 ${wallTopY} Z"
          fill="#0284C7" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />

    <!-- Neon Rim Roof -->
    <path d="M 9 ${wallTopY - 6} L 31 ${wallTopY - 14} L 54 ${wallTopY - 8} L 31 ${wallTopY} Z"
          fill="#06B6D4" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />

    <!-- High-Tech Glass Display Showcase -->
    <path d="M 12 43 L 26 48 L 26 34 L 12 30 Z"
          fill="#E0F2FE" fill-opacity="0.9" stroke="#14231C" stroke-width="1.5" />
    <!-- Miniature phone handsets inside showcase -->
    <rect x="15" y="36" width="3" height="5" rx="0.5" fill="#0284C7" />
    <rect x="20" y="38" width="3" height="5" rx="0.5" fill="#0F172A" />

    <!-- Glass Entrance Door on Right -->
    <path d="M 35 52 L 48 47 L 48 36 L 35 41 Z"
          fill="#BAE6FD" stroke="#14231C" stroke-width="1.4" />

    <!-- OVERSIZED 3D VERTICAL SMARTPHONE ROOF SIGNBOARD -->
    <g transform="translate(31, ${wallTopY - 22})">
      <!-- Phone body -->
      <rect x="-5" y="-10" width="10" height="17" rx="2" fill="#0F172A" stroke="#14231C" stroke-width="1.5" />
      <!-- Phone screen -->
      <rect x="-3.8" y="-7.5" width="7.6" height="12" rx="1" fill="#38BDF8" />
      <!-- Camera pill & speaker -->
      <circle cx="0" cy="-8.8" r="0.8" fill="#FFFFFF" />
      <circle cx="0" cy="5.5" r="0.9" fill="#FFFFFF" opacity="0.8" />
      <!-- Signal waves / WiFi antenna on top -->
      <path d="M 5 -10 Q 7 -12 7 -14" stroke="#06B6D4" stroke-width="1.2" stroke-linecap="round" fill="none" />
      <path d="M -5 -10 Q -7 -12 -7 -14" stroke="#06B6D4" stroke-width="1.2" stroke-linecap="round" fill="none" />
    </g>
  </g>
</svg>`;
}

// 9. Provision Store / Mama-put Corner Kiosk with Flap Shutters & Stacks
function getProvisionStoreSvg(size) {
  const wallTopY = size === 'tall' ? 24 : size === 'medium' ? 30 : 36;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none">
  <defs>
    <filter id="p-shad-${size}" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#14231C" flood-opacity="0.22" />
    </filter>
  </defs>

  <ellipse cx="32" cy="59" rx="25" ry="5.5" fill="#14231C" fill-opacity="0.18" />

  <g filter="url(#p-shad-${size})">
    <!-- Classic Wooden Kiosk Walls (Mustard Yellow / Warm Amber) -->
    <path d="M 9 46 L 31 54 L 31 ${wallTopY} L 9 ${wallTopY - 6} Z"
          fill="#FBBF24" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />
    <path d="M 31 54 L 54 45 L 54 ${wallTopY - 8} L 31 ${wallTopY} Z"
          fill="#D97706" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />

    <!-- OVERHANGING CORRUGATED EAVES -->
    <path d="M 7 ${wallTopY - 3} L 31 ${wallTopY - 14} L 56 ${wallTopY - 5} L 31 ${wallTopY + 2} Z"
          fill="#059669" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />

    <!-- OPEN HATCH COUNTER WITH WOODEN PROP SHUTTER -->
    <path d="M 12 45 L 28 50 L 28 38 L 12 33 Z"
          fill="#78350F" stroke="#14231C" stroke-width="1.5" />
    <!-- Shutter flap tilted up on wooden sticks -->
    <path d="M 10 33 L 30 38 L 29 32 L 9 27 Z"
          fill="#B45309" stroke="#14231C" stroke-width="1.4" />
    <line x1="12" y1="44" x2="10" y2="33" stroke="#14231C" stroke-width="1.2" />

    <!-- STACKED CANNED GOODS / CARTONS ON COUNTER -->
    <rect x="15" y="42" width="3" height="4" fill="#EF4444" stroke="#14231C" stroke-width="0.8" />
    <rect x="19" y="43" width="3" height="4.5" fill="#3B82F6" stroke="#14231C" stroke-width="0.8" />
    <rect x="23" y="45" width="3" height="3.5" fill="#F59E0B" stroke="#14231C" stroke-width="0.8" />

    <!-- Half door on Right -->
    <path d="M 35 52 L 46 47 L 46 38 L 35 42 Z"
          fill="#92400E" stroke="#14231C" stroke-width="1.4" />

    <!-- Shopping Bag / Goods Basket Sign on Roof -->
    <g transform="translate(31, ${wallTopY - 18})">
      <circle cx="0" cy="0" r="6" fill="#FFFFFF" stroke="#14231C" stroke-width="1.5" />
      <path d="M -3 1 L -2 4 L 2 4 L 3 1 Z" fill="#F59E0B" stroke="#14231C" stroke-width="1" />
      <path d="M -1.5 1 Q 0 -1.5 1.5 1" stroke="#14231C" stroke-width="1" fill="none" />
    </g>
  </g>
</svg>`;
}

// 10. Tailor Atelier with Vintage Sewing Machine Silhouette & Fabric Rolls
function getTailorSvg(size) {
  const roofApexY = size === 'tall' ? 14 : size === 'medium' ? 18 : 22;
  const wallTopY = size === 'tall' ? 28 : size === 'medium' ? 32 : 36;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none">
  <defs>
    <filter id="t-shad-${size}" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#14231C" flood-opacity="0.22" />
    </filter>
  </defs>

  <ellipse cx="32" cy="59" rx="25" ry="5.5" fill="#14231C" fill-opacity="0.18" />

  <g filter="url(#t-shad-${size})">
    <!-- Tailor Atelier Walls (Purple / Indigo) -->
    <path d="M 9 46 L 31 54 L 31 ${wallTopY} L 9 ${wallTopY - 6} Z"
          fill="#8B5CF6" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />
    <path d="M 31 54 L 54 45 L 54 ${wallTopY - 8} L 31 ${wallTopY} Z"
          fill="#6D28D9" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />

    <!-- A-FRAME STEEP ROOF -->
    <path d="M 7 ${wallTopY} L 31 ${roofApexY} L 31 ${wallTopY + 2} Z"
          fill="#7C3AED" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />
    <path d="M 31 ${roofApexY} L 56 ${wallTopY - 4} L 31 ${wallTopY + 2} Z"
          fill="#4C1D95" stroke="#14231C" stroke-width="2" stroke-linejoin="round" />

    <!-- Large Fitting Window -->
    <path d="M 12 43 L 26 48 L 26 35 L 12 30 Z"
          fill="#EDE9FE" stroke="#14231C" stroke-width="1.5" />

    <!-- Tailor's Dress Dummy / Mannequin Silhouette inside -->
    <path d="M 18 35 Q 19 33 20 35 L 21 41 L 17 41 Z" fill="#6D28D9" />
    <line x1="19" y1="41" x2="19" y2="45" stroke="#14231C" stroke-width="1" />

    <!-- Atelier Doorway with Colorful Fabric Swatches -->
    <path d="M 35 52 L 47 47 L 47 37 L 35 41 Z"
          fill="#1E1B4B" stroke="#14231C" stroke-width="1.4" />
    <!-- Rolls of Fabric leaning outside -->
    <line x1="49" y1="48" x2="47" y2="39" stroke="#F43F5E" stroke-width="2.5" stroke-linecap="round" />
    <line x1="51" y1="47" x2="49" y2="38" stroke="#06B6D4" stroke-width="2.5" stroke-linecap="round" />

    <!-- VINTAGE SEWING MACHINE SILHOUETTE ROOF SIGN -->
    <g transform="translate(31, ${roofApexY - 5})">
      <circle cx="0" cy="0" r="6.5" fill="#F59E0B" stroke="#14231C" stroke-width="1.5" />
      <!-- Sewing machine body & needle arm -->
      <path d="M -3.5 2 L 3.5 2 L 3.5 0 L 1.5 0 L 1.5 -2.5 L -3.5 -2.5 L -3.5 -1 L -1 -1 L -1 0 L -3.5 0 Z"
            fill="#1E1B4B" stroke="#14231C" stroke-width="0.8" />
      <circle cx="3.5" cy="-1" r="1.2" fill="#FFFFFF" stroke="#14231C" stroke-width="0.8" />
    </g>
  </g>
</svg>`;
}

const types = [
  { name: 'barbershop', fn: getBarbershopSvg },
  { name: 'chemist', fn: getChemistSvg },
  { name: 'generator_shop', fn: getGeneratorShopSvg },
  { name: 'market_stall', fn: getMarketStallSvg },
  { name: 'workshop', fn: getWorkshopSvg },
  { name: 'food_spot', fn: getFoodSpotSvg },
  { name: 'salon', fn: getSalonSvg },
  { name: 'electronics', fn: getElectronicsSvg },
  { name: 'provision_store', fn: getProvisionStoreSvg },
  { name: 'tailor', fn: getTailorSvg },
];

const sizes = ['small', 'medium', 'tall'];

for (const t of types) {
  for (const s of sizes) {
    const filename = `${t.name}_${s}.svg`;
    const content = t.fn(s);
    fs.writeFileSync(path.join(outDir, filename), content.trim(), 'utf8');
    console.log(`Generated ${filename}`);
  }
}

// Generate customer_home.svg and warehouse_hub.svg if needed
const customerHome = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none">
  <ellipse cx="32" cy="58" rx="22" ry="5" fill="#14231C" fill-opacity="0.16" />
  <path d="M 12 46 L 32 54 L 32 36 L 12 28 Z" fill="#E2E8F0" stroke="#14231C" stroke-width="2" />
  <path d="M 32 54 L 52 46 L 52 28 L 32 36 Z" fill="#CBD5E1" stroke="#14231C" stroke-width="2" />
  <path d="M 10 29 L 32 14 L 54 29 L 32 37 Z" fill="#DC2626" stroke="#14231C" stroke-width="2" />
  <path d="M 28 52 L 36 49 L 36 41 L 28 44 Z" fill="#78350F" stroke="#14231C" stroke-width="1.5" />
</svg>`;
fs.writeFileSync(path.join(outDir, 'customer_home.svg'), customerHome.trim(), 'utf8');

const warehouseHub = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none">
  <ellipse cx="32" cy="59" rx="26" ry="6" fill="#14231C" fill-opacity="0.2" />
  <path d="M 8 46 L 32 55 L 32 26 L 8 18 Z" fill="#475569" stroke="#14231C" stroke-width="2" />
  <path d="M 32 55 L 56 46 L 56 18 L 32 26 Z" fill="#334155" stroke="#14231C" stroke-width="2" />
  <path d="M 6 19 L 32 10 L 58 19 L 32 27 Z" fill="#0E7A4F" stroke="#14231C" stroke-width="2" />
  <path d="M 16 48 L 28 52 L 28 35 L 16 31 Z" fill="#F59E0B" stroke="#14231C" stroke-width="1.5" />
</svg>`;
fs.writeFileSync(path.join(outDir, 'warehouse_hub.svg'), warehouseHub.trim(), 'utf8');

console.log('All 10 distinct silhouettes successfully generated!');
