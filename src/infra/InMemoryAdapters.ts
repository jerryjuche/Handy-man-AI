import { 
  BusinessRepository, 
  RequestRepository, 
  BookingRepository, 
  OrderRepository, 
  ChatRepository, 
  ClockPort, 
  NotifierPort, 
  LlmClientPort,
  SpeechToTextPort,
  TextToSpeechPort
} from '../core/ports';
import { 
  Business, 
  Request, 
  RequestOffer, 
  Booking, 
  Order, 
  RequestSummary 
} from '../core/domain/models';
import { SEEDED_BUSINESSES, SEEDED_BOOKINGS, SEEDED_ORDERS, SEEDED_CHATS } from '../data/seedData';

// 1. IN-MEMORY BUSINESS REPOSITORY
export class InMemoryBusinessRepository implements BusinessRepository {
  private businesses: Map<string, Business> = new Map();

  constructor(initialData: any[] = SEEDED_BUSINESSES) {
    initialData.forEach((b) => {
      this.businesses.set(b.id, {
        id: b.id,
        owner_id: b.ownerId || `owner-${b.id}`,
        brand_name: b.brandName,
        kind: b.kind || 'both',
        categories: b.categories || [b.category],
        location_mode: b.locationMode || 'exact',
        lat: b.coordinates.lat,
        lng: b.coordinates.lng,
        public_area_id: b.area || 'Ikorodu',
        reveal_exact: b.revealExact ?? true,
        status: b.status || 'available',
        building_type: b.buildingType || 'workshop',
        verified: b.verified ?? false,
        completed_jobs: b.completedJobs ?? 0,
        rating_avg: b.ratingAvg ?? 0,
        rating_count: b.ratingCount ?? 0,
        distinct_raters_count: b.distinctRatersCount ?? Math.min(3, b.completedJobs ?? 0),
        open_reports_count: b.openReportsCount ?? 0,
        services: b.services || [],
        products: (b.products || []).map((p: any) => ({
          id: p.id,
          business_id: b.id,
          name: p.name,
          price_kobo: (p.priceKobo ?? p.priceNaira ? p.priceNaira * 100 : 0),
          stock: p.stock ?? 10,
          unit_name: p.unitName || 'item',
        })),
        delivers: b.delivers ?? true,
      });
    });
  }

  async getBusinesses(filter?: { category?: string; area?: string; status?: string }): Promise<Business[]> {
    let list = Array.from(this.businesses.values());
    if (filter?.category && filter.category !== 'all') {
      list = list.filter((b) => b.categories.includes(filter.category!));
    }
    if (filter?.area) {
      list = list.filter((b) => b.public_area_id.toLowerCase().includes(filter.area!.toLowerCase()));
    }
    if (filter?.status) {
      list = list.filter((b) => b.status === filter.status);
    }
    return list;
  }

  async getBusinessById(id: string): Promise<Business | null> {
    return this.businesses.get(id) || null;
  }

  async upsertBusiness(business: Business): Promise<void> {
    this.businesses.set(business.id, business);
  }

  async updateStatus(businessId: string, status: 'available' | 'busy' | 'offline'): Promise<void> {
    const existing = this.businesses.get(businessId);
    if (existing) {
      this.businesses.set(businessId, { ...existing, status });
    }
  }

  async reportBusiness(businessId: string, reason: string, details?: string): Promise<void> {
    const existing = this.businesses.get(businessId);
    if (existing) {
      this.businesses.set(businessId, {
        ...existing,
        open_reports_count: existing.open_reports_count + 1,
        verified: false, // immediate verification revocation upon open report
      });
    }
  }
}

// 2. IN-MEMORY REQUEST REPOSITORY (With 2-min cascade offer management)
export class InMemoryRequestRepository implements RequestRepository {
  private requests: Map<string, Request> = new Map();
  private offers: Map<string, RequestOffer> = new Map();
  private waitlist: Array<{ userId: string; category: string; areaId: string }> = [];

  async createRequest(summary: RequestSummary, customerId: string, areaId: string): Promise<Request> {
    const newReq: Request = {
      id: `req-${Date.now()}`,
      customer_id: customerId,
      category: summary.category,
      summary,
      area_id: areaId,
      status: 'open',
      created_at: new Date().toISOString(),
    };
    this.requests.set(newReq.id, newReq);
    return newReq;
  }

  async getRequestById(id: string): Promise<Request | null> {
    return this.requests.get(id) || null;
  }

  async createOffer(offer: RequestOffer): Promise<RequestOffer> {
    this.offers.set(offer.id, offer);
    return offer;
  }

  async getOffersForBusiness(businessId: string): Promise<RequestOffer[]> {
    return Array.from(this.offers.values()).filter((o) => o.business_id === businessId);
  }

  async updateOfferStatus(offerId: string, status: 'accepted' | 'declined' | 'timeout'): Promise<void> {
    const existing = this.offers.get(offerId);
    if (existing) {
      this.offers.set(offerId, { ...existing, status });
    }
  }

  async addToWaitlist(userId: string, category: string, areaId: string): Promise<void> {
    this.waitlist.push({ userId, category, areaId });
  }
}

// 3. IN-MEMORY BOOKING REPOSITORY
export class InMemoryBookingRepository implements BookingRepository {
  private bookings: Map<string, Booking> = new Map();

  constructor() {
    SEEDED_BOOKINGS.forEach((b: any) => {
      this.bookings.set(b.id, {
        id: b.id,
        request_id: b.id,
        customer_id: b.customerId || 'cust-me',
        business_id: b.businessId,
        scheduled_at: b.scheduledAt,
        stage: (b.stage === 'arrived' || b.stage === 'reminded') ? 'booked' : (b.stage || 'booked'),
        reminder_sent: b.stage === 'reminded' || false,
        arrived: b.stage === 'arrived' || false,
        customer_confirmed_completed: b.stage === 'completed' || b.stage === 'rated',
        provider_confirmed_completed: b.stage === 'completed' || b.stage === 'rated',
        notes: b.serviceName,
        price_quoted_naira: b.priceNaira,
        created_at: b.createdAt || 'Today',
      });
    });
  }

  async createBooking(booking: Booking): Promise<Booking> {
    this.bookings.set(booking.id, booking);
    return booking;
  }

  async getBookingsForCustomer(customerId: string): Promise<Booking[]> {
    return Array.from(this.bookings.values()).filter((b) => b.customer_id === customerId);
  }

  async getBookingsForProvider(providerId: string): Promise<Booking[]> {
    return Array.from(this.bookings.values()).filter((b) => b.business_id === providerId);
  }

  async updateBooking(booking: Booking): Promise<Booking> {
    this.bookings.set(booking.id, booking);
    return booking;
  }
}

// 4. IN-MEMORY ORDER REPOSITORY
export class InMemoryOrderRepository implements OrderRepository {
  private orders: Map<string, Order> = new Map();

  constructor() {
    SEEDED_ORDERS.forEach((o: any) => {
      this.orders.set(o.id, {
        id: o.id,
        buyer_id: o.buyerId || 'cust-me',
        seller_business_id: o.sellerBusinessId,
        items: o.items.map((i: any) => ({
          productId: i.productId,
          productName: i.productName,
          quantity: i.quantity,
          unitPriceKobo: i.unitPriceNaira * 100,
        })),
        fulfilment: o.fulfilment || 'delivery',
        delivery_address: o.deliveryAddress,
        status: o.status || 'pending',
        created_at: Date.now() - 3600000,
        on_the_way_at: o.status === 'on_the_way' ? Date.now() - 1800000 : undefined,
        auto_close_at: o.status === 'on_the_way' ? Date.now() + (47 * 3600000) : undefined,
      });
    });
  }

  async createOrder(order: Order): Promise<Order> {
    this.orders.set(order.id, order);
    return order;
  }

  async getOrdersForBuyer(buyerId: string): Promise<Order[]> {
    return Array.from(this.orders.values()).filter((o) => o.buyer_id === buyerId);
  }

  async getOrdersForSeller(sellerId: string): Promise<Order[]> {
    return Array.from(this.orders.values()).filter((o) => o.seller_business_id === sellerId);
  }

  async updateOrder(order: Order): Promise<Order> {
    this.orders.set(order.id, order);
    return order;
  }
}

// 5. IN-MEMORY CHAT REPOSITORY
export class InMemoryChatRepository implements ChatRepository {
  private messages: Map<string, any[]> = new Map();

  constructor() {
    (SEEDED_CHATS as any[]).forEach((msg) => {
      const threadId = msg.threadId || 'th-1';
      const list = this.messages.get(threadId) || [];
      list.push(msg);
      this.messages.set(threadId, list);
    });
  }

  async getMessages(threadId: string): Promise<any[]> {
    return this.messages.get(threadId) || [];
  }

  async sendMessage(threadId: string, senderId: string, kind: any, body: string): Promise<void> {
    const list = this.messages.get(threadId) || [];
    list.push({
      id: `msg-${Date.now()}`,
      senderId,
      kind,
      body,
      createdAt: 'Just now',
    });
    this.messages.set(threadId, list);
  }
}

// 6. CLOCK & NOTIFIER
export class SystemClock implements ClockPort {
  now(): number {
    return Date.now();
  }
  iso(): string {
    return new Date().toISOString();
  }
}

export class LocalNotifier implements NotifierPort {
  async notify(userId: string, title: string, body: string, payload?: Record<string, unknown>): Promise<void> {
    // In-browser notification or console notice
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  }
}

// 7. DETERMINISTIC LLM CLIENT & BROWSER SPEECH ADAPTERS
export class DeterministicLlmClient implements LlmClientPort {
  async askFollowUp(transcript: string, language: 'en' | 'pcm'): Promise<string> {
    const lower = transcript.toLowerCase();
    if (lower.includes('bitter leaf') || lower.includes('vegetable') || lower.includes('leaf') || lower.includes('produce')) {
      return language === 'pcm'
        ? 'How many bundles of fresh bitter leaf you wan buy, and where for Ikorodu make dem deliver am?'
        : 'How many bundles of bitter leaf would you like, and where in Ikorodu should it be delivered?';
    }
    if (lower.includes('plumber') || lower.includes('pipe') || lower.includes('leak') || lower.includes('tap')) {
      return language === 'pcm'
        ? 'Na leaking pipe or borehole installation you need help with, and how urgent e be?'
        : 'Is this a leaking pipe repair or borehole installation, and how soon do you need it?';
    }
    if (lower.includes('gen') || lower.includes('generator')) {
      return language === 'pcm'
        ? 'Which capacity generator you dey use (e.g. small tiger gen, 2.5 kVA, or 50 kVA soundproof)?'
        : 'What capacity is your generator (e.g. small portable, 2.5 kVA, or 50 kVA diesel)?';
    }
    return language === 'pcm'
      ? 'Which specific service or item you need, and which part of Ikorodu you dey?'
      : 'Which specific service or product do you need, and what area in Ikorodu are you located?';
  }

  async generateSummary(history: Array<{ role: 'user' | 'assistant'; text: string }>): Promise<RequestSummary> {
    const userText = history.filter((h) => h.role === 'user').map((h) => h.text).join(' ').toLowerCase();
    const isGoods = userText.includes('bitter leaf') || userText.includes('produce') || userText.includes('yam') || userText.includes('buy') || userText.includes('food');
    
    let category = 'workshop';
    if (userText.includes('bitter leaf') || userText.includes('produce') || userText.includes('vegetable')) {
      category = 'produce';
    } else if (userText.includes('barber') || userText.includes('haircut') || userText.includes('fade')) {
      category = 'barbershop';
    } else if (userText.includes('plumber') || userText.includes('pipe') || userText.includes('tap')) {
      category = 'workshop';
    } else if (userText.includes('gen') || userText.includes('generator')) {
      category = 'generator_shop';
    }

    return {
      intent: isGoods ? 'goods' : 'service',
      category,
      subcategory: category === 'produce' ? 'vegetables' : undefined,
      items: isGoods ? ['Fresh Bitter Leaf'] : [],
      area: 'Ikorodu',
      urgency: 'standard',
      language: userText.includes('wetin') || userText.includes('dey') ? 'pcm' : 'en',
      notes: `Request derived from conversation: "${userText.slice(0, 100)}"`,
    };
  }
}
