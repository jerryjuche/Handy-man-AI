import { z } from 'zod';

// 1. search_businesses
export const SearchBusinessesParamsSchema = z.object({
  category: z.string().describe('Business category e.g. barbershop, workshop, generator_shop, produce'),
  area: z.string().default('Ikorodu').describe('Ikorodu sub-area e.g. Garage, Agric, Benson, Ebute'),
  query: z.string().optional().describe('Specific item or keyword e.g. leaking pipe, bitter leaf, haircut'),
});
export type SearchBusinessesParams = z.infer<typeof SearchBusinessesParamsSchema>;

// 2. search_products
export const SearchProductsParamsSchema = z.object({
  query: z.string().describe('Product name or food item e.g. bitter leaf, garri, tomatoes, engine oil'),
  area: z.string().default('Ikorodu').describe('Ikorodu locality'),
});
export type SearchProductsParams = z.infer<typeof SearchProductsParamsSchema>;

// 3. create_request (Requires user confirmation)
export const CreateRequestParamsSchema = z.object({
  category: z.string(),
  intent: z.enum(['service', 'goods']),
  summary: z.string().describe('Clear brief of the requested job or goods'),
  area: z.string().default('Ikorodu'),
  urgency: z.enum(['standard', 'urgent', 'scheduled']).default('standard'),
  items: z.array(z.string()).optional(),
});
export type CreateRequestParams = z.infer<typeof CreateRequestParamsSchema>;

// 4. set_business_status
export const SetBusinessStatusParamsSchema = z.object({
  business_id: z.string(),
  status: z.enum(['available', 'busy', 'offline']),
});
export type SetBusinessStatusParams = z.infer<typeof SetBusinessStatusParamsSchema>;

// 5. upsert_product
export const UpsertProductParamsSchema = z.object({
  business_id: z.string(),
  name: z.string(),
  price_kobo: z.number().int().positive(),
  stock: z.number().int().nonnegative(),
});
export type UpsertProductParams = z.infer<typeof UpsertProductParamsSchema>;

// 6. add_service (Respects 2-category cap)
export const AddServiceParamsSchema = z.object({
  business_id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  replace_existing: z.boolean().default(false),
});
export type AddServiceParams = z.infer<typeof AddServiceParamsSchema>;

// 7. relay_message
export const RelayMessageParamsSchema = z.object({
  to_business_id: z.string(),
  message_text: z.string(),
});
export type RelayMessageParams = z.infer<typeof RelayMessageParamsSchema>;

// 8. suggest_next_provider
export const SuggestNextProviderParamsSchema = z.object({
  request_id: z.string(),
  previous_business_id: z.string().optional(),
  reason: z.string().optional().describe('Why previous match did not work e.g. busy, no response'),
});
export type SuggestNextProviderParams = z.infer<typeof SuggestNextProviderParamsSchema>;

// 9. get_suggestions
export const GetSuggestionsParamsSchema = z.object({
  business_id: z.string(),
});
export type GetSuggestionsParams = z.infer<typeof GetSuggestionsParamsSchema>;

// Tool declarations for Gemini SDK function calling
export const AI_TOOL_DECLARATIONS = [
  {
    name: 'search_businesses',
    description: 'Searches real registered Ikorodu businesses in the database by category, area, and query keyword.',
    parameters: {
      type: 'OBJECT',
      properties: {
        category: { type: 'STRING', description: 'Category e.g. produce, barbershop, workshop, generator_shop' },
        area: { type: 'STRING', description: 'Area in Ikorodu e.g. Garage, Benson, Agric' },
        query: { type: 'STRING', description: 'Optional specific keyword' },
      },
      required: ['category'],
    },
  },
  {
    name: 'search_products',
    description: 'Searches real physical goods in shop catalogues with stock and prices in Kobo.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: { type: 'STRING', description: 'Product item e.g. bitter leaf, ugu, clippers' },
        area: { type: 'STRING', description: 'Area in Ikorodu' },
      },
      required: ['query'],
    },
  },
  {
    name: 'create_request',
    description: 'Creates a verified request to be dispatched to available providers. Must only be called after user confirms details.',
    parameters: {
      type: 'OBJECT',
      properties: {
        category: { type: 'STRING' },
        intent: { type: 'STRING', enum: ['service', 'goods'] },
        summary: { type: 'STRING' },
        area: { type: 'STRING' },
      },
      required: ['category', 'intent', 'summary'],
    },
  },
  {
    name: 'set_business_status',
    description: 'Allows an artisan or seller to toggle their live availability status.',
    parameters: {
      type: 'OBJECT',
      properties: {
        business_id: { type: 'STRING' },
        status: { type: 'STRING', enum: ['available', 'busy', 'offline'] },
      },
      required: ['business_id', 'status'],
    },
  },
  {
    name: 'relay_message',
    description: 'Sends an AI-relayed note to an artisan on behalf of the customer.',
    parameters: {
      type: 'OBJECT',
      properties: {
        to_business_id: { type: 'STRING' },
        message_text: { type: 'STRING' },
      },
      required: ['to_business_id', 'message_text'],
    },
  },
  {
    name: 'suggest_next_provider',
    description: 'Finds the next nearest available provider in the cascade when the previous one does not respond or declines.',
    parameters: {
      type: 'OBJECT',
      properties: {
        request_id: { type: 'STRING' },
        previous_business_id: { type: 'STRING' },
      },
      required: ['request_id'],
    },
  },
];
