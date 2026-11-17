# Handy Man — Codebase Index

> **Generated:** 17 November 2026  
> **Branch:** `feature/elevenlabs-voice-lab`  
> **HEAD:** `256d14a` — `chore: set package.json engines to >=24`  
> **Scope:** application source, server, database schema, tests, scripts and configuration

This document is the entry point for engineers and AI agents working in this repository. It
describes what each module is responsible for, how the layers connect, where data lives, and
which parts of the documented architecture are still aspirational. It is paired with a
machine-readable manifest at [`codebase-index.json`](./codebase-index.json).

---

## 1. At a glance

| Item | Value |
| --- | --- |
| Product | **Handy Man** — a hyperlocal marketplace for Ikorodu, Lagos, Nigeria |
| Core jobs | Find a verified artisan (quote-based service) or buy local goods (fixed price) |
| Interface languages | English (`en`) and Nigerian Pidgin (`pcm`) |
| Speech languages | English, Pidgin, Hausa, Yoruba, Igbo (`en`, `pcm`, `ha`, `yo`, `ig`) |
| Front end | React 19, Vite 8, Tailwind CSS 4, daisyUI 5, lucide-react, MapLibre GL |
| Back end | Express 4 on Node.js >= 24, TypeScript executed with `tsx` |
| AI | Google Gemini 2.5 Flash (`@google/genai`), versioned system prompt v2.1.0 |
| Voice | ElevenLabs `eleven_v3` (TTS) and `scribe_v2` (STT), server-side only |
| Data | In-memory seed adapters today; Supabase PostgreSQL schema + RLS + RPCs provided |
| Validation | Zod 4 at every external boundary (HTTP, AI, domain entities) |
| Verification rule | 5+ completed jobs, rating >= 4.0, 0 open reports, 3+ distinct raters |
| Tests | Node `node:test` through `tsx`; 6 test files, domain/matching/voice/security focused |
| Entry points | `index.html` → `src/main.tsx`; server `server.ts` |
| Utility routes | `/dev/voice-lab` (admin voice lab), `/admin` (admin panel) |

### Repository size

| Area | Files | Lines |
| --- | --- | --- |
| `src/` | 46 | 12,777 |
| `server/` + `server.ts` | 11 | 2,589 |
| `scripts/` | 4 | 1,942 |
| Database migrations/seeds | 2 | 1,267 |
| Buildings / static assets | 32 SVG + PDFs | — |

---

## 2. System context

```
┌─────────────────────────────────────────────────────────────────────┐
│ Browser (React 19 SPA)                                              │
│                                                                     │
│  main.tsx ──► App.tsx ──► map / bookings / chats / profile          │
│                 │                                                   │
│                 ├─ components/   (screens, sheets, modals)          │
│                 ├─ features/     (auth, landing, onboarding,        │
│                 │                 voice, matching, admin)           │
│                 ├─ shared/ui     (Button, Card, Field, …)           │
│                 ├─ i18n/         (en, pcm strings)                  │
│                 └─ infra/        (ElevenLabs + browser speech)      │
└───────────────┬─────────────────────────────────────────────────────┘
                │  /api/voice/*        /api/ai/turn      /api/matching
                ▼                      ▼                 ▼
┌─────────────────────────────────────────────────────────────────────┐
│ Express server (server.ts)                                          │
│                                                                     │
│  voiceRoutes → admin auth → rate limiter → credit guard → cache     │
│                     │                                               │
│                     ▼                                               │
│              ElevenLabs API        Gemini API      Deterministic    │
│                                                   matching engine   │
└───────────────┬─────────────────────────────────────────────────────┘
                │ server-only keys (never VITE_)
                ▼
┌─────────────────────────────────────────────────────────────────────┐
│ Supabase (schema only today)                                        │
│  24 tables · 26 RLS policies · 17 SQL functions                      │
│  Auth user check · admin roles · rate limits · credit usage          │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 3. Architecture and dependency rules

### 3.1 Layers

| Layer | Location | Rule |
| --- | --- | --- |
| Domain | `src/core/domain/` | Pure TypeScript. Zod schemas, typed state machines, entity extraction. No React, no I/O. |
| Ports | `src/core/ports/` | Interfaces only. The contract every adapter implements. |
| Adapters | `src/infra/` | Implement ports. In-memory now, Supabase later. Browser + HTTP speech adapters. |
| Features | `src/features/` | Feature UI and feature-local model. Depends on core, shared and infra. |
| Legacy screens | `src/components/` | The bulk of current screens. Depends on `src/types`, `utils`, `shared/ui`. |
| Shared UI | `src/shared/ui/` | Presentational primitives. No business rules. |
| Server | `server.ts`, `server/` | Composition root for HTTP, secrets, rate limits and vendor APIs. |

Intended dependency direction:

```
components / features  →  core/domain, core/ports, shared
infra                  →  core/ports, core/domain
server                 →  server/*, core/domain, features/matching, data
core                   →  nothing outside core and zod
```

### 3.2 Non-negotiable project rules (from `AGENTS.md`)

- Keep the scaffolded stack; no new UI framework or component library.
- Styling is Tailwind + daisyUI; icons are lucide-react.
- All backend access goes through ports; components never call a backend directly.
- Validate all external and AI output with Zod; no `any`.
- Secrets live in environment variables and only on the server.
- RLS on every Supabase table; clients cannot mutate protected columns.
- Every screen needs loading, empty and error states.
- All user-facing strings live in i18n (`en`, `pcm`); sample data is labelled `[Sample]`.
- No payments, no invented statistics, no raw tool/debug output in the UI.

### 3.3 Document precedence

| File | Role |
| --- | --- |
| `AGENTS.md` | Day-to-day coding rules for this repository. |
| `CONTRACT.md` | Agent contract: scope, hard stops, testing and definition of done. |
| `HANDOFF.md` | Product specification: flows, screens, launch plan, build prompts. |
| `AUDIT_REPORT.md` | Point-in-time technical audit and feature status. |

---

## 4. Repository map

```
Handy-man-AI/
├── AGENTS.md                       # Coding rules (authoritative)
├── CONTRACT.md                     # Agent contract and definition of done
├── HANDOFF.md                      # Product master document
├── AUDIT_REPORT.md                 # Technical audit snapshot
├── package.json                    # Scripts and dependencies (Node >= 24)
├── tsconfig.json                   # Strict-ish TS config, @/* path alias
├── vite.config.ts                  # React + Tailwind, vendor chunking, HMR toggle
├── index.html                      # SPA shell
├── metadata.json                   # AI Studio app manifest
├── server.ts                       # Express entry point and route composition
├── supabase_migration.sql          # Full schema, RLS, triggers, RPCs
├── supabase_seed.sql               # Pilot area / seed rows
├── .env.example                    # Environment template
├── docs/
│   ├── CODEBASE_INDEX.md           # This document
│   └── codebase-index.json         # Machine-readable module manifest
├── public/
│   ├── buildings/                  # 10 building types × 3 height tiers (SVG)
│   ├── manifest.json               # PWA manifest
│   └── assets/aistudio/            # Source project PDFs
├── scripts/
│   ├── build-silhouettes.js        # Generates the SVG building set
│   ├── voice-smoke.ts              # End-to-end voice smoke test
│   ├── setup-throwaway-db.sql      # Local/throwaway DB bootstrap
│   └── phase3_security_test.sql    # Database security assertions
├── server/
│   ├── admin.ts                    # Bearer user check, admin check, dev bypass
│   ├── aiTools.ts                  # Zod schemas + Gemini tool declarations
│   ├── creditGuard.ts              # ElevenLabs daily/monthly spend caps
│   ├── elevenlabs.ts               # TTS/STT client, retries, error mapping
│   ├── phraseCache.ts              # SHA-256 disk cache for synthesized audio
│   ├── rateLimiter.ts              # Lab + conversation sliding windows
│   ├── systemPrompt.ts             # Versioned AI system prompt (v2.1.0)
│   ├── voiceRoutes.ts              # /api/voice router
│   ├── elevenlabs.test.ts          # Voice client tests
│   └── securityAndLimits.test.ts   # Auth, rate limit, credit, fallback tests
└── src/
    ├── main.tsx                    # React root; /dev/voice-lab split
    ├── App.tsx                     # App shell, state, navigation, modals
    ├── index.css                   # Tailwind import, theme tokens, base styles
    ├── components/                 # Screens and modals (15 files)
    ├── core/
    │   ├── domain/                 # models.ts, stateMachines.ts, speech.ts (+ tests)
    │   └── ports/                  # Repository, speech, LLM, clock, notifier ports
    ├── features/
    │   ├── admin/ui/               # VoiceLabPage (/dev/voice-lab)
    │   ├── auth/                   # AuthModal
    │   ├── landing/                # LandingPage
    │   ├── matching/               # Engine, taxonomy, tests
    │   ├── onboarding/             # OnboardingModal
    │   └── voice/                  # LiveConversationModal
    ├── infra/                      # In-memory adapters, container, speech adapters
    ├── data/seedData.ts            # [Sample] businesses, bookings, orders, chats
    ├── i18n/strings.ts             # en + pcm dictionaries
    ├── shared/ui/                  # Button, Card, EmptyState, Field, StatusChip
    ├── types/index.ts              # UI-facing camelCase domain types
    └── utils/rules.ts              # Verification, fuzzing, building tiers, money
```

---

## 5. Module catalog

### 5.1 Application shell and screens

| Path | LOC | Responsibility | Key exports / notes |
| --- | --- | --- | --- |
| `src/main.tsx` | 20 | DOM entry. Sends `/dev/voice-lab` to the lazy Voice Lab, everything else to `App`. | `createRoot`; lazy `VoiceLabPage` |
| `src/App.tsx` | 814 | App shell: language, current user (demo), tab navigation, seed-backed collections, modal routing, demo ribbon, `/admin` deep link. | default `App`; lazy `CartoonMap`, `LiveConversationModal` |
| `src/index.css` | 58 | Tailwind import, daisyUI theme, font stack, global base. | CSS only |
| `src/components/CartoonMap.tsx` | 499 | MapLibre 3D map over OpenFreeMap Positron; Ikorodu bounds; label filtering; SVG building markers; category filter. | `CartoonMap`, `IKORODU_LANDMARKS` |
| `src/components/BuildingMarker.tsx` | 131 | Renders the correct building silhouette and height tier for a business. | `BuildingMarker`; uses `calculateBuildingSize` |
| `src/components/BusinessDetailSheet.tsx` | 315 | Bottom sheet: verification progress, services (quote-based), product catalogue, call/chat/request actions. | `BusinessDetailSheet` |
| `src/components/ProductDetailModal.tsx` | 215 | Goods ordering: quantity, pickup vs delivery, creates `Order`. | `ProductDetailModal` |
| `src/components/CallingModal.tsx` | 320 | Simulated private call flow with timer, mute/speaker controls and post-call booking. | `CallingModal` |
| `src/components/ChatView.tsx` | 175 | Private thread, AI relay badges, one-tap quote acceptance. | `ChatView` |
| `src/components/BookingsView.tsx` | 516 | Customer/Provider bookings and orders hub, stage timeline, completion and rating. | `BookingsView` |
| `src/components/ProviderStudio.tsx` | 430 | Provider dashboard: availability toggle, incoming offers with 2-minute cascade, AI suggestion cards. | `ProviderStudio` |
| `src/components/RegistrationWizard.tsx` | 385 | Three-step artisan registration with category limits, location mode and map pin. | `RegistrationWizard` |
| `src/components/AccountView.tsx` | 298 | Profile, language/settings, notification feed, role entry points. | `AccountView` |
| `src/components/AdminPanel.tsx` | 248 | Admin moderation: reports, verification queue, blocks. | `AdminPanel` |
| `src/components/ReportModal.tsx` | 120 | Report a business and optionally block it. | `ReportModal` |
| `src/components/ScreenIndexModal.tsx` | 254 | Developer/navigation index linking every screen. | `ScreenIndexModal`, `ScreenIndexModalProps` |
| `src/components/DevCoverageModal.tsx` | 108 | OSM footprint density inspector for pilot coverage. | `DevCoverageModal` |
| `src/components/VoiceAIPanel.tsx` | 612 | Legacy push-to-talk panel: transcript, Pidgin toggle, follow-up questions. Not currently imported by `App`. | `VoiceAIPanel` |

### 5.2 Feature modules

| Path | LOC | Responsibility | Key exports / notes |
| --- | --- | --- | --- |
| `src/features/voice/LiveConversationModal.tsx` | 1015 | Full-screen turn-taking voice conversation: mic capture, STT, Gemini turn, TTS playback, state machine, summary and hand-off to matching. | `LiveConversationModal` |
| `src/features/admin/ui/VoiceLabPage.tsx` | 596 | `/dev/voice-lab` console. Supabase sign-in, admin gate, per-language TTS/STT checks, capability matrix, credit status. | `VoiceLabPage` |
| `src/features/auth/AuthModal.tsx` | 482 | Login/register UI for customers and providers (currently simulated). | `AuthModal` |
| `src/features/landing/LandingPage.tsx` | 194 | Marketing/entry screen with value propositions and role CTAs. | `LandingPage` |
| `src/features/onboarding/OnboardingModal.tsx` | 121 | First-run explainer carousel. | `OnboardingModal` |
| `src/features/matching/matchingEngine.ts` | 210 | Deterministic intent classification and business matching. Strict no-fallback contract. | `matchArtisans`, `classifyIntent`, `extractLocationFromQuery`, `MatchResult` |
| `src/features/matching/taxonomy.ts` | 341 | Category taxonomy: English + Pidgin keywords, synonyms and category metadata. | `CATEGORY_TAXONOMY`, `CategoryDefinition` |
| `src/features/matching/matching.test.ts` | 81 | Contract tests for bitter leaf, plumber, generator, barber, unknown query, location priority. | — |

### 5.3 Core domain

| Path | LOC | Responsibility | Key exports |
| --- | --- | --- | --- |
| `src/core/domain/models.ts` | 209 | Zod schemas and inferred types for every persisted entity (`snake_case`). | `AreaSchema`, `BusinessSchema`, `RequestSchema`, `RequestOfferSchema`, `BookingSchema`, `OrderSchema`, `VoiceSessionStateSchema`, … |
| `src/core/domain/stateMachines.ts` | 716 | Pure reducers for booking, order and voice lifecycles; entity extraction; persistent voice preferences; verification and building-tier helpers; hourly session cap. | `transitionBooking`, `transitionOrder`, `transitionVoiceConversation`, `createInitialVoiceConversationContext`, `extractVoiceEntities`, `checkVerifiedStatus`, `calculateBuildingTier`, `checkVoiceHourlySessionLimit` |
| `src/core/domain/speech.ts` | 90 | Speech language matrix, model constants and ElevenLabs language-code mapping. | `SPEECH_LANGUAGES`, `ELEVENLABS_TTS_MODEL`, `ELEVENLABS_STT_MODEL`, `TTS_LANGUAGE_SUPPORT`, `STT_LANGUAGE_SUPPORT`, `isTtsSupported`, `isSttSupported`, `isExperimental` |
| `src/core/domain/stateMachines.test.ts` | 348 | Booking/order/voice transitions, session limits, verification thresholds, building tiers, entity extraction. | — |
| `src/core/domain/speech.test.ts` | 59 | Language support matrix and experimental pairs. | — |

### 5.4 Ports and adapters

| Path | LOC | Responsibility | Key exports |
| --- | --- | --- | --- |
| `src/core/ports/index.ts` | 84 | The application's data and service contracts. | `BusinessRepository`, `RequestRepository`, `BookingRepository`, `OrderRepository`, `ChatRepository`, `SpeechToTextPort`, `TextToSpeechPort`, `LlmClientPort`, `ClockPort`, `NotifierPort` |
| `src/infra/InMemoryAdapters.ts` | 335 | In-memory implementations seeded from `seedData`; deterministic LLM; system clock; local notifier. | `InMemoryBusinessRepository`, `InMemoryRequestRepository`, `InMemoryBookingRepository`, `InMemoryOrderRepository`, `InMemoryChatRepository`, `DeterministicLlmClient`, `SystemClock`, `LocalNotifier` |
| `src/infra/container.ts` | 33 | Global singleton wiring of the adapters. **Not yet consumed by the UI.** | `appContainer`, `AppContainer` |
| `src/infra/ElevenLabsSpeech.ts` | 282 | Client-side speech adapters that call `/api/voice/*`, load capabilities and fall back to the browser on quota/rate errors. | `ElevenLabsSpeechToText`, `ElevenLabsTextToSpeech`, `loadSpeechCapabilities`, `VoiceApiError`, `createTextToSpeech` |
| `src/infra/BrowserSpeech.ts` | 54 | Web Speech API fallback TTS/STT. | `BrowserTextToSpeech`, `BrowserSpeechToText` |

### 5.5 Server

| Path | LOC | Responsibility | Key exports |
| --- | --- | --- | --- |
| `server.ts` | 175 | Express entry: JSON limits, security headers, CORS, health, voice router, AI turn, matching, jobs inspector, Vite/static serving. | Express `app`; startup |
| `server/voiceRoutes.ts` | 179 | `/api/voice` router: dev token, capabilities, admin check, TTS, STT; auth + rate limit per request. | `voiceRouter` |
| `server/elevenlabs.ts` | 354 | Server-only ElevenLabs client: Zod request schemas, size/duration caps, retry on 429, typed errors, audio cache, credit accounting. | `TtsRequestSchema`, `SttRequestSchema`, `synthesizeSpeech`, `transcribeAudio`, `isVoiceConfigured`, `VoiceError` |
| `server/admin.ts` | 219 | Bearer-token user verification against Supabase Auth; admin check via `app_metadata`/`profiles.is_admin`; strict loopback dev bypass. | `verifyUser`, `requireAdmin`, `isLocalhostDevRequest`, `AdminCheckError` |
| `server/rateLimiter.ts` | 202 | Sliding-window limits: lab 10/10 min; conversation 20 requests/session, 3 sessions/hour. Disk persistence plus optional Supabase RPC. | `checkUserRateLimit`, `checkUserRateLimitAsync`, `RateLimitPurpose` |
| `server/creditGuard.ts` | 324 | Daily/monthly character and audio-second caps; disk persistence plus service-role RPC. | `checkCreditGuard`, `checkSttCreditGuard`, `recordSynthesizedChars`, `recordTranscribedSeconds`, `getCreditGuardStatus` |
| `server/phraseCache.ts` | 62 | SHA-256 keyed MP3 cache in `.voice-lab/cache`. | `getCachedAudio`, `saveCachedAudio` |
| `server/systemPrompt.ts` | 36 | Versioned AI system prompt (v2.1.0): tone, truthfulness, privacy, no raw tool output. | `HANDY_MAN_SYSTEM_PROMPT` |
| `server/aiTools.ts` | 152 | Zod schemas and Gemini tool declarations: search businesses/products, create request, set status, upsert product. **Declarations are not yet bound to the Gemini call.** | `AI_TOOL_DECLARATIONS`, `*ParamsSchema` |
| `server/elevenlabs.test.ts` | 243 | TTS/STT caps, language mapping, retry behaviour, typed errors, secret redaction. | — |
| `server/securityAndLimits.test.ts` | 643 | Rate limits, credit guard, cache, admin auth, dev bypass spoofing, Supabase fallback, cross-user isolation. | — |

### 5.6 Data, i18n, shared UI, types

| Path | LOC | Responsibility | Key exports |
| --- | --- | --- | --- |
| `src/data/seedData.ts` | 1171 | `[Sample]` businesses, bookings, orders, chats, AI suggestions, reports, notifications for the Ikorodu pilot. | `SEEDED_BUSINESSES`, `SEEDED_BOOKINGS`, `SEEDED_ORDERS`, `SEEDED_CHATS`, `SEEDED_AI_SUGGESTIONS`, `SEEDED_REPORTS`, `SEEDED_NOTIFICATIONS` |
| `src/i18n/strings.ts` | 252 | English and Nigerian Pidgin dictionaries, including Voice Lab strings. | `translations`, `getTranslation`, `TranslationStrings` |
| `src/types/index.ts` | 190 | UI-facing camelCase entity types used by screens and seed data. Overlaps with `core/domain/models.ts`. | `Business`, `Booking`, `Order`, `ChatMessage`, `LanguageCode`, … |
| `src/shared/ui/Button.tsx` | 53 | Primary/secondary/ghost button variants. | `Button` |
| `src/shared/ui/Card.tsx` | 26 | Surface container. | `Card` |
| `src/shared/ui/EmptyState.tsx` | 47 | Empty-state block. | `EmptyState` |
| `src/shared/ui/Field.tsx` | 38 | Labelled input. | `Field` |
| `src/shared/ui/StatusChip.tsx` | 57 | Availability/booking/order status chip. | `StatusChip`, `StatusType` |
| `src/utils/rules.ts` | 100 | Verification, coordinate fuzzing, building tiers, voice limits, rating permission, category cap, Naira formatting. | `calculateBuildingSize`, `isVerifiedBusiness`, `getFuzzedCoordinates`, `checkVoiceLimit`, `canCustomerRate`, `canAddCategory`, `formatNaira`, `formatVerificationProgress` |
| `src/utils/rules.test.ts` | 75 | Unit tests for the above rules. | — |

### 5.7 Scripts, database and static assets

| Path | Responsibility |
| --- | --- |
| `scripts/voice-smoke.ts` | End-to-end voice smoke test over the language matrix; validates configuration and reports per-language results. |
| `scripts/build-silhouettes.js` | Generates the 30 SVG building silhouettes (10 types × 3 tiers) in `public/buildings/`. |
| `scripts/setup-throwaway-db.sql` | Bootstraps a disposable database for security tests. |
| `scripts/phase3_security_test.sql` | SQL assertions for RLS, role checks and protected columns. |
| `supabase_migration.sql` | Complete schema: 24 tables, 26 RLS policies, 17 functions, triggers and the `public_businesses` privacy view. |
| `supabase_seed.sql` | Pilot seed rows (areas and reference data). |
| `public/buildings/*.svg` | Building markers with three visual tiers (`small`, `medium`, `tall`). |
| `public/manifest.json` | PWA manifest. |
| `public/assets/aistudio/*.pdf` | Original product documents. |

---

## 6. Runtime flows

### 6.1 Application boot and navigation

1. `index.html` loads `/src/main.tsx`.
2. `main.tsx` checks `window.location.pathname`. `/dev/voice-lab` mounts the lazy `VoiceLabPage`; every other path mounts `App`.
3. `App.tsx` initialises demo state: a signed-in customer, `en` language, seed businesses/bookings/orders/chats and modal flags.
4. Primary tabs are `map`, `bookings`, `chats`, `profile`. The floating mic opens `LiveConversationModal`.
5. `/admin` (or `?admin=1`) opens `AdminPanel`; `?demo=1` shows the demo ribbon.
6. `ScreenIndexModal` is the developer navigation index across all screens.

### 6.2 Voice request pipeline

```
LiveConversationModal / VoiceAIPanel
  │  record audio (browser MediaRecorder)
  ▼
ElevenLabsSpeechToText.transcribe()
  │  POST /api/voice/stt  { audioBase64, durationMs, language, sessionId, purpose }
  ▼
voiceRoutes
  │  1. verifyUser (Supabase bearer token; loopback dev bypass)
  │  2. rate limit by purpose (lab / conversation)
  │  3. Zod validate; reject > 5 MB or > 20 s
  ▼
server/elevenlabs.transcribeAudio()
  │  4. credit guard: daily/monthly audio seconds
  │  5. ElevenLabs scribe_v2 (+ language code)
  ▼
transcript returned to the client (never logged or stored)
  │
  ▼
POST /api/ai/turn  →  Gemini 2.5 Flash + system prompt
  │  deterministic follow-up fallback when no API key
  ▼
voice conversation state machine updates context / extraction
  │
  ▼
ElevenLabsTextToSpeech.speak()
  │  POST /api/voice/tts  { text, language, purpose }
  │  auth → rate limit → Zod (<= 3000 chars) → credit guard → phrase cache
  ▼
ElevenLabs eleven_v3 audio  →  browser playback
  │  on 402/429: transparent fallback to BrowserTextToSpeech
  ▼
Transcript summary → matching / request creation
```

**Speech language matrix** (`src/core/domain/speech.ts`):

| Language | TTS | STT | Notes |
| --- | --- | --- | --- |
| English `en` | `eleven_v3`, `en` | `scribe_v2`, `eng` | Full support |
| Pidgin `pcm` | `eleven_v3`, `en` voice | `scribe_v2`, `eng` | Experimental STT mapping |
| Hausa `ha` | `eleven_v3`, `ha` | `scribe_v2`, `hau` | Full support |
| Yoruba `yo` | `eleven_v4`, `yo` | `scribe_v2`, `yor` | TTS uses v4 |
| Igbo `ig` | `eleven_v4`, no code | `scribe_v2`, `ibo` | Experimental synthesis |

**Limits and guards**

| Guard | Value | Location |
| --- | --- | --- |
| TTS characters per request | 3,000 | `server/elevenlabs.ts` |
| STT audio size | 5 MB | `server/elevenlabs.ts` |
| STT duration | 20 seconds | `server/elevenlabs.ts` |
| Daily TTS characters | 400 (env override) | `server/creditGuard.ts` |
| Monthly TTS characters | 8,000 (env override) | `server/creditGuard.ts` |
| Daily STT audio seconds | 120 (env override) | `server/creditGuard.ts` |
| Lab rate limit | 10 requests / 10 minutes | `server/rateLimiter.ts` |
| Conversation rate limit | 20 requests / session | `server/rateLimiter.ts` |
| Conversation sessions | 3 / hour | `server/rateLimiter.ts` |

### 6.3 Deterministic matching

`matchArtisans(query, businesses, { area })`:

1. Normalise the query.
2. `classifyIntent` scores English and Pidgin keywords against `CATEGORY_TAXONOMY`.
3. `extractLocationFromQuery` detects Ikorodu sub-areas (and known Lagos areas).
4. Filter to the matched category, prefer the requested area, then rank by availability, verification and rating.
5. If no category matched, try direct brand/product/service text matches.
6. Return `MatchResult` with `matchedCategory`, `detectedKeywords`, `results`, `isNoMatch`, `suggestEmptyArea`.

Contract: an unrecognised query returns an explicit no-match with empty results. It must never
fall back to an unrelated business category.

### 6.4 Booking lifecycle

```
requested ──SUBMIT_QUOTE──► quote ──ACCEPT_QUOTE──► booked
                                                   │
                                 MARK_ARRIVED / SEND_REMINDER
                                                   │
                                           CONFIRM_COMPLETION (customer)
                                           CONFIRM_COMPLETION (provider)
                                                   │ both confirmed
                                                   ▼
                                               completed ──SUBMIT_RATING──► rated
```

`CANCEL` is allowed from any stage except `completed` and `rated`. Illegal actions throw.

### 6.5 Order lifecycle

```
pending ──DISPATCH_ON_THE_WAY──► on_the_way ──CONFIRM_DELIVERED──► delivered
   │                                  │
   │                                  └──CHECK_AUTO_CLOSE after 48 h──► auto_closed
   └──CANCEL──► cancelled
```

The 48-hour timer starts at `on_the_way`, not at order creation.

### 6.6 Voice session lifecycle

States: `idle`, `connecting`, `listening`, `user_speaking`, `thinking`, `ai_speaking`,
`ending`, `summarising`, `done`, `error`.

`transitionVoiceConversation` also performs single-pass entity extraction (location, service,
fault), persists preferences to `localStorage` under `handyman_user_voice_preferences`, and
prevents the assistant from re-asking for a location it already knows.

---

## 7. Data model and persistence

### 7.1 Zod entities (`src/core/domain/models.ts`)

| Entity | Key fields | Rules |
| --- | --- | --- |
| `Area` | `id`, `name`, `lga`, centroid | Pilot geography |
| `Business` | owner, brand, kind, categories (1–2), location mode, status, building type, verification, ratings, services, products | Protected columns: `verified`, rating fields, stage fields |
| `Service` | `id`, `business_id`, `name`, description | Quote-based; deliberately no price column |
| `Product` | `price_kobo` (integer), `stock`, `unit_name` | Goods only; integer Kobo |
| `Request` / `RequestSummary` | intent, category, items, area, urgency, language, notes | `open → matched / expired / cancelled` |
| `RequestOffer` | business, status, `expires_at` | 2-minute cascade |
| `Booking` | stage, schedule, confirmations, quoted price | Typed state machine |
| `Order` | items, fulfilment, status, `on_the_way_at`, `auto_close_at` | 48-hour auto-close |
| `VoiceSessionState` | lifecycle enum | Drives the voice state machine |

### 7.2 Supabase schema (`supabase_migration.sql`)

**Geography, identity and roles**

| Table | Purpose |
| --- | --- |
| `areas` | Pilot areas and centroids |
| `profiles` | User profile, admin flag |
| `private_contacts` | Phone numbers kept out of public reads |
| `user_roles` | Role assignments (`customer`, `provider`, `admin`) |

**Business directory**

| Table | Purpose |
| --- | --- |
| `businesses` | Public business record |
| `business_locations` | Exact coordinates (private) |
| `services` | Quote-based service catalogue |
| `products` | Goods catalogue in Kobo |

**Demand and matching**

| Table | Purpose |
| --- | --- |
| `requests` | Customer requests |
| `request_offers` | Per-business offers with expiry |
| `wait_list` | Empty-area demand capture |

**Transactions and trust**

| Table | Purpose |
| --- | --- |
| `bookings` | Service bookings and stage |
| `orders` | Goods orders and fulfilment |
| `ratings` | Ratings and distinct-rater tracking |
| `calls` | Call sessions |
| `reports` | Abuse reports |
| `blocks` | User/business blocks |

**Communication**

| Table | Purpose |
| --- | --- |
| `threads` | Chat threads |
| `messages` | Messages (`text`, `ai_relay`, `quote`, `system`) |
| `notifications` | User notifications |

**Operations and security**

| Table | Purpose |
| --- | --- |
| `audit_log` | Sensitive action audit trail |
| `voice_usage` | Voice sessions per user |
| `rate_limits` | Per-user sliding-window counters |
| `credit_usage` | TTS/STT spend counters |

### 7.3 SQL functions and RPCs

| Group | Functions |
| --- | --- |
| Roles and integrity | `has_role`, `check_business_column_tampering` |
| Limits and billing | `record_rate_limit_turn`, `record_credit_usage_atomic`, `increment_voice_session` |
| Aggregates | `perform_business_recompute`, `trg_fn_ratings_recompute`, `trg_fn_reports_recompute` |
| Booking lifecycle | `accept_offer`, `confirm_booking`, `mark_booking_completed`, `submit_rating` |
| Order lifecycle | `mark_on_the_way`, `mark_delivered` |
| Scheduled jobs | `process_expired_offers`, `process_order_auto_close`, `process_booking_reminders` |

### 7.4 Security posture

- RLS is enabled with 26 policies across the schema.
- `public_businesses` is a privacy view; exact coordinates are fuzzed unless `reveal_exact`.
- Protected columns are guarded by `check_business_column_tampering`.
- State changes must go through SQL functions that verify the acting user.
- `record_credit_usage_atomic` is service-role only and is called with `SUPABASE_SERVICE_ROLE_KEY`.
- Admin checks use `app_metadata`/database roles, never client-editable `user_metadata`.
- Dev bypass requires `ALLOW_DEV_BYPASS=1`, `NODE_ENV=development`, and a true loopback socket.

---

## 8. HTTP API surface

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Uptime and configured-service flags (no secrets) |
| `GET` | `/api/voice/dev-token` | Loopback dev only | Returns `DEV_BYPASS_TOKEN` when dev conditions are met |
| `GET` | `/api/voice/capabilities` | Public | Model names, language support, credit status, Supabase availability |
| `GET` | `/api/voice/admin-check` | Admin bearer | Confirms admin access |
| `POST` | `/api/voice/tts` | User bearer | Text to `eleven_v3` audio (MP3) |
| `POST` | `/api/voice/stt` | User bearer | Audio to transcript via `scribe_v2` |
| `POST` | `/api/ai/turn` | Public | Gemini 2.5 Flash conversational turn; deterministic fallback without a key |
| `POST` | `/api/matching` | Public | Deterministic category match over seed businesses |
| `GET` | `/api/jobs/schedule` | Public (inspector) | Reports scheduled-job state; does not mutate data |

Client routes: `/` (app), `/dev/voice-lab` (voice console), `/admin` or `?admin=1` (admin panel).

---

## 9. Configuration

### 9.1 Environment variables

| Variable | Scope | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Server | Gemini conversational turns |
| `APP_URL` | Server | Hosted app URL (AI Studio runtime) |
| `VITE_GOOGLE_MAPS_API_KEY` | Build | **Stale** — the map now uses MapLibre/OpenFreeMap |
| `ELEVENLABS_API_KEY` | Server | TTS/STT (never prefix with `VITE_`) |
| `ELEVENLABS_VOICE_ID` | Server | Optional workspace voice; defaults to a stock voice |
| `SUPABASE_URL` | Server | Auth/admin checks, rate limits, credit sync |
| `SUPABASE_ANON_KEY` | Server | Supabase Auth user lookup |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Atomic credit/rate-limit RPCs |
| `PORT` | Server | HTTP port (default `3000`) |
| `NODE_ENV` | Server | `development` enables Vite middleware and dev bypass checks |
| `DISABLE_HMR` | Build/dev | Disables Vite HMR and file watching in agent environments |
| `ALLOW_DEV_BYPASS` | Server | Must equal `1` to allow loopback dev tokens |
| `DEV_BYPASS_TOKEN` | Server | Token returned by the loopback-only dev endpoint |
| `VOICE_DAILY_CHAR_CAP` | Server | Override daily TTS character cap (default 400) |
| `VOICE_MONTHLY_CHAR_CAP` | Server | Override monthly TTS character cap (default 8,000) |
| `VOICE_DAILY_AUDIO_SEC_CAP` | Server | Override daily STT audio seconds (default 120) |
| `VOICE_MONTHLY_AUDIO_SEC_CAP` | Server | Override monthly STT audio seconds |

`.env.local` and `.env.review` are gitignored. Only `.env.example` is tracked.

### 9.2 Runtime data directories

| Path | Contents |
| --- | --- |
| `.voice-lab/credit-guard.json` | Persisted daily/monthly usage counters |
| `.voice-lab/rate-limits.json` | Persisted per-user rate-limit windows |
| `.voice-lab/cache/*.mp3` | SHA-256-keyed synthesized audio cache |
| `.voice-lab/audio/*.mp3` | Smoke-test audio fixtures |

All are gitignored.

---

## 10. Testing map

| Test file | Area | Highlights |
| --- | --- | --- |
| `src/core/domain/stateMachines.test.ts` | Domain | Full booking lifecycle, illegal transitions, 48-hour order timer, voice turn-taking, 3-session cap, verification thresholds, building tiers, entity extraction, preference retention |
| `src/core/domain/speech.test.ts` | Domain | Language support matrix, experimental pairs, stable language list |
| `src/features/matching/matching.test.ts` | Matching | Bitter leaf → produce only; plumber → workshop; generator repair; gibberish → no-match; barber; location priority |
| `src/utils/rules.test.ts` | Rules | Building tiers, verification, coordinate fuzzing, voice limit, rating permission, category cap, progress format |
| `server/elevenlabs.test.ts` | Voice client | 3,000-character cap, language mapping, 429 retry, typed errors, secret redaction, 5 MB / 20 s caps |
| `server/securityAndLimits.test.ts` | Security | Rate limits, credit guard, phrase cache, admin auth, dev-bypass spoofing, Supabase fallback, cross-user isolation |

Not yet covered by automated tests: React screens, map rendering, Express `/api/ai/turn` and
`/api/matching` routes, SQL migrations/functions, and the Supabase repositories (none exist yet).

---

## 11. Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start Express + Vite middleware on port 3000 |
| `npm start` | Start the server with `node server.ts` |
| `npm run build` | Vite production build to `dist/` |
| `npm run preview` | Preview the production build |
| `npm run lint` | `tsc --noEmit` (type check) |
| `npm test` | Node test runner over `src/**/*.test.ts` and `server/**/*.test.ts` |
| `npm run voice:smoke` | Live voice smoke test across the language matrix |
| `npm run verify` | Type check + tests + production build |
| `npm run clean` | Remove `dist/` and `server.js` |

Requires Node.js >= 24 (`.nvmrc` is present).

---

## 12. Conventions and known gaps

### 12.1 Conventions in use

- Zod schemas are the source of truth for persisted/AI data (`core/domain/models.ts`).
- State machines are pure reducers that throw on illegal transitions.
- Server errors are typed and redacted; request bodies and transcripts are never logged.
- Speech keys never reach the client bundle; the client only calls `/api/voice/*`.
- Sample content is prefixed `[Sample]`.
- UI strings are resolved through `getTranslation(language)`.

### 12.2 Known gaps and risks

| # | Finding | Impact |
| --- | --- | --- |
| 1 | **Two domain models coexist.** `src/types/index.ts` (camelCase, UI) and `src/core/domain/models.ts` (snake_case, Zod) describe the same entities independently. | Drift risk; adapters must translate manually. |
| 2 | **Ports/adapters are not wired.** `appContainer` has no consumers; the UI reads seed data directly and mutates local state. | AGENTS.md rule "all data access through ports" is not yet met. |
| 3 | **No Supabase repository adapters.** Supabase is used only for server auth/admin/limits; business, request, booking, order and chat data never leave the client. | Data is not persistent across sessions or devices. |
| 4 | **Feature folder layout is incomplete.** Only auth, landing, onboarding, voice, matching and admin exist; map, requests, bookings, orders, chat, provider and account still live in `src/components/`. No `ui/model/api` split. | Target structure from AGENTS.md is only partially adopted. |
| 5 | **Authentication is simulated.** `App.tsx` starts with a hard-coded demo customer; `AuthModal` does not create a Supabase session. | Screens work only in demo mode. |
| 6 | **Gemini tool declarations are declared but unbound.** `server.ts` imports `AI_TOOL_DECLARATIONS` but does not pass tools to `generateContent`. `/api/ai/turn` also has a scripted fallback. | The assistant cannot execute search/request tools server-side yet. |
| 7 | **Scheduled jobs are SQL-only.** `/api/jobs/schedule` inspects state but does not run `process_expired_offers`, `process_order_auto_close` or `process_booking_reminders`. | Expiry, auto-close and reminders depend on an external scheduler. |
| 8 | **`.env.example` contains a literal Google Maps key.** | Treat as exposed; rotate and replace with a placeholder. The variable is also stale because the map uses MapLibre/OpenFreeMap. |
| 9 | **`any` is used in 41 places**, mostly seed-to-domain adaptation in `InMemoryAdapters` and vendor/browser shims. | Conflicts with the "no `any`" rule; priority for a typing pass. |
| 10 | **`npm run lint` is type-check only.** No ESLint/formatting gate. | Style and React-hook issues are not enforced in CI. |
| 11 | **Package metadata is placeholder** (`name: react-example`, `version: 0.0.0`). | Release/versioning has no anchor. |
| 12 | **No README.** New contributors must infer setup from `package.json` and `AGENTS.md`. | Documentation gap; this index covers architecture, not onboarding. |

---

## 13. Where to change things

| Goal | Touch these files |
| --- | --- |
| Add a business category | `src/features/matching/taxonomy.ts`, `src/core/domain/models.ts` (`CategoryCodeSchema`), `src/types/index.ts` (`BuildingType`), `public/buildings/`, `supabase_seed.sql` |
| Change matching rules or ranking | `src/features/matching/matchingEngine.ts` + `matching.test.ts` |
| Change booking stages or rules | `src/core/domain/stateMachines.ts` + tests, `src/types/index.ts`, `supabase_migration.sql` |
| Change order auto-close behaviour | `src/core/domain/stateMachines.ts`, `server.ts` jobs route, `process_order_auto_close` in SQL |
| Add a port or adapter | `src/core/ports/index.ts`, `src/infra/*`, `src/infra/container.ts` |
| Add an HTTP route | `server.ts` or a new `server/*Routes.ts`; keep Zod validation and typed errors |
| Change voice models or languages | `src/core/domain/speech.ts`, `server/elevenlabs.ts`, `server/voiceRoutes.ts` |
| Tune voice limits or spend caps | `server/rateLimiter.ts`, `server/creditGuard.ts`, environment variables |
| Change the AI persona | `server/systemPrompt.ts` (bump the version) |
| Add an AI tool | `server/aiTools.ts`, then bind it in the Gemini call in `server.ts` |
| Change RLS or protected columns | `supabase_migration.sql`, `scripts/phase3_security_test.sql` |
| Add a user-facing string | `src/i18n/strings.ts` (`en` and `pcm`) |
| Change theme or shared primitives | `src/index.css`, `src/shared/ui/*` |
| Add a screen | Prefer `src/features/<feature>/ui/`; register navigation in `App.tsx` and `ScreenIndexModal.tsx` |
| Update demo content | `src/data/seedData.ts` — keep the `[Sample]` prefix |

---

## 14. Maintainer checklist

- [ ] Keep `docs/CODEBASE_INDEX.md` and `docs/codebase-index.json` in sync when adding or moving modules.
- [ ] Run `npm run verify` before merging (type check, tests, build).
- [ ] Add a domain test whenever a state machine, matching rule or verification rule changes.
- [ ] Never place a secret in tracked files; rotate any key that has been committed.
- [ ] When the Supabase adapters land, update §5.4, §7 and the gaps table in §12.
- [ ] When the feature folder migration completes, update §4 and §5.2.
