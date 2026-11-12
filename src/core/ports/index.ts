import { 
  Business, 
  Request, 
  RequestOffer, 
  Booking, 
  Order, 
  RequestSummary 
} from '../domain/models';
import { SpeechLanguage } from '../domain/speech';

export type { SpeechLanguage };

// 1. BUSINESS REPOSITORY PORT
export interface BusinessRepository {
  getBusinesses(filter?: { category?: string; area?: string; status?: string }): Promise<Business[]>;
  getBusinessById(id: string): Promise<Business | null>;
  upsertBusiness(business: Business): Promise<void>;
  updateStatus(businessId: string, status: 'available' | 'busy' | 'offline'): Promise<void>;
  reportBusiness(businessId: string, reason: string, details?: string): Promise<void>;
}

// 2. REQUEST REPOSITORY PORT
export interface RequestRepository {
  createRequest(summary: RequestSummary, customerId: string, areaId: string): Promise<Request>;
  getRequestById(id: string): Promise<Request | null>;
  createOffer(offer: RequestOffer): Promise<RequestOffer>;
  getOffersForBusiness(businessId: string): Promise<RequestOffer[]>;
  updateOfferStatus(offerId: string, status: 'accepted' | 'declined' | 'timeout'): Promise<void>;
  addToWaitlist(userId: string, category: string, areaId: string): Promise<void>;
}

// 3. BOOKING REPOSITORY PORT
export interface BookingRepository {
  createBooking(booking: Booking): Promise<Booking>;
  getBookingsForCustomer(customerId: string): Promise<Booking[]>;
  getBookingsForProvider(providerId: string): Promise<Booking[]>;
  updateBooking(booking: Booking): Promise<Booking>;
}

// 4. ORDER REPOSITORY PORT
export interface OrderRepository {
  createOrder(order: Order): Promise<Order>;
  getOrdersForBuyer(buyerId: string): Promise<Order[]>;
  getOrdersForSeller(sellerId: string): Promise<Order[]>;
  updateOrder(order: Order): Promise<Order>;
}

// 5. CHAT REPOSITORY PORT
export interface ChatRepository {
  getMessages(threadId: string): Promise<Array<{
    id: string;
    senderId: string;
    kind: 'text' | 'ai_relay' | 'quote' | 'system';
    body: string;
    createdAt: string;
  }>>;
  sendMessage(threadId: string, senderId: string, kind: 'text' | 'ai_relay' | 'quote' | 'system', body: string): Promise<void>;
}

// 6. SPEECH AND AI PORTS
export interface SpeechToTextPort {
  // durationMs is recorded by the caller so the server can enforce its 20 second cap.
  transcribe(audioBlob: Blob, languageHint: SpeechLanguage, durationMs: number): Promise<string>;
}

export interface TextToSpeechPort {
  speak(text: string, languageHint: SpeechLanguage): Promise<void>;
  stop(): void;
}

export interface LlmClientPort {
  askFollowUp(transcript: string, language: 'en' | 'pcm'): Promise<string>;
  generateSummary(conversationHistory: Array<{ role: 'user' | 'assistant'; text: string }>): Promise<RequestSummary>;
}

// 7. CLOCK AND NOTIFIER PORTS
export interface ClockPort {
  now(): number;
  iso(): string;
}

export interface NotifierPort {
  notify(userId: string, title: string, body: string, payload?: Record<string, unknown>): Promise<void>;
}
