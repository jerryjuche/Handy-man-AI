# Handy Man: how to code in this project

- Use the framework and setup scaffolded. Do not switch frameworks or add new UI libraries. Styling is Tailwind and daisyUI. Icons are lucide-react.
- Structure:
src/features/{auth,onboarding,map,voice,matching,requests,bookings,orders,chat,provider,admin,account}, each with ui/, model/ and api/.
src/core/{domain,ports} is pure TypeScript with no React. src/infra holds adapters. src/shared holds ui, i18n and utils.
- All data access goes through ports (BusinessRepository, RequestRepository, BookingRepository, ChatRepository, SpeechToText, TextToSpeech, LlmClient, Clock, Notifier). Use InMemory adapters until Supabase is connected, then Supabase adapters. Components never call a backend directly.
- State: Server-style data with repository ports. Keep UI state local. Model the voice session, booking and order lifecycles as typed state machines in core/domain (typed reducers, no new library) so illegal transitions are impossible.
- Validate all external and AI output with zod. No any.
- Secrets: never in code. Use environment variables. Edge Functions/server routes read secrets from env.
- Supabase: RLS on every table. Clients must not update protected columns (verified, rating fields, stage fields). State changes go through SQL functions that check who may act. Keep migrations small.
- Edge Functions: one purpose each, zod-validated input, CORS, typed errors, no long-running work.
- Every screen has a loading state, an empty state and an error state.
Layout: content scrolls with bottom padding equal to the nav height plus the safe area. No horizontal scroll at 320, 360, 390 or 430 px.
- All strings go in i18n (en, pcm). Plain language. No emojis. Label demo data [Sample].
- Never: invent statistics, fake a user's spoken words, show raw tool or debug output, add payments, expose an admin link to non-admins, change navigation or theme unless asked.
- Add Vitest/Node tests for domain rules, matching and state machines. Provide npm run verify (typecheck, lint, tests, build).
