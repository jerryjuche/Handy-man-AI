import { z } from 'zod';

// 1. AREA SCHEMA
export const AreaSchema = z.object({
  id: z.string(),
  name: z.string(),
  lga: z.string(),
  centroid_lat: z.number(),
  centroid_lng: z.number(),
});
export type Area = z.infer<typeof AreaSchema>;

// 2. CATEGORIES (Max 2 per profile)
export const CategoryCodeSchema = z.enum([
  'barbershop',
  'chemist',
  'generator_shop',
  'market_stall',
  'produce',
  'farm',
  'workshop',
  'food_spot',
  'salon',
  'electronics',
  'provision_store',
  'tailor',
  'teacher',
  'pos_cash'
]);
export type CategoryCode = z.infer<typeof CategoryCodeSchema>;

// 3. SERVICE SCHEMA (Quote-based: strictly NO price column)
export const ServiceSchema = z.object({
  id: z.string(),
  business_id: z.string(),
  name: z.string(),
  description: z.string().optional(),
});
export type Service = z.infer<typeof ServiceSchema>;

// 4. PRODUCT SCHEMA (Physical goods: integer price in Kobo)
export const ProductSchema = z.object({
  id: z.string(),
  business_id: z.string(),
  name: z.string(),
  price_kobo: z.number().int().nonnegative(),
  stock: z.number().int().nonnegative(),
  image_url: z.string().optional(),
  unit_name: z.string().default('item'),
  updated_at: z.string().optional(),
});
export type Product = z.infer<typeof ProductSchema>;

// 5. BUSINESS SCHEMA
export const BusinessKindSchema = z.enum(['service', 'goods', 'both']);
export const LocationModeSchema = z.enum(['exact', 'stall', 'area_only', 'mobile']);
export const BusinessStatusSchema = z.enum(['available', 'busy', 'offline']);
export const BuildingTypeSchema = z.enum([
  'barbershop',
  'chemist',
  'generator_shop',
  'market_stall',
  'workshop',
  'food_spot',
  'salon',
  'electronics',
  'provision_store',
  'tailor'
]);

export const BusinessSchema = z.object({
  id: z.string(),
  owner_id: z.string(),
  brand_name: z.string(),
  kind: BusinessKindSchema,
  categories: z.array(z.string()).min(1).max(2),
  location_mode: LocationModeSchema,
  lat: z.number(),
  lng: z.number(),
  public_area_id: z.string(),
  reveal_exact: z.boolean().default(false),
  status: BusinessStatusSchema.default('available'),
  building_type: BuildingTypeSchema,
  verified: z.boolean().default(false),
  completed_jobs: z.number().int().nonnegative().default(0),
  rating_avg: z.number().min(0).max(5).default(0),
  rating_count: z.number().int().nonnegative().default(0),
  distinct_raters_count: z.number().int().nonnegative().default(0),
  open_reports_count: z.number().int().nonnegative().default(0),
  services: z.array(ServiceSchema).default([]),
  products: z.array(ProductSchema).default([]),
  delivers: z.boolean().default(false),
});
export type Business = z.infer<typeof BusinessSchema>;

// 6. REQUEST SCHEMA
export const RequestIntentSchema = z.enum(['service', 'goods']);
export const RequestStatusSchema = z.enum(['open', 'matched', 'expired', 'cancelled']);

export const RequestSummarySchema = z.object({
  intent: RequestIntentSchema,
  category: z.string(),
  subcategory: z.string().optional(),
  items: z.array(z.string()).default([]),
  area: z.string().default('Ikorodu'),
  urgency: z.enum(['standard', 'urgent', 'scheduled']).default('standard'),
  language: z.enum(['en', 'pcm']).default('en'),
  notes: z.string().optional(),
});
export type RequestSummary = z.infer<typeof RequestSummarySchema>;

export const RequestSchema = z.object({
  id: z.string(),
  customer_id: z.string(),
  category: z.string(),
  summary: RequestSummarySchema,
  area_id: z.string(),
  status: RequestStatusSchema.default('open'),
  created_at: z.string(),
});
export type Request = z.infer<typeof RequestSchema>;

// 7. REQUEST OFFER SCHEMA (2-Minute Timeout Cascade)
export const OfferStatusSchema = z.enum(['pending', 'accepted', 'declined', 'timeout']);
export const RequestOfferSchema = z.object({
  id: z.string(),
  request_id: z.string(),
  business_id: z.string(),
  status: OfferStatusSchema.default('pending'),
  expires_at: z.number(), // epoch ms (2 mins from creation)
  created_at: z.number(),
});
export type RequestOffer = z.infer<typeof RequestOfferSchema>;

// 8. BOOKING SCHEMA (State Machine)
export const BookingStageSchema = z.enum([
  'requested',
  'quote',
  'booked',
  'completed',
  'rated',
  'cancelled'
]);
export type BookingStage = z.infer<typeof BookingStageSchema>;

export const BookingSchema = z.object({
  id: z.string(),
  request_id: z.string(),
  customer_id: z.string(),
  business_id: z.string(),
  scheduled_at: z.string(),
  stage: BookingStageSchema.default('requested'),
  notes: z.string().optional(),
  source_call_id: z.string().optional(),
  reminder_sent: z.boolean().default(false),
  arrived: z.boolean().default(false),
  customer_confirmed_completed: z.boolean().default(false),
  provider_confirmed_completed: z.boolean().default(false),
  price_quoted_naira: z.number().optional(),
  created_at: z.string(),
});
export type Booking = z.infer<typeof BookingSchema>;

// 9. ORDER SCHEMA (Goods: 48-Hour Auto-Close after On The Way)
export const OrderStatusSchema = z.enum([
  'pending',
  'on_the_way',
  'delivered',
  'auto_closed',
  'cancelled'
]);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

export const OrderItemSchema = z.object({
  productId: z.string(),
  productName: z.string(),
  quantity: z.number().int().positive(),
  unitPriceKobo: z.number().int().nonnegative(),
});
export type OrderItem = z.infer<typeof OrderItemSchema>;

export const OrderSchema = z.object({
  id: z.string(),
  buyer_id: z.string(),
  seller_business_id: z.string(),
  items: z.array(OrderItemSchema),
  fulfilment: z.enum(['pickup', 'delivery']),
  delivery_address: z.string().optional(),
  status: OrderStatusSchema.default('pending'),
  created_at: z.number(),
  on_the_way_at: z.number().optional(),
  auto_close_at: z.number().optional(), // on_the_way_at + 48h (ms)
});
export type Order = z.infer<typeof OrderSchema>;

// 10. VOICE CONVERSATION STATE MACHINE TYPES
export const VoiceSessionStateSchema = z.enum([
  'idle',
  'connecting',
  'listening',
  'user_speaking',
  'thinking',
  'ai_speaking',
  'ending',
  'summarising',
  'done',
  'error'
]);
export type VoiceSessionState = z.infer<typeof VoiceSessionStateSchema>;
