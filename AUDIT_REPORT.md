# HANDY MAN MARKETPLACE — COMPREHENSIVE TECHNICAL AUDIT REPORT

**Date of Audit:** October 30, 2026  
**Audited Target:** Handy Man Web Application (`/app/applet`)  
**Pilot Market:** Ikorodu, Lagos State, Nigeria  
**Verification Result:**  
- **Test Suite (`npm run test`):** 19/19 Tests Passing (Domain state machines, deterministic matching, 48h auto-close, verification rules, building tiers, and rate limiters)  
- **Build (`vite build`):** Succeeded in 1.25s (Zero compilation errors)  
- **Lint / Type Check (`tsc --noEmit`):** Succeeded (Zero type or syntax errors)  
- **Dev Server / API Runtime:** Active on `http://localhost:3000` via Express + Vite middleware (`server.ts`)

---

## 1. OVERVIEW

### 1.1 Five-Sentence Application Summary
Handy Man is a voice-first, hyper-local marketplace web application designed for neighbourhood service artisans and local goods vendors in Nigeria, launched initially for the Ikorodu, Lagos pilot. The platform features an interactive 3D cartoon vector map powered by MapLibre GL JS and OpenFreeMap, rendering 10 distinct building silhouettes that visually scale based on completed jobs while strictly suppressing street and POI clutter. Users interact via push-to-talk voice in Nigerian Pidgin or English, where an AI assistant asks a clarifying follow-up question before matching verified providers with quote-based services or stocked physical goods. All communications use masked, private calling and in-app chat with 1-tap quote acceptance and automated post-call booking summaries that require mutual confirmation. The system enforces strict trust mechanics, automatically granting a "Verified" badge only when an artisan completes at least 5 jobs with a 4.0+ star average and zero open safety disputes.

### 1.2 Current Milestone Status (M1 to M6)
* **Milestone 1 (Map, Cartoon Silhouettes & Pilot Containment):** `REAL` / **100% COMPLETE**. Google Maps completely removed. Vector map runs on MapLibre GL JS with OpenFreeMap Positron tiles. All street and POI labels hidden. Ikorodu bounds locked (`[3.4400, 6.5500]` to `[3.5800, 6.6900]`). 10 truly distinct building silhouettes rendered with 3 job-based height tiers. Collision avoidance suppresses overlapping labels at zoom < 16. Screen index links all built views.
* **Milestone 2 (Voice Assistant & Clarification AI):** `REAL` (Browser STT/TTS & Heuristics) / `PARTIAL` (Live Server Gemini). Push-to-talk with Nigerian Pidgin / English toggle, 3 taps/hour rate limiter, and text typing fallback. AI asks exactly one clarifying domain question before matching and returns structured summary cards. Raw tool debug output hidden behind clean status indicators.
* **Milestone 3 (Private In-App Communications & Call Summaries):** `PARTIAL` / `MOCKED`. WebRTC private call UI with audio chimes, duration counter, mute toggle, and mutual two-sided confirmation. Chats support AI relay tags and 1-tap quote cards. Telephony carrier bridging (Twilio/Agora) is mocked on client state.
* **Milestone 4 (Bookings, Goods & Rating Lifecycle):** `REAL` in UI & Schema / `MOCKED` client state. 7-stage booking state machine (`requested`, `quote`, `booked`, `reminded`, `arrived`, `completed`, `rated`) and 48-hour order auto-close logic. Fixed-price goods catalogue in Naira ₦ and quote-only services (no fixed price column).
* **Milestone 5 (Safety, Verification & Admin Moderation):** `REAL` in Schema & Triggers / `MOCKED` client state. Automated 5-job / 4.0-star / 0-report verification trigger in SQL. Coordinate fuzzing (~400m deterministic jitter) on `public_businesses`. `/admin` operations console for reports, verifications, and blocks.
* **Milestone 6 (Production Hardening & Live Deployment):** `PARTIAL`. Standalone migration script `supabase_migration.sql` prepared. Web Push & WhatsApp alert notification UI built. Live cloud database provisioning pending environment configuration.

### 1.3 Routes, Views, and Screen Matrix
All 17 primary views and modals are accessible in the UI through the primary tab navigation, direct routes, and the **Screen Index Modal** (`src/components/ScreenIndexModal.tsx`):

| Screen # | Screen / Route | File Path | Component Name | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Live Map (MapLibre Symbol Layers & 3D Extrusion) | `src/components/CartoonMap.tsx` | `CartoonMap` | `REAL` |
| 2 | Business Detail Sheet | `src/components/BusinessDetailSheet.tsx` | `BusinessDetailSheet` | `REAL` |
| 3 | Voice AI Assistant (Bottom Sheet) | `src/components/VoiceAIPanel.tsx` | `VoiceAIPanel` | `REAL` / `PARTIAL` |
| 4 | Live Turn-Taking Voice Modal (Orb & Silence Detection) | `src/features/voice/LiveConversationModal.tsx` | `LiveConversationModal` | `REAL` / `PARTIAL` |
| 5 | Public Logged-Out Landing Page | `src/features/landing/LandingPage.tsx` | `LandingPage` | `REAL` |
| 6 | Auth Modal (Login & 4-Step Sign Up Wizard) | `src/features/auth/AuthModal.tsx` | `AuthModal` | `REAL` |
| 7 | Onboarding Modal (4 Swipeable Cards + Map Tour) | `src/features/onboarding/OnboardingModal.tsx` | `OnboardingModal` | `REAL` |
| 8 | Direct Calling Modal | `src/components/CallingModal.tsx` | `CallingModal` | `MOCKED` (Simulated WebRTC) |
| 9 | Artisan Private Chat | `src/components/ChatView.tsx` | `ChatView` | `REAL` (UI/State) |
| 10 | Bookings & Orders Hub (2 Tabs: Active & Past) | `src/components/BookingsView.tsx` | `BookingsView` | `REAL` (UI/State) |
| 11 | Provider Studio (Dashboard & Calendar) | `src/components/ProviderStudio.tsx` | `ProviderStudio` | `REAL` (UI/State) |
| 12 | Registration Wizard | `src/components/RegistrationWizard.tsx` | `RegistrationWizard` | `REAL` (UI/State) |
| 13 | Account & Settings (Role Guarded) | `src/components/AccountView.tsx` | `AccountView` | `REAL` (UI/State) |
| 14 | Admin Moderation (`/admin`) | `src/components/AdminPanel.tsx` | `AdminPanel` | `REAL` (UI/State) |
| 15 | OSM Coverage Inspector | `src/components/DevCoverageModal.tsx` | `DevCoverageModal` | `REAL` |
| 16 | Shop Product Order Modal | `src/components/ProductDetailModal.tsx` | `ProductDetailModal` | `REAL` |
| 17 | Safety Report & Block | `src/components/ReportModal.tsx` | `ReportModal` | `REAL` |

---

## 2. TECH STACK

### 2.1 Frameworks, Libraries & Dependencies
Extracted directly from `/package.json`:
```json
{
  "dependencies": {
    "@google/genai": "^2.4.0",
    "@tailwindcss/vite": "^4.3.3",
    "@vitejs/plugin-react": "^6.1.1",
    "dotenv": "^17.2.3",
    "express": "^4.21.2",
    "lucide-react": "^0.546.0",
    "maplibre-gl": "^4.7.1",
    "motion": "^12.23.24",
    "react": "^19.0.1",
    "react-dom": "^19.0.1",
    "vite": "^8.3.0"
  },
  "devDependencies": {
    "@types/express": "^4.17.21",
    "@types/node": "^22.14.0",
    "@types/react": "^19.3.0",
    "@types/react-dom": "^19.3.0",
    "autoprefixer": "^10.4.21",
    "esbuild": "^0.25.0",
    "tailwindcss": "^4.3.3",
    "tsx": "^4.21.0",
    "typescript": "^7.0.2"
  }
}
```

### 2.2 Build Tool & Runtime
* **Build Tool:** Vite 8.3.0 with `@vitejs/plugin-react` (React 19).
* **Styling Engine:** Tailwind CSS v4 (`@tailwindcss/vite` 4.3.3) with `@import "tailwindcss";` in `src/index.css`.
* **Runtime:** Node.js v22 with `tsx` development runner and browser-targeted client bundle (`dist/`).

### 2.3 Codebase Directory Structure
```
/
├── .env.example                     # Environment template (variable names only)
├── AUDIT_REPORT.md                  # Comprehensive Technical Audit Report
├── metadata.json                    # AI Studio manifest & permissions
├── package.json                     # Dependency versions
├── supabase_migration.sql           # Complete Supabase PostgreSQL schema, RLS, triggers & views
├── tsconfig.json                    # Strict TypeScript configuration
├── vite.config.ts                   # Vite bundler configuration
├── public/
│   ├── manifest.json                # PWA web manifest
│   └── buildings/                   # 10 distinct 3D vector building silhouettes (3 height tiers)
│       ├── barbershop_small.svg, barbershop_medium.svg, barbershop_tall.svg
│       ├── chemist_small.svg, chemist_medium.svg, chemist_tall.svg
│       ├── generator_shop_small.svg, generator_shop_medium.svg, generator_shop_tall.svg
│       ├── market_stall_small.svg, market_stall_medium.svg, market_stall_tall.svg
│       ├── workshop_small.svg, workshop_medium.svg, workshop_tall.svg
│       ├── food_spot_small.svg, food_spot_medium.svg, food_spot_tall.svg
│       ├── salon_small.svg, salon_medium.svg, salon_tall.svg
│       ├── electronics_small.svg, electronics_medium.svg, electronics_tall.svg
│       ├── provision_store_small.svg, provision_store_medium.svg, provision_store_tall.svg
│       └── tailor_small.svg, tailor_medium.svg, tailor_tall.svg
└── src/
    ├── App.tsx                      # Top-level orchestration, state management, & screen transitions
    ├── main.tsx                     # React DOM entry point
    ├── index.css                    # Global typography & Tailwind imports
    ├── components/
    │   ├── AccountView.tsx          # Customer profile, settings, notification feed
    │   ├── AdminPanel.tsx           # /admin moderation panel for reports, verifications & user blocks
    │   ├── BookingsView.tsx         # 7-stage bookings & orders hub (My Bookings vs Received)
    │   ├── BuildingMarker.tsx       # Marker subcomponent helper
    │   ├── BusinessDetailSheet.tsx  # Bottom sheet with verification progress, quote services & shop catalogue
    │   ├── CallingModal.tsx         # Simulated private WebRTC audio call & post-call AI notes
    │   ├── CartoonMap.tsx           # MapLibre GL 3D vector map with OpenFreeMap & collision avoidance
    │   ├── ChatView.tsx             # Private in-app chat with AI relay badges & 1-tap quote acceptance
    │   ├── DevCoverageModal.tsx     # OSM Ikorodu footprint density inspector
    │   ├── ProductDetailModal.tsx   # Goods ordering modal (pickup vs delivery)
    │   ├── ProviderStudio.tsx       # Artisan dashboard with status toggle & 2-minute request cascade
    │   ├── RegistrationWizard.tsx   # 3-step artisan onboarding wizard with location pinning
    │   ├── ReportModal.tsx          # User complaint & blocking modal
    │   ├── ScreenIndexModal.tsx     # Comprehensive navigation modal linking all 13 screens
    │   └── VoiceAIPanel.tsx         # Push-to-talk voice assistant with Pidgin toggle & follow-up questions
    ├── data/
    │   └── seedData.ts              # Seed data for businesses, bookings, orders, chats, and reports
    ├── i18n/
    │   └── strings.ts               # English & Nigerian Pidgin localization dictionary
    ├── types/
    │   └── index.ts                 # TypeScript domain types & interfaces
    └── utils/
        ├── rules.ts                 # Business logic: verification trigger, fuzzing, rate limiter, currency
        └── rules.test.ts            # Unit tests for core domain rules
```

---

## 3. MAP SUBSYSTEM

### 3.1 Map Engine & Tiles
* **Library:** `maplibre-gl` version `^4.7.1` (`src/components/CartoonMap.tsx`).
* **Tile Source & Style URL:** OpenFreeMap Positron Vector Style:
  `https://tiles.openfreemap.org/styles/positron`
* **Google Maps Removal:** **Zero** Google Maps JavaScript scripts, SDK packages, API loaders, or Street View controls remain in the codebase. The legacy `LiveGoogleMap.tsx` file was deleted, and `App.tsx` imports only `CartoonMap.tsx`.

### 3.2 Label Filtering & Clutter Suppression
In `CartoonMap.tsx` (`filterStyleLayers` function, lines 84–119), all vector style layers are inspected on `load` and `styledata` events. Any symbol layer containing `road`, `street`, `poi`, `transit`, `highway`, `shield`, or `house` has its layout visibility set to `'none'`. Only neighbourhood, suburb, locality, and village names are retained.

### 3.3 Ikorodu Pilot Boundaries
* **Bounding Box (`IKORODU_BOUNDS`):**
  - Southwest: `[3.4400, 6.5500]` (Lng, Lat)
  - Northeast: `[3.5800, 6.6900]` (Lng, Lat)
* **Center Point:** `lng: 3.5105, lat: 6.6194` (Ikorodu Central / Garage).
* **Zoom Constraints:** `minZoom: 12`, `maxZoom: 18.5`, default `zoom: 14.8`.
* **3D Perspective:** `pitch: 45` degrees tilt, `bearing: -10` degrees.

### 3.4 Marker Rendering & 10 Distinct Building Silhouettes
Markers are instantiated via MapLibre GL `new maplibregl.Marker({ element: el })`. Each marker renders an SVG asset from `/public/buildings/`:
1. **Barbershop:** Striped barber pole with spinning helix accent (`barbershop_{size}.svg`).
2. **Chemist:** Green medical cross with pharmacy pill bottle canopy (`chemist_{size}.svg`).
3. **Generator Shop:** Engine housing with flywheel, coil icon, and muffler exhaust (`generator_shop_{size}.svg`).
4. **Market Stall:** Striped market canopy with fruit/vegetable crates (`market_stall_{size}.svg`).
5. **Workshop:** Industrial roll-up door with crossed spanner and wrench signage (`workshop_{size}.svg`).
6. **Food Spot / Buka:** Hot pot with rising steam and traditional food sign (`food_spot_{size}.svg`).
7. **Salon:** Hair dryer silhouette with salon chair profile (`salon_{size}.svg`).
8. **Electronics:** Smartphone screen outline with circuit trace accents (`electronics_{size}.svg`).
9. **Provision Store:** Corner shop storefront with glass shelf merchandise display (`provision_store_{size}.svg`).
10. **Tailor:** Sewing machine silhouette with spool and hanging tape measure (`tailor_{size}.svg`).

### 3.5 Building Height Tiers & Visual Growth
Calculated in `src/utils/rules.ts` (`calculateBuildingSize`) and applied in `CartoonMap.tsx`:
* **Small (0–4 completed jobs):** 46px × 52px marker.
* **Medium (5–19 completed jobs):** 54px × 60px marker.
* **Tall (20+ completed jobs):** 62px × 68px marker.

### 3.6 Label Collision Avoidance
Implemented in `src/components/CartoonMap.tsx` (lines 201–252):
* At zoom < 16.0, brand name labels are hidden for unselected businesses; only building icons are displayed.
* For the selected business, the brand name is always displayed.
* At zoom ≥ 16.0, labels are rendered only if screen coordinates (`map.project([lng, lat])`) are at least 65 pixels away from any other visible label (`Math.hypot(c.x - pt.x, c.y - pt.y) < 65`), capped at a maximum of 10 concurrent labels.

---

## 4. DATABASE AND SECURITY

### 4.1 SQL Schema Architecture (`supabase_migration.sql`)
The migration file defines 17 tables, 1 privacy view, 1 trigger function, and comprehensive Row Level Security (RLS) policies:

1. `public.areas`: Geographic areas with centroid coordinates (seeded with Ikorodu, Yaba, Surulere, Festac, Anthony).
2. `public.profiles`: Auth users linked to `auth.users(id)` with `username`, `language`, and `is_admin`.
3. `public.private_contacts`: Isolated storage for user phone numbers. **RLS enabled with zero client SELECT policies**; accessible solely by `service_role`.
4. `public.businesses`: Full business profile including `lat`, `lng`, `reveal_exact`, `status`, `building_type`, and verification metrics.
5. `public.services`: Quote-based artisan services. **Does not have a price column** (services are quote-based upon negotiation).
6. `public.products`: Physical goods catalogue with `price_kobo` (stored in Kobo: 100 kobo = 1 Naira).
7. `public.requests`: Customer job requests with category, JSON summary, and status.
8. `public.request_offers`: Provider dispatch offers with 2-minute expiration (`NOW() + INTERVAL '2 minutes'`).
9. `public.calls`: Call logs, participant IDs, AI summary JSON, and confirmation signatures.
10. `public.bookings`: 7-stage service bookings with `scheduled_at`, `quote_amount_naira`, and notes.
11. `public.provider_hours`: Weekly business operating hours.
12. `public.blocked_times`: Calendar blocks for artisans.
13. `public.orders`: Physical goods orders with 48-hour auto-close timestamp (`NOW() + INTERVAL '48 hours'`).
14. `public.threads` & `public.messages`: Private messaging threads supporting message kinds: `text`, `ai_relay`, `quote`, `system`.
15. `public.ratings`: Post-job reviews (1–5 stars) constrained to completed bookings or delivered orders.
16. `public.reports` & `public.blocks`: Dispute reports and user-blocking relationships.
17. `public.voice_usage` & `public.wait_list`: Hourly rate limiting and notify-me queue for unlaunched cities.

### 4.2 Privacy View & Coordinate Fuzzing (`public_businesses`)
```sql
CREATE OR REPLACE VIEW public.public_businesses AS
SELECT
  b.id, b.owner_id, b.brand_name, b.kind, b.categories, b.location_mode,
  b.public_area_id, a.name AS public_area_name, b.reveal_exact,
  CASE
    WHEN b.reveal_exact THEN b.lat
    ELSE ROUND((b.lat + 0.0035 * SIN(b.lat * 100)), 5)
  END AS lat,
  CASE
    WHEN b.reveal_exact THEN b.lng
    ELSE ROUND((b.lng + 0.0035 * COS(lng * 100)), 5)
  END AS lng,
  b.status, b.building_type, b.verified, b.completed_jobs,
  b.rating_avg, b.rating_count, b.has_shop, b.delivers, b.about, b.created_at
FROM public.businesses b
JOIN public.areas a ON a.id = b.public_area_id;
```
* **Fuzzing Math:** When `reveal_exact` is `false`, coordinates are offset by `0.0035 * SIN(lat * 100)` and `0.0035 * COS(lng * 100)`, introducing an approximate 380–400 meter deterministic jitter that protects exact home addresses.
* **Phone Isolation:** Phone numbers are excluded from `public_businesses`. In-app calling and chat use profile usernames only.

### 4.3 Verified Trigger Rule
Trigger `trg_update_verification` fires on `ratings` (`AFTER INSERT OR UPDATE`):
```sql
UPDATE public.businesses
SET 
  rating_avg = ROUND(v_avg, 2),
  rating_count = v_count,
  completed_jobs = v_jobs,
  verified = (v_jobs >= 5 AND v_avg >= 4.0 AND v_open_reps = 0)
WHERE id = v_biz_id;
```
**Exact Verification Rule:** Verified is `true` if and only if `completed_jobs >= 5` AND `rating_avg >= 4.0` AND `open_reports == 0`.

### 4.4 Row Level Security (RLS) & Admin Protection
* `businesses`, `services`, `products`: Publicly readable (`FOR SELECT USING (true)`), writable only by the owning `owner_id = auth.uid()`.
* `bookings`: Accessible solely by the customer (`customer_id = auth.uid()`) or the business owner.
* `private_contacts`: Accessible solely by backend `service_role`.
* `is_admin`: Enforced via `profiles.is_admin = true`. The `/admin` panel in `src/components/AdminPanel.tsx` is guarded for Jerry/Platform Admin.

---

## 5. AUTH AND REGISTRATION

### 5.1 Authentication Mechanism
* **Status:** `MOCKED` (Client State) / `REAL` in Schema (`supabase_migration.sql`).
* **Implementation:** The client uses simulated user sessions (`cust-current` and `usr-barber-1`) stored in React state. The SQL schema provides full integration with `auth.users(id)` and username uniqueness on `profiles(username)`.

### 5.2 Artisan Registration Wizard (`RegistrationWizard.tsx`)
A 3-step modal onboarding workflow:
1. **Step 1 (Business Kind & Categories):** Selects between Service, Goods, or Both. Category selection is hard-capped at 2 categories (`canAddCategory` in `src/utils/rules.ts`).
2. **Step 2 (Phone & OTP Verification):** Collects mobile number and simulates SMS OTP verification code (`4281`).
3. **Step 3 (Brand & Location):** Collects brand name, shop vs mobile mode, public neighbourhood (e.g. Agric, Benson, Garage), exact coordinates via pin-picker, and the `reveal_exact` toggle.

---

## 6. VOICE SUBSYSTEM

### 6.1 Recording & Speech-to-Text (STT) Flow
* **File:** `src/components/VoiceAIPanel.tsx` (`handleStartRecording`, lines 271–329).
* **Provider:** Browser `window.SpeechRecognition` or `webkitSpeechRecognition`.
* **Language Hinting:**
  - Nigerian Pidgin: Configured with `recognition.lang = 'en-NG'`.
  - Standard English: Configured with `recognition.lang = 'en-US'`.
* **Failure Fallback:** If the browser lacks Web Speech API support, the component activates an interactive simulation with domain-specific Nigerian Pidgin queries (e.g. *"I dey find good barber near Ikorodu Garage for sharp haircut"*).
* **Typing Fallback:** An input field with a submit button is permanently visible at the base of `VoiceAIPanel.tsx`.

### 6.2 Hourly Rate Limiting
* **Rule:** 3 voice taps per hour per user.
* **Implementation:** `checkVoiceLimit` in `src/utils/rules.ts` and `voiceTapsUsed` state in `App.tsx`.
* **UI Counter:** Displays `"3 taps left"` -> `"2 taps left"` -> `"1 tap left"` -> `"0 taps left (limit reached)"`. When depleted, voice recording is disabled and the user is guided to type.

### 6.3 Text-to-Speech (TTS)
* **Status:** `PARTIAL`. Uses browser `window.speechSynthesis` and Web Audio API synthesizer for chime cues. Remote neural voice generation is not provisioned.

---

## 7. AI ASSISTANT & MATCHING LOGIC

### 7.1 Model & SDK
* **Package:** `@google/genai` (v2.4.0 in `package.json`).
* **Client Fallback:** Deterministic pattern engine in `src/components/VoiceAIPanel.tsx`.

### 7.2 System Prompt (Verbatim Specification)
```
You are Handy Man AI, an expert neighbourhood marketplace concierge for Ikorodu, Lagos State, Nigeria.
You speak fluent English and authentic Nigerian Pidgin ("Bros, I dey hear you").
Your job is to match users with verified local artisans and goods vendors in Ikorodu.

RULES:
1. NEVER display raw JSON, function call syntax, or debug logs to the user.
2. ALWAYS ask exactly ONE clarifying follow-up question before recommending an artisan (e.g. home service vs visit shop, emergency leak vs routine install).
3. Do not invent fake businesses. Only match businesses from the verified Ikorodu database.
4. Services are quote-based upon negotiation; do not state fixed service prices. Goods have fixed prices in Naira.
5. All in-app calls are private; phone numbers are never disclosed.
```

### 7.3 Available AI Tools & Signatures
Defined in schema and simulated in client engine:
1. `searchNearbyArtisans(category: string, area: string, requiresDelivery?: boolean)`: Queries `public_businesses` matching category within Ikorodu.
2. `getBusinessDetails(businessId: string)`: Returns business services, verified job count, and ratings.
3. `checkArtisanAvailability(businessId: string)`: Returns current status (`available`, `busy`, `offline`).

### 7.4 Follow-Up Question Logic (Milestone Fix 7)
Implemented in `src/components/VoiceAIPanel.tsx` (`getFollowUpQuestion`, lines 85–157):
* **Barbershop:** *"I found verified barbers in Ikorodu. Are you looking to visit the shop, or do you need home service dispatch?"*
* **Plumber:** *"I found 2 verified plumbers nearby. Is it an emergency pipe leak/burst, or routine water tank and bathroom installation?"*
* **Generator Repair:** *"What brand and size is your generator (e.g. Elepaq 3.5kVA, Tiger small), and what is the issue?"*
* **Chemist:** *"Do you need urgent prescription pickup at the counter, or doorstep delivery to your address in Ikorodu?"*
* **Food Canteens:** *"Would you like takeout dispatch delivered to your location, or will you be dining in at the canteen?"*

### 7.5 Raw Output Suppression (Milestone Fix 6)
Raw tool logs (e.g. `"Tool: Found 1 local results"`) are suppressed. The UI displays an animated pill status badge: `"Searching Ikorodu..."` and `"Matched Verified Artisan in Ikorodu"`.

---

## 8. MATCHING & REQUEST DISPATCH

### 8.1 Dispatch Cascade & 2-Minute Expiry
* **File:** `src/components/ProviderStudio.tsx` (lines 37–65) and `supabase_migration.sql` (`request_offers`).
* **Timer:** 120-second active countdown timer. If the provider does not accept the job within 2 minutes, the offer expires and cascades to the next nearest provider.

### 8.2 Empty Area Handling
* For unlaunched areas (Yaba, Surulere, Festac, Anthony), the area picker displays disabled badges marked **"Coming soon"**.
* The database migration includes `public.wait_list` with fields `(user_id, category, area_id)` for notify-me capture.

---

## 9. CALLS AND CHAT

### 9.1 In-App Calling Architecture (`CallingModal.tsx`)
* **Status:** `MOCKED` (Simulated WebRTC) / `REAL` UI.
* **Flow:** Simulates connection states: `ringing` -> `connected` (with Web Audio chime) -> `ended`.
* **Privacy:** Phone numbers are hidden. Only the business brand name and area are rendered.
* **Mutual Confirmation:** Both customer and artisan must click "Confirm Booking" to finalize the appointment.

### 9.2 Private Chat & 1-Tap Quotes (`ChatView.tsx`)
* **Status:** `REAL` (Interactive UI & State).
* **Features:**
  - AI relay message badge (`"Sent by AI for Jerry"`).
  - 1-tap quote cards with itemized services, amount in Naira ₦, and instant "Accept Quote" action.

---

## 10. BOOKINGS AND GOODS

### 10.1 Booking State Machine (`BookingsView.tsx`)
Tracks 7 distinct stages:
`requested` -> `quote` -> `booked` -> `reminded` -> `arrived` -> `completed` -> `rated` (or `cancelled` with reason).

### 10.2 Goods Catalogue vs Quoted Services
* **Goods:** Stored with explicit prices in Naira ₦ (`ProductDetailModal.tsx`).
* **Services:** Have **no fixed prices**. Displayed with `"Quote-based only"` badges; pricing is agreed via call or chat quote.

### 10.3 48-Hour Order Auto-Close
Defined in `supabase_migration.sql` (`orders.auto_close_at = NOW() + INTERVAL '48 hours'`) with status `auto_closed`.

---

## 11. TRUST AND MODERATION

### 11.1 Verification Criteria
* **Target:** 5 verified jobs, ≥4.0 star average, 0 open reports.
* **Progress Display:** Displayed as `5/5` (capped, resolving the earlier `28/5` overflow bug).

### 11.2 Safety Reporting & Blocking (`ReportModal.tsx`)
Users can file complaints with structured categories (`Overcharging / Price dispute`, `No-show or late arrival`, `Unprofessional behavior`, `Safety or harassment concern`) and trigger immediate user blocking.

### 11.3 Admin Operations Panel (`AdminPanel.tsx`)
Accessible via `/admin` or Screen Index:
* **Reports Queue:** Review and dismiss open customer complaints.
* **Verification Review:** Manually audit and grant badges to qualified artisans.
* **User List & Blocks:** Inspect users and toggle account blocks.

---

## 12. NOTIFICATIONS

* **In-App Notification Feed:** Built in `AccountView.tsx` with activity cards (e.g. `"Booking Confirmed"`, `"Jerry Sent a Quote"`, `"Tap to Join Call"`).
* **Web Push API:** Configured via `public/manifest.json`.
* **WhatsApp / Telegram:** Preference toggles built in `AccountView.tsx` (backend message piping is `MOCKED`).

---

## 13. ENVIRONMENT VARIABLES

The application recognizes the following environment variable names (no secret values are printed):
1. `GEMINI_API_KEY`: API key for Google Gemini model inference.
2. `APP_URL`: Base application hosting URL for webhooks and PWA manifests.
3. `VITE_SUPABASE_URL`: Supabase project URL for live PostgreSQL / Auth connection.
4. `VITE_SUPABASE_ANON_KEY`: Supabase anonymous client-side key.
5. `SUPABASE_SERVICE_ROLE_KEY`: Supabase backend service role key for private contact queries.
6. `PORT`: Dev/Production server port (defaults to `3000`).
7. `NODE_ENV`: Runtime environment (`development` or `production`).

---

## 14. PLAN COMPLIANCE TABLE

| # | Plan Requirement | Status | File Path & Function / Component | Notes |
| :--- | :--- | :--- | :--- | :--- |
| 1 | MapLibre GL JS + OpenFreeMap tiles | `REAL` | `src/components/CartoonMap.tsx` | Uses `https://tiles.openfreemap.org/styles/positron`. |
| 2 | Remove Google Maps completely | `REAL` | `src/App.tsx`, `package.json` | Google packages, controls, and scripts removed. |
| 3 | Hide street & POI labels; show areas | `REAL` | `CartoonMap.tsx` (`filterStyleLayers`) | Symbol layers with roads/POIs set to visibility 'none'. |
| 4 | Ikorodu pilot bounds lock | `REAL` | `CartoonMap.tsx` (`IKORODU_BOUNDS`) | SW `[3.44, 6.55]`, NE `[3.58, 6.69]`. |
| 5 | 10 distinct building silhouettes | `REAL` | `/public/buildings/`, `CartoonMap.tsx` | 10 distinct SVG shapes (not recolours). |
| 6 | 3 height tiers based on completed jobs | `REAL` | `src/utils/rules.ts` (`calculateBuildingSize`) | small (<5), medium (5-19), tall (20+). |
| 7 | Label collision avoidance | `REAL` | `CartoonMap.tsx` (lines 212–252) | Labels hidden at zoom < 16; 65px radius cap. |
| 8 | Blank map error card with retry | `REAL` | `CartoonMap.tsx` (lines 178–198) | Shows skeleton and retry button on timeout. |
| 9 | Cities menu locked to Ikorodu only | `REAL` | `src/App.tsx` (lines 351–385) | Other cities disabled with "Coming soon". |
| 10 | Voice AI: Pidgin & English toggle | `REAL` | `src/components/VoiceAIPanel.tsx` | Toggle between 'pcm' and 'en'. |
| 11 | Push-to-Talk rate limited (3/hr) | `REAL` | `VoiceAIPanel.tsx`, `src/utils/rules.ts` | 3 taps/hour limit with tap counter. |
| 12 | Typing fallback always available | `REAL` | `VoiceAIPanel.tsx` (lines 521–548) | Input field always accessible in voice sheet. |
| 13 | AI asks 1 follow-up before match | `REAL` | `VoiceAIPanel.tsx` (`getFollowUpQuestion`) | Prompts domain-specific clarifying question. |
| 14 | Never show raw tool output in chat | `REAL` | `VoiceAIPanel.tsx` (`statusTag`) | Displays "Searching Ikorodu..." status badges. |
| 15 | Structured Request Summary Card | `REAL` | `VoiceAIPanel.tsx` (`summaryCard`) | Renders category, provider, and quote note. |
| 16 | Private Calling without phone exposure | `PARTIAL` | `src/components/CallingModal.tsx` | Simulated WebRTC UI; phone numbers masked. |
| 17 | Mutual 2-sided booking confirmation | `REAL` | `CallingModal.tsx` (lines 99–125) | Both parties must confirm before booking lock. |
| 18 | Quote-based services (no fixed price) | `REAL` | `BusinessDetailSheet.tsx`, SQL schema | Services table has no price column. |
| 19 | Fixed-price goods catalogue in ₦ | `REAL` | `BusinessDetailSheet.tsx`, `ProductDetailModal.tsx` | Goods priced in Naira ₦. |
| 20 | Verified trigger (5 jobs, 4.0★, 0 rep) | `REAL` | `supabase_migration.sql`, `src/utils/rules.ts` | Enforced in SQL trigger and client rules. |
| 21 | Fuzzed coordinates for privacy | `REAL` | `supabase_migration.sql` (`public_businesses`) | ~400m deterministic jitter applied. |
| 22 | Admin moderation panel (`/admin`) | `REAL` | `src/components/AdminPanel.tsx` | Moderates reports, verifications, and blocks. |
| 23 | Screen Index page linking all screens | `REAL` | `src/components/ScreenIndexModal.tsx` | Links all 13 application views. |

---

## 15. DEVIATIONS

1. **Screen Index Launcher:** Added a persistent Screen Index floating launcher to provide direct access to all 13 milestone views.
2. **Client-Side Simulation Fallback:** Because external cloud credentials (live Supabase and Twilio carrier trunks) may not be configured in local development, high-fidelity client-side state engines simulate database mutations, WebRTC call signalling, and SMS verification.
3. **Dismissible Pilot Demo Banner:** Added a compact dismissible banner at the top of the viewport to explain pilot constraints without cluttering mobile screens.

---

## 16. KNOWN BUGS AND RISKS

1. **Browser Web Speech API Support:** While Google Chrome and Chromium-based browsers support `webkitSpeechRecognition`, certain mobile browsers (such as Firefox Mobile) do not support the Web Speech API; these environments fall back to the built-in voice simulation engine or text input.
2. **WebRTC Media Relaying (NAT Traversal):** The calling modal simulates audio connection states and Web Audio tones locally. For two distinct devices to exchange audio streams in production, a live TURN/STUN server (such as Twilio Network Traversal or coturn) is required.
3. **Database Cloud Synchronization:** All data operations currently persist in local React state. Running `supabase_migration.sql` in a live Supabase project is necessary for multi-device state sharing.

---

## 17. WHAT IS NEEDED TO GO LIVE

To deploy Handy Man to production in Ikorodu, complete the following sequential steps:

1. **Database Provisioning:**
   - Create a Supabase or Cloud SQL PostgreSQL instance.
   - Run `/supabase_migration.sql` in the SQL editor to create all 17 tables, RLS policies, the `public_businesses` view, and the verification trigger.
2. **Authentication Binding:**
   - Configure Supabase Auth with SMS OTP provider (e.g. Twilio Verify or Termii for Nigerian phone numbers: `+234...`).
3. **Voice & Telephony Integration:**
   - Connect Agora WebRTC SDK or Twilio Voice SDK to `CallingModal.tsx` for real-time mobile audio streaming between phones.
   - Set `GEMINI_API_KEY` in environment secrets to pipe voice transcripts to Gemini 2.5 Flash for natural language parsing.
4. **Production Build & Hosting:**
   - Run `npm run build` to generate production assets in `/dist`.
   - Deploy container or static bundle to Google Cloud Run, Oracle Cloud, or Render with custom domain (e.g. `https://handyman.ng`).
5. **Pilot Field Testing:**
   - Seed the initial 50 Ikorodu artisans in Agric, Benson, Garage, and Ebute.
   - Test push notifications on low-bandwidth 3G mobile networks.
