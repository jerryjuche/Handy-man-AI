# Implementation Plan: AI Voice Speed, Intelligent Location Understanding & Dynamic Waveform Animation

## 1. Problem Diagnosis & Root Causes
- **Repetitive Location Loop**: The current conversation engine in `LiveConversationModal.tsx` used hardcoded regex that only looked for specific Ikorodu keywords (`elepe`, `benson`, `garage`). When a user stated "Egbeda", "Ikeja", or any other Lagos area, the code failed to recognize the location and endlessly prompted "which landmark or bus stop you dey near...".
- **Artificial Latency**: Multiple chained `setTimeout` delays (700ms welcome delay, 600ms AI thinking delay, 1400ms silence threshold, and delayed SpeechSynthesis callbacks) caused noticeable sluggishness in voice turns.
- **Redundant Questions**: If a user said "I'm in Egbeda and need a plumber", the AI asked for clarification even though both the service and the location were already provided.
- **Visuals**: The voice orb was a basic CSS blur circle instead of a dynamic pulsating audio waveform with a sound-reactive glow.

---

## 2. Proposed Architecture & Solutions

### A. Intelligent Location & Intent Engine (Egbeda & Greater Lagos Support)
- **Universal Lagos & Regional Geography**:
  - Add comprehensive Lagos area recognition including **Egbeda** (Alimosho LGA, Akowonjo, Iyana Ipaja axis), Ikeja, Yaba, Surulere, Festac, Lekki, and Ikorodu.
  - When the user mentions any area (e.g., Egbeda), the AI immediately acknowledges and retains the location in conversation context.
  - If the requested location is outside the immediate local cluster, display an **Expandable Coverage Notice** ("Expanding service to Egbeda / Alimosho axis: Showing top verified mobile artisans serving this area") without blocking the user or asking them repeatedly.
- **Streamlined Clarification Flow (Rule: 1 Rapid Confirmation or Direct Match)**:
  - If user provides **Service + Location + Fault** (e.g., "I'm in Egbeda and I have a leaking pipe"): **Zero follow-up questions** — immediate match with verified plumbers.
  - If user provides **Service + Location** (e.g., "I'm in Egbeda and I need a plumber"): One rapid single-turn question on job scope ("Is it a pipe leak, bathroom fixture, or pumping machine issue in Egbeda?"), then immediate delivery of recommendations.
  - **Zero repeated prompts**: Never ask for location once already provided.

### B. High-Performance, Low-Latency Conversation Flow
- Reduce the silence detection window from 1400ms to a snappy 800ms when speech finishes.
- Remove redundant artificial `setTimeout` artificial pauses (from 600ms down to instant processing ~100ms).
- Streamline `speakAudio` using prioritized local speech synthesis and immediate turn state updates.

### C. Dynamic Pulsating Audio Waveform with Sound-Reactive Glow
- Replace the static blur circle with an authentic, dynamic multi-bar audio waveform:
  - 16–24 animated equalizer bars with variable amplitudes.
  - Sound-reactive breathing glow (`box-shadow`, emerald-to-cyan gradient illumination).
  - Responsive frequency oscillation during user speaking and AI answering modes.
  - Smooth fallback animation for browser environments without active microphone permissions.

### D. Map & Seed Data Expansion for Egbeda
- Add verified mobile and doorstep providers serving Egbeda and Alimosho axis in `src/data/seedData.ts`.
- When Egbeda is detected, the map or detail sheet indicates provider coverage and travel distance.

---

## 3. Verification & Testing Plan
1. **Automated Verification**:
   - Run `npm run verify` (`tsc --noEmit`, Vitest tests for domain/matching rules, Vite build).
   - Add unit test ensuring queries like `"plumber in Egbeda"` or `"leaking pipe Egbeda"` successfully resolve to plumbers without falling into a loop.
2. **Interactive Browser Testing (`playwright-cli`)**:
   - Test voice input: `"I'm in Egbeda and need a plumber"`.
   - Verify AI responds immediately with one rapid confirmation of Egbeda, without asking for location again.
   - Verify dynamic pulsating audio waveform animates with sound-reactive glow.
   - Verify recommendations scroll effortlessly and display verified artisan cards.
