import test from 'node:test';
import assert from 'node:assert/strict';
import { 
  transitionBooking, 
  transitionOrder, 
  transitionVoiceSession, 
  checkVerifiedStatus,
  calculateBuildingTier,
  checkVoiceHourlySessionLimit,
  extractVoiceEntities,
  transitionVoiceConversation,
  createInitialVoiceConversationContext,
  UserVoicePreferences,
} from './stateMachines';
import { Booking, Order } from './models';

// 1. BOOKING STATE MACHINE TESTS
test('Booking: complete lifecycle follows Requested -> Quote -> Booked -> Completed -> Rated', () => {
  const initialBooking: Booking = {
    id: 'bk-100',
    request_id: 'req-1',
    customer_id: 'cust-1',
    business_id: 'biz-1',
    scheduled_at: 'Tomorrow 2:00 PM',
    stage: 'requested',
    reminder_sent: false,
    arrived: false,
    customer_confirmed_completed: false,
    provider_confirmed_completed: false,
    created_at: new Date().toISOString(),
  };

  // 1. Provider submits quote
  const withQuote = transitionBooking(initialBooking, { type: 'SUBMIT_QUOTE', priceNaira: 5000 });
  assert.equal(withQuote.stage, 'quote');
  assert.equal(withQuote.price_quoted_naira, 5000);

  // 2. Customer accepts quote -> becomes booked
  const booked = transitionBooking(withQuote, { type: 'ACCEPT_QUOTE' });
  assert.equal(booked.stage, 'booked');

  // Sub-states: reminder sent & arrived
  const reminded = transitionBooking(booked, { type: 'SEND_REMINDER' });
  assert.equal(reminded.reminder_sent, true);
  assert.equal(reminded.stage, 'booked');

  const arrived = transitionBooking(reminded, { type: 'MARK_ARRIVED' });
  assert.equal(arrived.arrived, true);
  assert.equal(arrived.stage, 'booked');

  // 3. Customer confirms completion -> stage remains booked until provider also confirms
  const custConfirmed = transitionBooking(arrived, { type: 'CONFIRM_COMPLETION', role: 'customer' });
  assert.equal(custConfirmed.stage, 'booked');
  assert.equal(custConfirmed.customer_confirmed_completed, true);
  assert.equal(custConfirmed.provider_confirmed_completed, false);

  // 4. Provider confirms completion -> stage transitions to completed
  const bothConfirmed = transitionBooking(custConfirmed, { type: 'CONFIRM_COMPLETION', role: 'provider' });
  assert.equal(bothConfirmed.stage, 'completed');

  // 5. Customer rates completed job -> becomes rated
  const rated = transitionBooking(bothConfirmed, { type: 'SUBMIT_RATING' });
  assert.equal(rated.stage, 'rated');
});

test('Booking: prevents illegal transitions', () => {
  const initialBooking: Booking = {
    id: 'bk-101',
    request_id: 'req-1',
    customer_id: 'cust-1',
    business_id: 'biz-1',
    scheduled_at: 'Tomorrow 2:00 PM',
    stage: 'requested',
    reminder_sent: false,
    arrived: false,
    customer_confirmed_completed: false,
    provider_confirmed_completed: false,
    created_at: new Date().toISOString(),
  };

  // Cannot accept quote when only in requested stage
  assert.throws(() => {
    transitionBooking(initialBooking, { type: 'ACCEPT_QUOTE' });
  }, /Cannot accept quote/);

  // Cannot rate an uncompleted job
  assert.throws(() => {
    transitionBooking(initialBooking, { type: 'SUBMIT_RATING' });
  }, /Only completed bookings can be rated/);
});

// 2. ORDER STATE MACHINE TESTS (48-Hour Auto-Close)
test('Order: 48-hour auto-close timer starts at On The Way, NOT at creation', () => {
  const createdAt = 1000000;
  const initialOrder: Order = {
    id: 'ord-100',
    buyer_id: 'buyer-1',
    seller_business_id: 'seller-1',
    items: [{ productId: 'p1', productName: 'Yams', quantity: 2, unitPriceKobo: 200000 }],
    fulfilment: 'delivery',
    status: 'pending',
    created_at: createdAt,
  };

  // Check 50 hours after creation while still pending -> should NOT auto-close
  const fiftyHoursAfterCreation = createdAt + 50 * 60 * 60 * 1000;
  const stillPending = transitionOrder(initialOrder, {
    type: 'CHECK_AUTO_CLOSE',
    currentTimestamp: fiftyHoursAfterCreation,
  });
  assert.equal(stillPending.status, 'pending');

  // Seller dispatches On The Way at 10 hours
  const dispatchTime = createdAt + 10 * 60 * 60 * 1000;
  const onTheWay = transitionOrder(initialOrder, {
    type: 'DISPATCH_ON_THE_WAY',
    timestamp: dispatchTime,
  });
  assert.equal(onTheWay.status, 'on_the_way');
  assert.equal(onTheWay.on_the_way_at, dispatchTime);
  assert.equal(onTheWay.auto_close_at, dispatchTime + 48 * 60 * 60 * 1000);

  // Check 40 hours after dispatch -> still on the way
  const fortyHoursAfterDispatch = dispatchTime + 40 * 60 * 60 * 1000;
  const activeDelivery = transitionOrder(onTheWay, {
    type: 'CHECK_AUTO_CLOSE',
    currentTimestamp: fortyHoursAfterDispatch,
  });
  assert.equal(activeDelivery.status, 'on_the_way');

  // Check 49 hours after dispatch -> triggers auto-close
  const fortyNineHoursAfterDispatch = dispatchTime + 49 * 60 * 60 * 1000;
  const autoClosed = transitionOrder(onTheWay, {
    type: 'CHECK_AUTO_CLOSE',
    currentTimestamp: fortyNineHoursAfterDispatch,
  });
  assert.equal(autoClosed.status, 'auto_closed');
});

// 3. VOICE CONVERSATION STATE MACHINE TESTS
test('Voice: handles turn-taking, user interrupt, and timeout', () => {
  let state = transitionVoiceSession('idle', { type: 'CONNECT' });
  assert.equal(state, 'connecting');

  state = transitionVoiceSession(state, { type: 'START_LISTENING' });
  assert.equal(state, 'listening');

  // User speaks
  state = transitionVoiceSession(state, { type: 'SPEECH_DETECTED' });
  assert.equal(state, 'user_speaking');

  // 1-second silence ends user turn -> thinking
  state = transitionVoiceSession(state, { type: 'USER_SILENCE_ELAPSED' });
  assert.equal(state, 'thinking');

  // AI begins speaking
  state = transitionVoiceSession(state, { type: 'AI_SPEAKING' });
  assert.equal(state, 'ai_speaking');

  // Interrupt: user speaks while AI speaks -> stops AI immediately and switches to user_speaking
  state = transitionVoiceSession(state, { type: 'USER_INTERRUPT' });
  assert.equal(state, 'user_speaking');

  // Conclude turn and summarise
  state = transitionVoiceSession(state, { type: 'USER_SILENCE_ELAPSED' });
  assert.equal(state, 'thinking');
  state = transitionVoiceSession(state, { type: 'SUMMARISE' });
  assert.equal(state, 'summarising');

  // User confirms summary
  state = transitionVoiceSession(state, { type: 'CONFIRMED' });
  assert.equal(state, 'done');
});

test('Voice: enforces 3 sessions per hour limit', () => {
  assert.deepEqual(checkVoiceHourlySessionLimit(0), { allowed: true, sessionsRemaining: 3 });
  assert.deepEqual(checkVoiceHourlySessionLimit(1), { allowed: true, sessionsRemaining: 2 });
  assert.deepEqual(checkVoiceHourlySessionLimit(2), { allowed: true, sessionsRemaining: 1 });
  assert.deepEqual(checkVoiceHourlySessionLimit(3), { allowed: false, sessionsRemaining: 0 });
  assert.deepEqual(checkVoiceHourlySessionLimit(5), { allowed: false, sessionsRemaining: 0 });
});

// 4. VERIFIED TRUST RULE TESTS
test('Verified: strictly enforces 5+ jobs, 4.0+ rating, 0 open reports, and 3+ distinct raters', () => {
  // Case A: Perfect passing business
  assert.equal(
    checkVerifiedStatus({
      completed_jobs: 5,
      rating_avg: 4.2,
      open_reports_count: 0,
      distinct_raters_count: 3,
    }),
    true
  );

  // Case B: Only 4 completed jobs -> false
  assert.equal(
    checkVerifiedStatus({
      completed_jobs: 4,
      rating_avg: 4.8,
      open_reports_count: 0,
      distinct_raters_count: 4,
    }),
    false
  );

  // Case C: Rating 3.9 -> false
  assert.equal(
    checkVerifiedStatus({
      completed_jobs: 12,
      rating_avg: 3.9,
      open_reports_count: 0,
      distinct_raters_count: 6,
    }),
    false
  );

  // Case D: Has 1 open safety dispute/report -> false
  assert.equal(
    checkVerifiedStatus({
      completed_jobs: 20,
      rating_avg: 5.0,
      open_reports_count: 1,
      distinct_raters_count: 15,
    }),
    false
  );

  // Case E: Less than 3 distinct raters (e.g. 5 jobs rated by only 2 people) -> false
  assert.equal(
    checkVerifiedStatus({
      completed_jobs: 5,
      rating_avg: 4.5,
      open_reports_count: 0,
      distinct_raters_count: 2,
    }),
    false
  );
});

// 5. BUILDING HEIGHT TIER TESTS
test('Building: assigns correct height tiers by completed jobs', () => {
  assert.equal(calculateBuildingTier(0), 'small');
  assert.equal(calculateBuildingTier(4), 'small');
  assert.equal(calculateBuildingTier(5), 'medium');
  assert.equal(calculateBuildingTier(19), 'medium');
  assert.equal(calculateBuildingTier(20), 'tall');
  assert.equal(calculateBuildingTier(150), 'tall');
});

// 6. SINGLE-PASS ENTITY EXTRACTION & PERSISTENT PREFERENCE TESTS
test('Voice: extracts location entities and service types in a single pass', () => {
  // Case A: Egbeda location + plumber + leaking pipe fault
  const res1 = extractVoiceEntities('I am in Egbeda and I need a plumber for a leaking pipe');
  assert.equal(res1.location, 'Egbeda');
  assert.equal(res1.serviceType, 'workshop');
  assert.equal(res1.specificFault, 'leaking pipe');

  // Case B: Alimosho alias -> maps to Egbeda
  const res2 = extractVoiceEntities('Emergency burst pipe in Alimosho');
  assert.equal(res2.location, 'Egbeda');
  assert.equal(res2.serviceType, 'workshop');
  assert.equal(res2.specificFault, 'burst pipe');

  // Case C: Generator repair in Ikorodu
  const res3 = extractVoiceEntities('My generator is smoking in Ikorodu');
  assert.equal(res3.location, 'Ikorodu');
  assert.equal(res3.serviceType, 'generator_shop');
  assert.equal(res3.specificFault, 'smoking');

  // Case D: Produce in Igboro Elepe
  const res4 = extractVoiceEntities('I want fresh bitter leaf in Igboro Elepe');
  assert.equal(res4.location, 'Igboro Elepe');
  assert.equal(res4.serviceType, 'produce');

  // Case E: Barber home call in Benson
  const res5 = extractVoiceEntities('I need a barber for home haircut in Benson');
  assert.equal(res5.location, 'Benson');
  assert.equal(res5.serviceType, 'barbershop');
  assert.equal(res5.specificFault, 'home haircut');
});

test('Voice: retains persistent user preference state across turns without re-asking location', () => {
  // Start with saved preference where location is already Egbeda
  const savedPreferences: UserVoicePreferences = {
    preferredLocation: 'Egbeda',
    language: 'en',
  };

  const initialContext = createInitialVoiceConversationContext(savedPreferences);
  assert.equal(initialContext.preferences.preferredLocation, 'Egbeda');
  assert.equal(initialContext.extractedLocation, 'Egbeda');

  // User only states service: "I need a plumber"
  const turn1Context = transitionVoiceConversation(initialContext, {
    type: 'USER_UTTERANCE',
    text: 'I need a plumber',
  });

  // State machine must NOT ask where the user is, because Egbeda is already known from preferences!
  assert.equal(turn1Context.preferences.preferredLocation, 'Egbeda');
  assert.equal(turn1Context.extractedLocation, 'Egbeda');
  assert.equal(turn1Context.extractedService, 'workshop');
  // AI reply must acknowledge Egbeda and NOT ask for location
  assert.match(turn1Context.aiReplyText || '', /Egbeda/i);
  assert.doesNotMatch(turn1Context.aiReplyText || '', /What area in Lagos are you located in/i);
});

test('Voice: single-pass with specific fault proceeds directly to match readiness', () => {
  const initialContext = createInitialVoiceConversationContext();

  // User provides location, service, and specific fault in ONE utterance
  const context = transitionVoiceConversation(initialContext, {
    type: 'USER_UTTERANCE',
    text: 'I am in Egbeda and need a plumber for leaking pipe',
  });

  // Single pass resolved everything: ready for matching immediately!
  assert.equal(context.extractedLocation, 'Egbeda');
  assert.equal(context.preferences.preferredLocation, 'Egbeda');
  assert.equal(context.extractedService, 'workshop');
  assert.equal(context.readyForMatching, true);
  assert.equal(context.clarificationNeeded, false);
  assert.equal(context.state, 'done');
  // AI reply confirms direct matching for Egbeda
  assert.match(context.aiReplyText || '', /Egbeda/i);
});

test('Voice: updates persistent location when user states a new location', () => {
  const savedPreferences: UserVoicePreferences = {
    preferredLocation: 'Egbeda',
  };

  const initialContext = createInitialVoiceConversationContext(savedPreferences);
  assert.equal(initialContext.preferences.preferredLocation, 'Egbeda');

  // User states they moved or are in Benson
  const updatedContext = transitionVoiceConversation(initialContext, {
    type: 'USER_UTTERANCE',
    text: 'I am now in Benson and need a generator repair',
  });

  // Location must update to Benson in preferences
  assert.equal(updatedContext.extractedLocation, 'Benson');
  assert.equal(updatedContext.preferences.preferredLocation, 'Benson');
  assert.equal(updatedContext.extractedService, 'generator_shop');
  assert.match(updatedContext.aiReplyText || '', /Benson/i);
});
