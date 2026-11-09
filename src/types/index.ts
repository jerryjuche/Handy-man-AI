export type BuildingType =
  | 'barbershop'
  | 'chemist'
  | 'generator_shop'
  | 'market_stall'
  | 'workshop'
  | 'food_spot'
  | 'salon'
  | 'electronics'
  | 'provision_store'
  | 'tailor';

export type BuildingSize = 'small' | 'medium' | 'tall';

export type BusinessKind = 'service' | 'goods' | 'both';

export type LocationMode = 'exact' | 'stall' | 'area_only' | 'mobile';

export type BusinessStatus = 'available' | 'busy' | 'offline';

export type BookingStage =
  | 'requested'
  | 'quote'
  | 'booked'
  | 'reminded'
  | 'arrived'
  | 'completed'
  | 'rated'
  | 'cancelled';

export type OrderStatus =
  | 'pending'
  | 'on_the_way'
  | 'delivered'
  | 'auto_closed'
  | 'cancelled';

export type MessageKind = 'text' | 'ai_relay' | 'quote' | 'system';

export type LanguageCode = 'en' | 'pcm' | 'ha' | 'yo' | 'ig';

export interface ServiceItem {
  id: string;
  businessId: string;
  name: string;
  description: string;
  // NOTE: Per specification, services NEVER have a fixed price; they are quote-based!
}

export interface ProductItem {
  id: string;
  businessId: string;
  name: string;
  priceKobo: number; // in Kobo or Naira (100 kobo = 1 Naira)
  stock: number;
  imageUrl?: string;
  category: string;
}

export interface Business {
  id: string;
  ownerId: string;
  brandName: string;
  ownerName: string;
  kind: BusinessKind;
  categories: string[]; // max 2
  locationMode: LocationMode;
  lat: number;
  lng: number;
  publicAreaName: string;
  revealExact: boolean;
  status: BusinessStatus;
  buildingType: BuildingType;
  verified: boolean;
  completedJobs: number;
  ratingAvg: number;
  ratingCount: number;
  openReportsCount: number;
  hasShop: boolean; // if false, shares the common non-shop seller pin
  delivers: boolean;
  services: ServiceItem[];
  products: ProductItem[];
  about: string;
  nearestLandmark?: string;
}

export interface Booking {
  id: string;
  requestId?: string;
  customerId: string;
  customerName: string;
  businessId: string;
  businessName: string;
  serviceName: string;
  scheduledAt: string;
  stage: BookingStage;
  quoteAmountNaira?: number;
  notes?: string;
  sourceCallId?: string;
  cancelReason?: string;
  createdAt: string;
}

export interface Order {
  id: string;
  buyerId: string;
  buyerName: string;
  sellerBusinessId: string;
  businessName: string;
  items: Array<{
    productId: string;
    productName: string;
    quantity: number;
    unitPriceNaira: number;
  }>;
  fulfilment: 'pickup' | 'delivery';
  deliveryAddress?: string;
  totalNaira: number;
  status: OrderStatus;
  autoCloseAt?: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  kind: MessageKind;
  body: string;
  createdAt: string;
  quoteData?: {
    serviceName: string;
    quoteAmountNaira: number;
    accepted?: boolean;
  };
  relayFor?: string; // e.g. "Sent by AI for Adeola"
}

export interface CallSession {
  id: string;
  callerId: string;
  calleeId: string;
  calleeName: string;
  status: 'calling' | 'connected' | 'ended';
  startedAt?: string;
  durationSeconds?: number;
  summary?: {
    agreedService: string;
    priceNote: string;
    dateTime: string;
    area: string;
    openQuestions: string;
    suggestedNextStep: string;
  };
  confirmedByCustomer: boolean;
  confirmedByProvider: boolean;
}

export interface AISuggestionCard {
  id: string;
  title: string;
  body: string;
  actionText: string;
  actionType: 'add_service' | 'update_stock' | 'set_available' | 'view_requests';
  dismissed: boolean;
}

export interface ReportItem {
  id: string;
  reporterId: string;
  reporterName: string;
  targetBusinessId: string;
  targetBusinessName: string;
  reason: string;
  details: string;
  status: 'open' | 'reviewed' | 'dismissed';
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  kind: 'ai_join' | 'booking_update' | 'order_update' | 'system';
  read: boolean;
  createdAt: string;
  actionUrl?: string;
}
