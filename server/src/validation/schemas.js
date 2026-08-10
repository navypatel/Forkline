import { z } from 'zod';
import { ORDER_STATUSES } from '../constants/orderStatus.js';

/**
 * Zod is the single source of truth for "what does a valid request look like".
 * Controllers receive already-parsed, already-coerced data — they never touch
 * `req.body` directly, so no endpoint can forget to validate.
 */

export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Must be a valid 24-character MongoDB ObjectId');

/** Accepts +91 98765 43210, (555) 010-1234, 9876543210 … rejects prose. */
const phoneSchema = z
  .string()
  .trim()
  .min(7, 'Phone number is too short')
  .max(20, 'Phone number is too long')
  // Leading "(" must be allowed — US numbers are commonly written (555) 010-1234.
  .regex(/^[+]?[\d(][\d\s()-]{5,}$/, 'Enter a valid phone number')
  .refine((value) => (value.match(/\d/g) ?? []).length >= 7, {
    message: 'Phone number must contain at least 7 digits',
  })
  .refine((value) => (value.match(/\d/g) ?? []).length <= 15, {
    message: 'Phone number cannot contain more than 15 digits',
  });

export const deliveryDetailsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name cannot exceed 80 characters'),
  phone: phoneSchema,
  address: z
    .string()
    .trim()
    .min(10, 'Address must be at least 10 characters')
    .max(300, 'Address cannot exceed 300 characters'),
  city: z.string().trim().max(80).optional(),
  postalCode: z.string().trim().max(12).optional(),
  instructions: z.string().trim().max(200).optional(),
});

export const orderItemInputSchema = z.object({
  menuItemId: objectIdSchema,
  quantity: z.coerce
    .number({ invalid_type_error: 'Quantity must be a number' })
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(20, 'Quantity cannot exceed 20 per item'),
});

export const createOrderSchema = z.object({
  items: z
    .array(orderItemInputSchema)
    .min(1, 'Your cart is empty — add at least one item')
    .max(50, 'An order cannot contain more than 50 distinct items')
    // Two lines for the same dish is almost always a client bug; rejecting it
    // keeps the server from having to guess whether to sum or overwrite.
    .refine(
      (items) => new Set(items.map((item) => item.menuItemId)).size === items.length,
      { message: 'Duplicate menu items — merge them into a single line with a higher quantity' }
    ),
  delivery: deliveryDetailsSchema,
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES, {
    errorMap: () => ({ message: `Status must be one of: ${ORDER_STATUSES.join(', ')}` }),
  }),
  note: z.string().trim().max(200).optional(),
});

export const cancelOrderSchema = z.object({
  reason: z.string().trim().min(3, 'Reason is too short').max(200).optional(),
});

export const updateOrderSchema = z
  .object({
    items: createOrderSchema.shape.items.optional(),
    delivery: deliveryDetailsSchema.partial().optional(),
  })
  .refine((value) => value.items !== undefined || value.delivery !== undefined, {
    message: 'Provide at least one of "items" or "delivery" to update',
  });

export const orderIdParamSchema = z.object({ id: objectIdSchema });

export const listOrdersQuerySchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const listMenuQuerySchema = z.object({
  category: z.string().trim().toLowerCase().max(40).optional(),
  search: z.string().trim().max(80).optional(),
  vegetarian: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => (value === undefined ? undefined : value === 'true')),
  includeUnavailable: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const menuIdParamSchema = z.object({ id: objectIdSchema });
