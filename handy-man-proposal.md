# Handy Man — Business Proposal

*Voice-first local marketplace for trusted artisans and goods near you*

*Concept stage · 29 December 2026 · Prepared by Jerry Uchechuku, Founder and Developer*

> This is a pre-seed concept proposal. It describes a working prototype, the plan to complete the voice layer, and a 30-day pilot that will prove the concept with real users.

## 1. Executive summary

Handy Man is a voice-first marketplace that helps people in Lagos find and book trusted local artisans — plumbers, electricians, barbers, tailors, generator repairers — and buy goods from nearby shops. It is built for Lagos first, and every search starts from the user's own location. A person in Ikorodu sees providers in Ikorodu, unless they choose to extend the search.

Instead of typing English into a search box, a user simply speaks, in English, Nigerian Pidgin, Yoruba or Hausa: *"My gen dey spoil"* or *"I need plumber wey sabi work"*. The app understands the request, finds the right verified artisan nearby, opens a chat, and helps the user complete the job and rate it.

**The big idea:** trust and voice. Existing platforms assume people read and type English. Most people in Lagos still get things done by calling a neighbour or sending a WhatsApp message. A voice interface in Pidgin removes the reading and typing barrier, and a strict verification rule removes the trust barrier.

**Why now:** Nigerian marketplaces have already shown that people will use an app to find artisans and that supply can be built. What none of them has done is serve the people who speak Pidgin first. Speech AI is now good enough to make that possible, and our voice partner, KOLA APP TECH, provides speech-to-text and text-to-speech in Pidgin, Yoruba and Hausa. We are integrating their service now.

**What already exists:**

- A live, clickable prototype of the full user journey (link in section 6)
- A 24-second launch film
- A written build plan, technical architecture and full database design
- A working matching engine and trust rules

**What happens next:**

1. Complete the voice integration with KOLA APP TECH for Pidgin, Yoruba and Hausa.
2. Prove voice accuracy with a 20-clip test.
3. Run a 30-day pilot in one Ikorodu area, with two service categories and 20–30 providers.
4. Use the pilot numbers to launch across Lagos.

**The ask:** we are seeking pre-seed investment to complete the voice integration, run the pilot, and reach launch. The amount and terms are discussed directly with investors. Details are in section 13.

## 2. The problem

Finding a reliable artisan in Lagos is a trust problem, not a discovery problem.

- **Trust comes by word of mouth.** People ask a neighbour, a colleague or their estate group because they do not know who is honest, who will show up, and who will do the job well.
- **Platforms assume English text.** Most search and booking apps expect users to read and type English. Many residents are more comfortable speaking Pidgin, and some cannot read English well.
- **Artisans are offline.** Most artisans are not on any app. They are low-literacy, busy with jobs, and will not fill long forms or update an app every day.
- **One bad job costs a lot.** A bad plumber can flood a flat. A bad electrician can start a fire. The risk of a wrong choice makes people stick to people they already know.
- **Privacy matters.** People do not want their phone number and home address open to every provider on a list.

Today the choice is between asking around (slow, limited) and using a platform that is not built for how most people actually communicate.

## 3. The solution

Handy Man follows one simple journey: **Speak → Understand → Match → Connect → Book → Rate.**

| Step | What happens |
| --- | --- |
| Speak | The user taps the voice button and describes the need in English, Pidgin, Yoruba or Hausa. Typing is always available as a fallback. |
| Understand | The app asks one short follow-up question if needed, then shows a plain summary card: *"Here is what I understood."* Nothing happens until the user confirms. |
| Match | The search starts from the user's current location. In Ikorodu, the app shows providers in Ikorodu. The user can extend the search to nearby areas if they choose. A deterministic matching engine finds artisans and sellers that fit the category and the chosen area. If nothing fits, the app says so. It never shows an unrelated business just to fill the screen. |
| Connect | The user sees the business on a local map, opens its card (rating, Verified badge, Available/Busy/Offline), and starts a chat or requests a callback. Phone numbers stay private. |
| Book | For services, the provider sends a quote. The user accepts it, and the job moves through clear stages: requested → quote → booked → completed. |
| Rate | Both sides confirm completion. The user leaves a rating. Ratings and completed jobs feed the Verified badge. |

**Core features in the product:**

- **Voice requests** in English, Nigerian Pidgin, Yoruba and Hausa, using the KOLA APP TECH speech service. Typing is available on every screen
- **Location-based search:** results come from the user's own area first; the user can extend the search when they choose
- **Local map** with illustrated buildings for each business, large clear buttons, and area names only
- **Verified providers** by rule: 5+ completed jobs, 4.0+ rating, 0 open reports, and ratings from at least 3 different customers
- **Private by default:** phone numbers hidden, exact pin shown only if the owner reveals it; public view shows the area
- **Chat, quotes and bookings** with a simple status tracker
- **Goods from nearby shops** with pickup orders
- **Provider tools:** one-tap Available/Busy/Offline switch, incoming requests with Accept or Decline, simple catalogue editor
- **Safety tools:** report and block, moderation queue

## 4. What makes Handy Man different

**1. Voice-first in Nigerian Pidgin — our core difference.**
The user does not learn the app. The app speaks the user's language. "Talk am, find am." Every competitor we found asks the user to type in English. Pidgin is the most widely understood everyday language in Nigeria, and no live platform is built around speaking it. Yoruba and Hausa voices from our partner open two more large language groups. This is a genuine gap in the market.

**2. Trust enforced by rules, not promises.**
A provider cannot buy or self-set a Verified badge. The rule is hard and automatic: 5+ completed jobs, 4.0+ rating, no open reports, and 3+ distinct customers who rated. Phone numbers stay hidden. Pins show only the area until the owner chooses to reveal the exact spot. These rules are built into the database, not just the screen.

**3. A map made for Lagos, not copied from Europe.**
Existing map data has almost no building shapes for Lagos areas: we measured 2 mapped buildings in the Ikorodu tile, against 523 in a tile of the same size over London. So instead of empty 3D blocks, Handy Man draws its own illustrated buildings — barbershop, chemist, generator shop, workshop, stall — on a soft pastel map. It is clear, friendly, and it runs well on cheap phones and 3G connections.

**4. Local first, honest matching, never a wrong business.**
Every search starts from the user's location. A request made in Ikorodu returns providers in Ikorodu, not a confusing list from across Lagos. The user can extend the search to nearby areas when they choose. If the app has no match in the area, it says "no match" and offers to notify the user when a provider joins. It never shows a barber for a "bitter leaf" request or a salon for a plumber. Wrong results destroy trust faster than no results.

**5. Privacy designed into the system.**
Phone numbers are readable by the server only, never by other users or the app. Exact locations are private unless the owner reveals them. Voice and call data are handled under Nigeria's data protection law (NDPA 2023): explicit consent, clear retention limits, and audio deleted right after a summary is saved.

**6. A voice partner built for Nigerian languages.**
KOLA APP TECH is our voice partner. They provide both speech-to-text (turning speech into text) and text-to-speech (turning text into a natural voice) for Pidgin, Yoruba and Hausa, like Eleven Labs does for other languages. Their service is made for local languages that global tools still handle poorly. Handy Man integrates their service into the app. The first milestone is a measured 20-clip accuracy test before any live launch.

## 5. Why this will work

**The demand is real and repeating.**
Every home in Lagos needs a plumber, an electrician, a barber, a tailor or a generator repairer many times a year. These are repeated, urgent, low-ticket purchases, not one-off events. The need never goes away.

**The market is validated, and the gap is open.**
Several Nigerian platforms are already active, which proves people will use an app to find artisans. Reported positions in late 2026:

- **Wrkman** — reported 100,000+ users and 25,000+ providers
- **Handi** — launched in Lagos in October 2026 with held payments
- **Kaira** — claims 10,000+ artisans and 50,000+ customers
- **Jiji, WhatsApp and Facebook Marketplace** — where much trade already happens

This is validation, not a threat. These companies did the hard work of teaching the market. But none of them is voice-first in Pidgin, Yoruba or Hausa, and none is built for users who cannot read English well. That is our entry point.

**Our defence is local density.**
A voice button can be copied. What is hard to copy is being the trusted app in a neighbourhood: the verified artisans, their real ratings, and the habit of residents using it. We start small, one area at a time, and become the default there before moving on.

**Artisans gain too.**
Providers get steady, already-qualified requests without filling forms. They switch on when they are free, accept a request with one tap, and get a job. During the pilot, every provider is onboarded in person. That solves the biggest problem in this market: supply that answers.

**The cost model fits the revenue.**
Voice is turn-based (record, process, reply) rather than live streaming. This is about ten times cheaper and works on 3G. The free infrastructure tiers we use are enough for a pilot of 30 providers. AI cost per session stays small.

**Clear, tested revenue lines.**
We will test which revenue model works during the pilot — a small service fee on completed jobs, a provider subscription for top placement, or a fee for a verified priority listing. A 10% fee on a ₦3,000 job is ₦300, which is small per job, so we will let the pilot data show which model covers costs best. Multiple options exist; section 8 explains them.

## 6. What exists today — and what is next

We are honest about the stage. This is a working prototype, not a live product yet.

| Part | Status |
| --- | --- |
| Clickable prototype | **Live.** Onboarding, map with 26 sample businesses, business card, voice request screen, requests, chat, bookings, provider tools. Sample data only. |
| Voice in the prototype | **Scripted demo flow.** The live voice layer (speech-to-text and text-to-speech) comes from KOLA APP TECH and will be integrated into the app. |
| Launch film (24 s) | **Done.** Published with a shareable web page. |
| Build plan and architecture | **Done.** Full product plan, milestones, risk register and compliance checklist. |
| Database design | **Done.** 24 tables, 26 security rules (row-level security), 17 database functions. |
| Matching engine and trust rules | **Done.** Tested rules for category matching, no-match handling and the Verified badge. |
| Live accounts, database, real voice | **Next.** Built after the voice test, before the pilot starts. |

**Prototype link:** https://handy-man-app-prototype-1vvewy-preview.freebuff.site  
**Launch film:** https://handy-man-launch-video-dq8vrq-preview.freebuff.site

All businesses, ratings and prices in the prototype are sample data. The map, flows and trust rules show how the live product will work.

## 7. The voice layer — how it will work

The voice experience is the heart of Handy Man, so we treat it as its own workstream with a clear first test.

**How a voice request runs:**

1. The user taps the voice button and speaks in English, Pidgin, Yoruba or Hausa.
2. The recording goes to our server, which sends it to the KOLA APP TECH speech-to-text service and gets back text.
3. The AI reads the text, asks one short follow-up question only if needed, and turns the request into a clear summary.
4. The user confirms the summary. Only then does matching run.
5. The app replies with text, and with a natural voice from KOLA APP TECH.

This is *turn-based* voice (record, process, reply) rather than a live call. It costs about ten times less, uses little data, and works on 3G.

**Our voice partner is KOLA APP TECH.** KOLA APP TECH provides both speech-to-text (turning speech into text) and text-to-speech (turning text into a natural voice) for Nigerian languages: Pidgin, Yoruba and Hausa. Their service works like Eleven Labs, with natural voices in local languages. Handy Man integrates their service into the app, and all three languages go live in the pilot. The integration is designed so the voice service can be swapped without rebuilding the app.

**The first test — before any live launch:**
We record 20 real requests in Pidgin and English (for example *"I need plumber for Ikorodu"*, *"my gen dey spoil"*, *"how much for haircut"*) and run them through the KOLA APP TECH speech service. We measure how many words come back correct, and the cost per request. If the result is poor, we keep voice as an assistant and make typing the main path. If it is good, the voice promise goes live in the pilot.

**Built to fail safely:**
- Typing is available on every screen.
- The app always shows what it understood and waits for a yes.
- No price or business is ever invented.
- If the network is slow or the mic is noisy, the user can type the same request.

**What already exists in code:** the voice request screen, the three-step flow (listen → understand → confirm), the request summary card, and the server endpoints that connect to the speech and AI services.

## 8. Business model

Handy Man earns money when real jobs and orders happen. We will test three revenue lines during the pilot and keep the one with the best numbers.

| Revenue line | How it works | Why it can work |
| --- | --- | --- |
| Service fee | A small fee on each completed job (for example 10%). | Simple and fair: we earn when the provider earns. A ₦3,000 job brings about ₦300. |
| Provider subscription | Artisans pay a small monthly fee for priority placement in their area, or for more request alerts. | Predictable income; artisans who get steady work will pay to stay visible. |
| Verified priority | A provider pays for review and a faster verification path. | The Verified badge means more jobs, so providers want it. The badge itself is never for sale — only the review speed. |

**Why a fee per job is small but workable:** the average job is small (₦1,500–₦15,000), so revenue per job is small too. That is why we test all three lines and why we keep delivery costs low: turn-based voice, free-tier infrastructure for the pilot, and no paid advertising until the model is proven.

**Goods orders** add a fee on pickup orders. Delivery and logistics are planned for later, as a separate line, once the service side works.

**Later expansion:** estate and office packages, new areas, and other cities after Lagos. We grow area by area, not all at once.

## 9. Go-to-market and the 30-day pilot

We do not launch city-wide on day one. We start in **one Ikorodu area with two service categories** that people need often and trust least (for example plumber and generator repair). Ikorodu is our development and pilot area; the product is built for Lagos.

The pilot is run by the founder, with real users and real providers, and every number written down by hand or in the app. Because search starts from the user's location, the pilot area is the whole service area: an Ikorodu request returns Ikorodu providers unless the user extends the search.

**Pilot goals and targets:**

| Measure | Target in 30 days |
| --- | --- |
| Providers signed and reachable | 20–30 |
| Real customer requests | 50 |
| Completed jobs | 30 |
| Time from request to accepted provider | Under 10 minutes |
| Repeat users within 30 days | Measured (we want 20%+) |
| Voice accuracy (Pidgin, Yoruba, Hausa) | 85%+ word accuracy |
| Income collected | Measured, per job |

**How we get providers:**
- Recruit in person, one by one, in the pilot area — no cold app-store listing.
- Onboard each provider ourselves: verify identity, set area, add services, show the Available switch.
- Keep a simple promise: "When you are free, tap Available. When a request comes, tap Accept."

**How we get customers:**
- Estate and residents groups, community WhatsApp groups, local shops and places people already gather.
- A simple offer: "Talk to the app in Pidgin, get a verified artisan nearby."
- Reaching customers through the providers themselves.

**What the pilot proves:** that providers answer, that customers complete jobs, that voice works for real Pidgin users, and that at least one revenue line collects money.

## 10. Roadmap and milestones

Each milestone ends with something anyone can see and judge.

| Stage | What is delivered | Time |
| --- | --- | --- |
| **M0 — Voice proof** | 20 clips in Pidgin, Yoruba and Hausa tested with KOLA APP TECH (speech-to-text and text-to-speech); accuracy and cost per request measured; reply wording checked by native speakers. | 1 week |
| **M1 — Working demo** (done) | Clickable prototype with map, request flow, business cards, chat, bookings and provider tools. | Complete |
| **M2 — Live accounts and data** | Real sign-up, provider onboarding with location, live database, privacy rules tested. | 2–3 weeks |
| **M3 — Real voice and matching** | KOLA APP TECH speech-to-text and text-to-speech connected; Pidgin, Yoruba and Hausa live; request summary and confirmation; matching by category and area with honest no-match; request offers. | 2–3 weeks |
| **M4 — Chat, bookings and trust** | Chat with quote cards, full booking lifecycle, ratings, Verified badge, report and block. | 2–3 weeks |
| **M5 — Pilot** | 30-day pilot in one area, two categories, measured weekly. | 4 weeks |
| **M6 — Lagos launch** | Public launch, metro-wide supply, growth in one area after another. | After pilot result |

The full build plan, architecture and test plan already exist, so the team is not starting from zero.

## 11. Risks and how we handle them

| Risk | How we handle it |
| --- | --- |
| Voice accuracy is poor | Test first (M0) in Pidgin, Yoruba and Hausa. Keep typing as the main path everywhere. Show only what the app understood, and wait for a yes. |
| Nobody answers requests | Start with 20–30 providers onboarded in person. Only offer requests to Available providers. The founder monitors every request during the pilot. |
| Existing competitors (Wrkman, Handi, Kaira) | We do not compete on their terms. We serve Pidgin-first users they do not reach, area by area. |
| Cash leaves the app | Treat the fee model as something to test, not to assume. Test provider subscription and priority review as well. |
| Privacy and data protection (NDPA 2023) | Phone numbers and exact location private by default. Explicit consent for voice and calls. Audio deleted right after the summary. Written legal review before public launch. |
| Free or low-cost services run out or pause | Keep a simple upgrade path. Pilot volume is small and fits the free tiers. |
| Scope is too wide for a small team | Pilot is one area, two categories. Delivery and calls are deferred until after the pilot. Extra features are added after the pilot. |
| Supplier misuse or harassment | Report and block tools, a moderation queue, and manual review of every provider during the pilot. |

## 12. Team

- **Founder and Developer — Jerry Uchechuku.** Fullstack engineer who builds reliable, scalable products to solve real problems. He saw that many small businesses and artisans could not reach more customers, and customers could not find a provider they trust. So he built Handy Man: providers register, list their goods or services, and get reached directly — or found by voice in any language. Many artisans cannot type, and some cannot read, but they can speak. Handy Man closes that gap. He also leads supply recruiting and the 30-day pilot.
- **Voice partner — KOLA APP TECH:** provides speech-to-text and text-to-speech for Pidgin, Yoruba and Hausa. Handy Man integrates their service into the app.

Today the team is the founder alone, supported by the voice partner. Advisors and extra developers are added as the company grows.

## 13. The ask

We are seeking pre-seed investment for a 6-month runway to complete the voice layer, finish the live product, and run the 30-day pilot. The amount and terms are discussed directly with investors.

**Use of funds:**

| Item | Purpose |
| --- | --- |
| Voice integration and speech services | Integrate the KOLA APP TECH speech-to-text and text-to-speech service and cover voice costs |
| Product build | Live accounts, database, bookings, trust rules, admin |
| Pilot and supply recruitment | Onboard 20–30 providers, field support, materials |
| Legal and data protection | NDPA compliance review, privacy notice, consent flow |
| Operations | Hosting, testing, small reserves |

**What the investment delivers:**
- A working live product with real voice in Pidgin, Yoruba and Hausa
- A measured 30-day pilot with real request, completion and repeat numbers
- A proven revenue line and a clear plan to expand across Lagos

**Contact:** Jerry Uchechuku · maxjerry242@gmail.com · 09024968283

## 14. Appendix — terms and sources

**Plain-language glossary:**
- **Pidgin** — Nigerian Pidgin English, the everyday spoken language widely understood across Nigeria.
- **Yoruba and Hausa** — Nigerian languages spoken widely in the south-west and the north. KOLA APP TECH provides speech-to-text and text-to-speech for both.
- **Voice partner** — a company that supplies speech-to-text and text-to-speech for the app. Our voice partner is KOLA APP TECH.
- **Artisan** — a skilled worker such as a plumber, electrician, barber, tailor or generator repairer.
- **Verified** — a provider who passed the trust rule: 5+ completed jobs, 4.0+ rating, no open reports, 3+ different customers who rated.
- **NDPA 2023** — Nigeria Data Protection Act 2023, the law on personal data and consent.
- **NDPC** — Nigeria Data Protection Commission, the regulator.
- **Prototype** — a clickable demo of the product used to show the idea before the live build.

**Sources for market notes (late 2026):** company statements and press coverage for Wrkman, Handi and Kaira; the Handy Man v1 build plan (14 November 2026); the Handy Man codebase documentation (December 2026).

---

*Prepared for investment review · Jerry Uchechuku, Founder and Developer · 29 December 2026.*
