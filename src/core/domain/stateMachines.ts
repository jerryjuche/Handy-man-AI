import { 
  Booking, 
  BookingStage, 
  Order, 
  OrderStatus, 
  VoiceSessionState, 
  Business 
} from './models';

// 1. BOOKING STATE MACHINE
export type BookingAction = 
  | { type: 'SUBMIT_QUOTE'; priceNaira: number }
  | { type: 'ACCEPT_QUOTE' }
  | { type: 'SEND_REMINDER' }
  | { type: 'MARK_ARRIVED' }
  | { type: 'CONFIRM_COMPLETION'; role: 'customer' | 'provider' }
  | { type: 'SUBMIT_RATING' }
  | { type: 'CANCEL'; reason: string };

export function transitionBooking(booking: Booking, action: BookingAction): Booking {
  switch (action.type) {
    case 'SUBMIT_QUOTE':
      if (booking.stage !== 'requested') {
        throw new Error(`Cannot submit quote when booking is in '${booking.stage}' stage.`);
      }
      return {
        ...booking,
        stage: 'quote',
        price_quoted_naira: action.priceNaira,
      };

    case 'ACCEPT_QUOTE':
      if (booking.stage !== 'quote') {
        throw new Error(`Cannot accept quote when booking is in '${booking.stage}' stage.`);
      }
      return {
        ...booking,
        stage: 'booked',
      };

    case 'SEND_REMINDER':
      if (booking.stage !== 'booked') {
        throw new Error(`Cannot send reminder for unbooked job.`);
      }
      return {
        ...booking,
        reminder_sent: true,
      };

    case 'MARK_ARRIVED':
      if (booking.stage !== 'booked') {
        throw new Error(`Cannot mark arrived for unbooked job.`);
      }
      return {
        ...booking,
        arrived: true,
      };

    case 'CONFIRM_COMPLETION': {
      if (booking.stage !== 'booked') {
        throw new Error(`Cannot confirm completion when booking is in '${booking.stage}' stage.`);
      }
      const updated = {
        ...booking,
        customer_confirmed_completed: action.role === 'customer' ? true : booking.customer_confirmed_completed,
        provider_confirmed_completed: action.role === 'provider' ? true : booking.provider_confirmed_completed,
      };
      // Both parties must confirm completion before stage becomes 'completed'
      if (updated.customer_confirmed_completed && updated.provider_confirmed_completed) {
        updated.stage = 'completed';
      }
      return updated;
    }

    case 'SUBMIT_RATING':
      if (booking.stage !== 'completed') {
        throw new Error(`Only completed bookings can be rated.`);
      }
      return {
        ...booking,
        stage: 'rated',
      };

    case 'CANCEL':
      if (booking.stage === 'completed' || booking.stage === 'rated') {
        throw new Error(`Cannot cancel a job that is already completed or rated.`);
      }
      return {
        ...booking,
        stage: 'cancelled',
        notes: booking.notes ? `${booking.notes} | Cancel reason: ${action.reason}` : `Cancel reason: ${action.reason}`,
      };

    default:
      return booking;
  }
}

// 2. ORDER STATE MACHINE (48-Hour Auto-Close after On The Way)
export type OrderAction =
  | { type: 'DISPATCH_ON_THE_WAY'; timestamp: number }
  | { type: 'CONFIRM_DELIVERED' }
  | { type: 'CHECK_AUTO_CLOSE'; currentTimestamp: number }
  | { type: 'CANCEL'; reason?: string };

const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;

export function transitionOrder(order: Order, action: OrderAction): Order {
  switch (action.type) {
    case 'DISPATCH_ON_THE_WAY':
      if (order.status !== 'pending') {
        throw new Error(`Cannot set On The Way when order status is '${order.status}'.`);
      }
      return {
        ...order,
        status: 'on_the_way',
        on_the_way_at: action.timestamp,
        auto_close_at: action.timestamp + FORTY_EIGHT_HOURS_MS,
      };

    case 'CONFIRM_DELIVERED':
      if (order.status !== 'on_the_way' && order.status !== 'pending') {
        throw new Error(`Cannot mark delivered when order is in '${order.status}'.`);
      }
      return {
        ...order,
        status: 'delivered',
      };

    case 'CHECK_AUTO_CLOSE':
      if (order.status === 'on_the_way' && order.auto_close_at && action.currentTimestamp >= order.auto_close_at) {
        return {
          ...order,
          status: 'auto_closed',
        };
      }
      return order;

    case 'CANCEL':
      if (order.status === 'delivered' || order.status === 'auto_closed') {
        throw new Error(`Cannot cancel an order that has already been delivered or closed.`);
      }
      return {
        ...order,
        status: 'cancelled',
      };

    default:
      return order;
  }
}

// 3. VOICE CONVERSATION STATE MACHINE & ENTITY EXTRACTION
export type VoiceEvent =
  | { type: 'CONNECT' }
  | { type: 'START_LISTENING' }
  | { type: 'SPEECH_DETECTED' }
  | { type: 'USER_SILENCE_ELAPSED' } // ~1s silence: user finished turn
  | { type: 'THINKING' }
  | { type: 'AI_SPEAKING' }
  | { type: 'USER_INTERRUPT' } // user speaks while AI speaks: stop AI immediately
  | { type: 'SESSION_TIMEOUT' } // 20s total silence or 3min duration cap
  | { type: 'SUMMARISE' }
  | { type: 'CONFIRMED' }
  | { type: 'ERROR'; message: string };

export function transitionVoiceSession(current: VoiceSessionState, event: VoiceEvent): VoiceSessionState {
  switch (current) {
    case 'idle':
      if (event.type === 'CONNECT') return 'connecting';
      if (event.type === 'ERROR') return 'error';
      return current;

    case 'connecting':
      if (event.type === 'START_LISTENING') return 'listening';
      if (event.type === 'ERROR') return 'error';
      return current;

    case 'listening':
      if (event.type === 'SPEECH_DETECTED') return 'user_speaking';
      if (event.type === 'SESSION_TIMEOUT') return 'ending';
      if (event.type === 'SUMMARISE') return 'summarising';
      if (event.type === 'ERROR') return 'error';
      return current;

    case 'user_speaking':
      if (event.type === 'USER_SILENCE_ELAPSED') return 'thinking';
      if (event.type === 'SESSION_TIMEOUT') return 'ending';
      if (event.type === 'ERROR') return 'error';
      return current;

    case 'thinking':
      if (event.type === 'AI_SPEAKING') return 'ai_speaking';
      if (event.type === 'SUMMARISE') return 'summarising';
      if (event.type === 'ERROR') return 'error';
      return current;

    case 'ai_speaking':
      if (event.type === 'USER_INTERRUPT') return 'user_speaking';
      if (event.type === 'START_LISTENING') return 'listening';
      if (event.type === 'SUMMARISE') return 'summarising';
      if (event.type === 'ERROR') return 'error';
      return current;

    case 'summarising':
      if (event.type === 'CONFIRMED') return 'done';
      if (event.type === 'ERROR') return 'error';
      return current;

    case 'ending':
      if (event.type === 'SUMMARISE') return 'summarising';
      return 'done';

    case 'done':
    case 'error':
      if (event.type === 'CONNECT') return 'connecting';
      return current;

    default:
      return current;
  }
}

// Persistent user voice preferences state interface
export type SupportedLanguageCode = 'en' | 'pcm' | 'ha' | 'yo' | 'ig' | string;

export interface UserVoicePreferences {
  preferredLocation?: string;
  lastServiceCategory?: string;
  specificFault?: string;
  language?: SupportedLanguageCode;
  updatedAt?: number;
}

export interface ExtractedEntities {
  location: string | null;
  serviceType: string | null;
  specificFault: string | null;
  rawText: string;
}

export interface LocationDefinition {
  name: string;
  aliases: string[];
}

export const KNOWN_LOCATIONS: LocationDefinition[] = [
  { name: 'Egbeda', aliases: ['egbeda', 'alimosho', 'akowonjo', 'iyana ipaja', 'shasha', 'gowon estate', 'ponle'] },
  { name: 'Igboro Elepe', aliases: ['igboro elepe', 'elepe'] },
  { name: 'Benson', aliases: ['benson'] },
  { name: 'Ikorodu Garage', aliases: ['garage', 'ikorodu garage'] },
  { name: 'Sabo Market', aliases: ['sabo', 'sabo market'] },
  { name: 'Agric', aliases: ['agric'] },
  { name: 'Ebute', aliases: ['ebute'] },
  { name: 'Ita Elewa', aliases: ['ita elewa'] },
  { name: 'Ogolonto', aliases: ['ogolonto'] },
  { name: 'Ikeja', aliases: ['ikeja'] },
  { name: 'Yaba', aliases: ['yaba'] },
  { name: 'Surulere', aliases: ['surulere'] },
  { name: 'Festac', aliases: ['festac'] },
  { name: 'Lekki', aliases: ['lekki'] },
  { name: 'Ikorodu', aliases: ['ikorodu'] },
];

export interface ServiceDefinition {
  code: string;
  displayName: string;
  keywords: string[];
  faultKeywords: string[];
}

export const KNOWN_SERVICES: ServiceDefinition[] = [
  {
    code: 'workshop',
    displayName: 'Plumbing & Pipe Services',
    keywords: ['plumb', 'plumber', 'pipe', 'leak', 'tap', 'water', 'borehole', 'sink', 'toilet', 'drain'],
    faultKeywords: ['burst pipe', 'leaking pipe', 'pipe leak', 'tap leak', 'borehole pump', 'toilet blockage', 'sink clogged', 'pumping machine'],
  },
  {
    code: 'generator_shop',
    displayName: 'Generator & Electrical Repairs',
    keywords: ['generator', 'gen', 'electric', 'light', 'soundproof', 'tiger gen', 'starter', 'coil', 'avr'],
    faultKeywords: ['no start', 'smoking', 'smoke', 'coil burnt', 'change oil', 'avr fault', 'soundproof repair', 'servicing'],
  },
  {
    code: 'produce',
    displayName: 'Fresh Produce & Farm Goods',
    keywords: ['bitter leaf', 'produce', 'vegetable', 'soup', 'ugu', 'farm', 'crops', 'market stall'],
    faultKeywords: ['fresh bundles', 'soup preparation', 'doorstep delivery', 'packs', 'market supply'],
  },
  {
    code: 'barbershop',
    displayName: 'Barber & Hair Grooming',
    keywords: ['barber', 'haircut', 'cut', 'fade', 'shave', 'salon cut'],
    faultKeywords: ['home call', 'home haircut', 'clean fade', 'beard trim', 'shop visit'],
  },
  {
    code: 'chemist',
    displayName: 'Chemist & Health Essentials',
    keywords: ['chemist', 'medicine', 'drugs', 'pharmacy', 'first aid', 'paracetamol'],
    faultKeywords: ['malaria medicine', 'headache drugs', 'first aid kit', 'emergency drugs'],
  },
  {
    code: 'mechanic',
    displayName: 'Auto Mechanic & Keke Repairs',
    keywords: ['mechanic', 'car', 'brake', 'engine', 'keke', 'motor'],
    faultKeywords: ['brake failure', 'engine check', 'clutch fault', 'keke service'],
  },
  {
    code: 'tailor',
    displayName: 'Tailor & Fashion Design',
    keywords: ['tailor', 'fashion', 'sewing', 'cloth', 'agbada', 'native'],
    faultKeywords: ['cloth alteration', 'native wear', 'urgent sewing', 'measurement'],
  },
  {
    code: 'salon',
    displayName: 'Hairdressing & Beauty Salon',
    keywords: ['hairdresser', 'braids', 'weavon', 'wig', 'salon'],
    faultKeywords: ['box braids', 'wig fixing', 'hair styling'],
  },
  {
    code: 'provision_store',
    displayName: 'Provision & Daily Household Goods',
    keywords: ['provision', 'groceries', 'milk', 'sugar', 'bread'],
    faultKeywords: ['bulk purchase', 'store items', 'household stock'],
  },
  {
    code: 'electronics',
    displayName: 'Electronics & Gadget Repairs',
    keywords: ['electronics', 'television', 'tv', 'sound system', 'radio', 'phone repair'],
    faultKeywords: ['screen repair', 'sound issue', 'power issue'],
  },
];

/**
 * Single-pass entity extraction: Extracts location, service type, and specific fault
 * from a user utterance simultaneously.
 */
export function extractVoiceEntities(text: string): ExtractedEntities {
  const normalized = text.toLowerCase();

  // 1. Location extraction (first matching location keyword)
  let foundLocation: string | null = null;
  for (const loc of KNOWN_LOCATIONS) {
    if (loc.aliases.some((alias) => normalized.includes(alias))) {
      foundLocation = loc.name;
      break;
    }
  }

  // 2. Service category and specific fault extraction in the same pass
  let foundService: string | null = null;
  let foundFault: string | null = null;

  for (const s of KNOWN_SERVICES) {
    for (const fault of s.faultKeywords) {
      if (normalized.includes(fault)) {
        foundFault = fault;
        foundService = s.code;
        break;
      }
    }
    if (foundFault) break;
  }

  if (!foundService) {
    for (const s of KNOWN_SERVICES) {
      if (s.keywords.some((k) => normalized.includes(k))) {
        foundService = s.code;
        break;
      }
    }
  }

  return {
    location: foundLocation,
    serviceType: foundService,
    specificFault: foundFault,
    rawText: text,
  };
}

// Rich context for the voice conversation session
export interface VoiceConversationContext {
  state: VoiceSessionState;
  preferences: UserVoicePreferences;
  extractedLocation: string | null;
  extractedService: string | null;
  extractedFault: string | null;
  turnCount: number;
  clarificationNeeded: boolean;
  readyForMatching: boolean;
  aiReplyText?: string;
}

export type VoiceConversationAction =
  | { type: 'CONNECT'; initialPreferences?: UserVoicePreferences }
  | { type: 'START_LISTENING' }
  | { type: 'SPEECH_DETECTED' }
  | { type: 'USER_UTTERANCE'; text: string; language?: SupportedLanguageCode }
  | { type: 'USER_SILENCE_ELAPSED' }
  | { type: 'AI_SPEAKING' }
  | { type: 'USER_INTERRUPT' }
  | { type: 'SESSION_TIMEOUT' }
  | { type: 'SUMMARISE' }
  | { type: 'CONFIRMED' }
  | { type: 'UPDATE_PREFERENCES'; preferences: Partial<UserVoicePreferences> }
  | { type: 'RESET_PREFERENCES' }
  | { type: 'ERROR'; message: string };

export function createInitialVoiceConversationContext(
  savedPreferences?: UserVoicePreferences
): VoiceConversationContext {
  const prefs = savedPreferences || {};
  return {
    state: 'idle',
    preferences: { ...prefs },
    extractedLocation: prefs.preferredLocation || null,
    extractedService: prefs.lastServiceCategory || null,
    extractedFault: prefs.specificFault || null,
    turnCount: 0,
    clarificationNeeded: false,
    readyForMatching: false,
  };
}

/**
 * State machine transition with single-pass entity extraction and persistent preference retention.
 * Guarantees the AI NEVER repeatedly asks for location once extracted or stored in preferences.
 */
export function transitionVoiceConversation(
  context: VoiceConversationContext,
  action: VoiceConversationAction
): VoiceConversationContext {
  switch (action.type) {
    case 'CONNECT': {
      const mergedPrefs = {
        ...context.preferences,
        ...(action.initialPreferences || {}),
      };
      return {
        ...context,
        state: 'connecting',
        preferences: mergedPrefs,
        extractedLocation: mergedPrefs.preferredLocation || context.extractedLocation,
        extractedService: mergedPrefs.lastServiceCategory || context.extractedService,
        extractedFault: mergedPrefs.specificFault || context.extractedFault,
      };
    }

    case 'START_LISTENING':
      return {
        ...context,
        state: 'listening',
      };

    case 'SPEECH_DETECTED':
      return {
        ...context,
        state: 'user_speaking',
      };

    case 'USER_INTERRUPT':
      return {
        ...context,
        state: 'user_speaking',
      };

    case 'USER_SILENCE_ELAPSED':
      return {
        ...context,
        state: 'thinking',
      };

    case 'AI_SPEAKING':
      return {
        ...context,
        state: 'ai_speaking',
      };

    case 'SUMMARISE':
      return {
        ...context,
        state: 'summarising',
      };

    case 'CONFIRMED':
      return {
        ...context,
        state: 'done',
      };

    case 'SESSION_TIMEOUT':
      return {
        ...context,
        state: 'ending',
      };

    case 'ERROR':
      return {
        ...context,
        state: 'error',
      };

    case 'UPDATE_PREFERENCES': {
      const updatedPrefs: UserVoicePreferences = {
        ...context.preferences,
        ...action.preferences,
        updatedAt: Date.now(),
      };
      return {
        ...context,
        preferences: updatedPrefs,
        extractedLocation: updatedPrefs.preferredLocation || context.extractedLocation,
        extractedService: updatedPrefs.lastServiceCategory || context.extractedService,
        extractedFault: updatedPrefs.specificFault || context.extractedFault,
      };
    }

    case 'RESET_PREFERENCES':
      return {
        ...context,
        preferences: {},
        extractedLocation: null,
        extractedService: null,
        extractedFault: null,
      };

    case 'USER_UTTERANCE': {
      const lang = action.language || context.preferences.language || 'en';
      const extracted = extractVoiceEntities(action.text);

      // Determine updated entities in a single pass
      // Prioritize explicit newly spoken location, otherwise retain persistent preference
      const location = extracted.location || context.extractedLocation || context.preferences.preferredLocation || null;
      const service = extracted.serviceType || context.extractedService || context.preferences.lastServiceCategory || null;
      const fault = extracted.specificFault || context.extractedFault || context.preferences.specificFault || null;

      // Update persistent preference state
      const updatedPreferences: UserVoicePreferences = {
        ...context.preferences,
        ...(location ? { preferredLocation: location } : {}),
        ...(service ? { lastServiceCategory: service } : {}),
        ...(fault ? { specificFault: fault } : {}),
        language: lang,
        updatedAt: Date.now(),
      };

      const hasLocation = Boolean(location);
      const hasService = Boolean(service);
      const hasFault = Boolean(fault);
      const nextTurnCount = context.turnCount + 1;

      let readyForMatching = false;
      let clarificationNeeded = true;
      let aiReply = '';

      // RULE: If both location and service are resolved
      if (hasLocation && hasService) {
        if (hasFault || nextTurnCount >= 2) {
          // Both location, service, and specific detail known -> IMMEDIATE MATCH!
          readyForMatching = true;
          clarificationNeeded = false;
          aiReply = lang === 'pcm'
            ? `Perfect! I don capture everything for ${location}. Here are the top verified specialists closest to you.`
            : `Understood! Connecting you directly to top verified specialists serving ${location}. Check recommendations below.`;
        } else {
          // Location and service known, but no fault detail yet on Turn 1:
          // Acknowledge the known location, ask ONLY 1 question about the specific issue.
          // CRITICAL: NEVER ask for location again!
          clarificationNeeded = true;
          readyForMatching = false;

          if (service === 'workshop') {
            aiReply = lang === 'pcm'
              ? `Got am, ${location}! Na leaking pipe, bathroom tap, or borehole pumping machine repair you need?`
              : `Understood, ${location}! Is this an emergency burst pipe, bathroom tap leak, or borehole pumping machine repair?`;
          } else if (service === 'generator_shop') {
            aiReply = lang === 'pcm'
              ? `Noted for ${location}! Which generator type you dey use — portable Tiger gen or soundproof diesel — and wetin be the fault?`
              : `Noted for ${location}! What type of generator is it — portable or soundproof diesel — and what is the fault?`;
          } else if (service === 'produce') {
            aiReply = lang === 'pcm'
              ? `Fresh farm produce for ${location}! How many bundles or packs you wan buy, and should we deliver to your doorstep?`
              : `Fresh farm produce for ${location}! How many bundles or packs would you like, and do you need doorstep delivery?`;
          } else if (service === 'barbershop') {
            aiReply = lang === 'pcm'
              ? `Barber for ${location}! You wan make the barber come your house for home call or walk into a verified shop?`
              : `Barber service in ${location}! Would you like a home call service or walk into a verified shop near you?`;
          } else {
            aiReply = lang === 'pcm'
              ? `Got am for ${location}! Wetin be the exact work you need done?`
              : `Understood for ${location}! Could you give a quick detail of the specific issue you want resolved?`;
          }
        }
      } else if (!hasLocation && hasService) {
        // Service is known, but location is missing from utterance AND preferences
        clarificationNeeded = true;
        readyForMatching = false;
        aiReply = lang === 'pcm'
          ? 'Which area for Lagos you dey right now — like Egbeda, Benson, or Elepe?'
          : 'What area in Lagos are you located in — like Egbeda, Benson, or Elepe?';
      } else if (hasLocation && !hasService) {
        // Location is known (e.g. from preference), but service is unknown
        clarificationNeeded = true;
        readyForMatching = false;
        aiReply = lang === 'pcm'
          ? `I dey with you for ${location}! Which service or artisan you need today — plumber, generator mechanic, barber, or food produce?`
          : `I have your location set to ${location}. What service do you need today — plumber, generator repairs, barber, or fresh produce?`;
      } else {
        // Neither known
        clarificationNeeded = true;
        readyForMatching = false;
        aiReply = lang === 'pcm'
          ? 'Tell me small details about what you need, and which area in Lagos you dey right now.'
          : 'Could you share what service you need and which area in Lagos you are located in?';
      }

      return {
        ...context,
        state: readyForMatching ? 'done' : 'thinking',
        preferences: updatedPreferences,
        extractedLocation: location,
        extractedService: service,
        extractedFault: fault,
        turnCount: nextTurnCount,
        clarificationNeeded,
        readyForMatching,
        aiReplyText: aiReply,
      };
    }

    default:
      return context;
  }
}

// -------------------------------------------------------------
// LOCALSTORAGE PERSISTENT PREFERENCE HELPERS
// -------------------------------------------------------------
export const USER_VOICE_PREFS_STORAGE_KEY = 'handyman_user_voice_preferences';

export function loadUserVoicePreferences(): UserVoicePreferences {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(USER_VOICE_PREFS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function saveUserVoicePreferences(prefs: UserVoicePreferences): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(
      USER_VOICE_PREFS_STORAGE_KEY,
      JSON.stringify({
        ...prefs,
        updatedAt: Date.now(),
      })
    );
  } catch {}
}

export function clearUserVoicePreferences(): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.removeItem(USER_VOICE_PREFS_STORAGE_KEY);
  } catch {}
}

// 4. VERIFIED TRUST CONTRACT RULE
// Rule from Master Project Document:
// 5 completed jobs, 4.0 average rating, zero open reports, AND ratings from at least 3 distinct customers
export function checkVerifiedStatus(business: {
  completed_jobs: number;
  rating_avg: number;
  open_reports_count: number;
  distinct_raters_count?: number;
}): boolean {
  const distinctRaters = business.distinct_raters_count ?? 3;
  return (
    business.completed_jobs >= 5 &&
    business.rating_avg >= 4.0 &&
    business.open_reports_count === 0 &&
    distinctRaters >= 3
  );
}

// 5. 3-TIER BUILDING HEIGHT TIER (0-4 small, 5-19 medium, 20+ tall)
export function calculateBuildingTier(completedJobs: number): 'small' | 'medium' | 'tall' {
  if (completedJobs < 5) return 'small';
  if (completedJobs < 20) return 'medium';
  return 'tall';
}

// 6. 3 SESSIONS PER HOUR LIMIT
export function checkVoiceHourlySessionLimit(sessionsInWindow: number): {
  allowed: boolean;
  sessionsRemaining: number;
} {
  const MAX_SESSIONS = 3;
  const sessionsRemaining = Math.max(0, MAX_SESSIONS - sessionsInWindow);
  return {
    allowed: sessionsInWindow < MAX_SESSIONS,
    sessionsRemaining,
  };
}
