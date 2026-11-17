# Handy Man

Handy Man is a hyperlocal marketplace for **Ikorodu, Lagos, Nigeria**. People use it to find
verified local artisans for quote-based work and to buy goods from nearby businesses. The
experience is voice-first: speak in English or Nigerian Pidgin, get matched, then call, chat,
book or order.

> Demo content is labelled `[Sample]`. Prices for services are quotes, not fixed catalogue
> prices. Goods prices are stored in integer Kobo.

## What it does

- **Voice requests** — speak a request, get a clarifying follow-up, and receive a structured summary.
- **Map discovery** — browse a 3D MapLibre map of the Ikorodu pilot area with distinct building markers.
- **Deterministic matching** — category and location matching with an explicit no-match result, never an unrelated fallback.
- **Calls and chat** — simulated private calls, in-app chat, AI relay badges and one-tap quote acceptance.
- **Bookings** — `requested -> quote -> booked -> completed -> rated`, with dual completion confirmation.
- **Goods orders** — pickup or delivery, with a 48-hour auto-close after "on the way".
- **Trust** — verification requires 5+ completed jobs, a 4.0+ rating, 0 open reports and 3+ distinct raters.
- **Admin tools** — report moderation, verification review, blocks and a gated voice lab.

## Tech stack

| Layer | Technology |
| --- | --- |
| Front end | React 19, Vite 8, TypeScript |
| Styling | Tailwind CSS 4, daisyUI 5, lucide-react |
| Map | MapLibre GL, OpenFreeMap Positron |
| Validation | Zod 4 |
| Server | Express 4 on Node.js 24+ (`tsx`) |
| AI | Google Gemini 2.5 Flash |
| Voice | ElevenLabs `eleven_v3` (TTS), `scribe_v2` (STT) |
| Database | Supabase PostgreSQL with RLS and SQL functions |
| Tests | Node `node:test` via `tsx` |

## Quick start

Requirements: **Node.js 24 or newer** and npm. The repository includes an `.nvmrc`.

```bash
npm install
cp .env.example .env.local
# Fill in the keys you need in .env.local
npm run dev
```

Open <http://localhost:3000>.

Useful routes:

| Route | Purpose |
| --- | --- |
| `/` | Main application |
| `/dev/voice-lab` | Admin-only voice lab (requires Supabase sign-in or a local dev bypass) |
| `/admin` | Admin panel (also available with `?admin=1`) |

### Environment

Secrets stay on the server. Never prefix a server key with `VITE_`.

| Variable | Required | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | For live AI | Gemini conversational turns |
| `ELEVENLABS_API_KEY` | For live voice | TTS and STT |
| `ELEVENLABS_VOICE_ID` | No | Workspace voice; defaults to a stock voice |
| `SUPABASE_URL` | For admin/limits | Supabase project URL |
| `SUPABASE_ANON_KEY` | For admin/limits | Supabase Auth user lookup |
| `SUPABASE_SERVICE_ROLE_KEY` | For limits | Server-only atomic rate-limit and credit RPCs |
| `PORT` | No | HTTP port, default `3000` |

Optional voice caps: `VOICE_DAILY_CHAR_CAP`, `VOICE_MONTHLY_CHAR_CAP`,
`VOICE_DAILY_AUDIO_SEC_CAP`, `VOICE_MONTHLY_AUDIO_SEC_CAP`. See
[docs/CODEBASE_INDEX.md](docs/CODEBASE_INDEX.md#9-configuration) for the full list.

Without AI or voice keys the app still runs: AI turns use a deterministic fallback and speech
falls back to the browser Web Speech API where available.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start Express with Vite middleware |
| `npm start` | Start the server directly with Node |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview the production build |
| `npm run lint` | Type check with `tsc --noEmit` |
| `npm test` | Run domain, matching and server tests |
| `npm run voice:smoke` | Live voice smoke test across languages |
| `npm run verify` | Type check, tests and production build |

## Project structure

```text
src/
  App.tsx                 App shell, navigation and modal routing
  main.tsx                React entry; /dev/voice-lab split
  components/             Screens and modals
  features/               auth, landing, onboarding, voice, matching, admin
  core/domain/            Zod models and typed state machines
  core/ports/             Repository and service interfaces
  infra/                  In-memory and speech adapters
  shared/ui/              Buttons, cards, fields, status chips
  i18n/                   English and Nigerian Pidgin strings
  data/                   [Sample] Ikorodu seed data
  types/                  UI-facing entity types
server.ts                 Express composition root
server/                   Voice routes, auth, rate limits, credit guard, cache
scripts/                  Voice smoke test and asset generation
supabase_migration.sql    Schema, RLS, triggers and SQL functions
```

## Architecture in one minute

The code is organised in layers:

- `src/core/domain` is pure TypeScript: Zod schemas, reducers and entity extraction. No React, no I/O.
- `src/core/ports` defines the contracts for business, request, booking, order, chat, speech, LLM, clock and notifier access.
- `src/infra` implements those ports. In-memory adapters are used while Supabase repositories are pending.
- `src/features` and `src/components` contain UI. Components do not call backend services directly.
- `server/` owns secrets, vendor calls, rate limits and typed HTTP errors.

Voice flow:

```text
microphone -> /api/voice/stt (scribe_v2) -> transcript
           -> /api/ai/turn (Gemini)       -> spoken reply
           -> /api/voice/tts (eleven_v3)  -> audio playback
```

The server enforces per-request caps (3,000 TTS characters, 5 MB / 20 seconds of audio),
per-user rate limits, and daily/monthly credit guards. Transcripts and request bodies are never
logged.

## Data and database

The UI currently runs on `[Sample]` seed data through in-memory adapters. The complete Supabase
schema is in [`supabase_migration.sql`](supabase_migration.sql): 24 tables, 26 RLS policies,
17 SQL functions and a privacy view that fuzzes exact coordinates.

Apply the migration to a Supabase project, then seed pilot areas with
[`supabase_seed.sql`](supabase_seed.sql). Business, request, booking, order and chat Supabase
repositories are not implemented yet; see the known-gaps table in the codebase index.

## Tests

```bash
npm test        # domain, matching, voice-client and security suites
npm run verify  # type check + tests + production build
```

Coverage currently focuses on domain rules, state machines, matching contracts and server
security. React screens and SQL functions do not yet have automated tests.

## Documentation

| Document | Contents |
| --- | --- |
| [docs/CODEBASE_INDEX.md](docs/CODEBASE_INDEX.md) | Architecture, module catalog, flows, API, configuration and known gaps |
| [docs/codebase-index.json](docs/codebase-index.json) | Machine-readable module manifest |
| [AGENTS.md](AGENTS.md) | Coding rules for this repository |
| [CONTRACT.md](CONTRACT.md) | Agent contract, scope and definition of done |
| [HANDOFF.md](HANDOFF.md) | Product specification and launch plan |
| [AUDIT_REPORT.md](AUDIT_REPORT.md) | Technical audit snapshot |

## Security notes

- `.env.local` and `.env.review` are gitignored. Only `.env.example` is tracked.
- Keep `ELEVENLABS_API_KEY`, `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` server-side.
- Admin checks use `app_metadata` and database roles, never client-editable `user_metadata`.
- Clients must not update protected columns; state changes go through SQL functions.
- If a key has ever been committed, rotate it. A literal Google Maps key is currently present in
  `.env.example` and that variable is no longer used by the MapLibre map.

## Status

This is an active pilot build. The interface, matching engine, state machines, voice pipeline and
database schema are in place. The main remaining gaps are Supabase repository adapters, real
session-based authentication, persisted domain data, and automated tests for screens and SQL.
See [section 12 of the codebase index](docs/CODEBASE_INDEX.md#122-known-gaps-and-risks) for the
full list.

## License

No license has been declared in this repository. It is marked private in `package.json`.
