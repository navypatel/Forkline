import 'dotenv/config';
import { z } from 'zod';

/**
 * Environment parsing happens once, at boot, through a schema.
 *
 * Rationale: a mistyped env var should crash the process immediately with a
 * readable message, not surface hours later as `NaN` in a price calculation.
 */

/** `z.coerce.boolean()` is unusable here — Boolean('false') is `true`. */
const boolish = (defaultValue) =>
  z
    .enum(['true', 'false', '1', '0'])
    .default(defaultValue)
    .transform((value) => value === 'true' || value === '1');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().max(65535).default(4000),

  MONGO_URI: z
    .string()
    .min(1)
    .default('mongodb://127.0.0.1:27017/food_order_management'),

  CLIENT_ORIGINS: z.string().default('http://localhost:5173,http://127.0.0.1:5173'),

  // Money is handled in minor units (integers) end to end. See utils/money.js.
  CURRENCY: z.string().length(3).default('INR'),
  DELIVERY_FEE_MINOR: z.coerce.number().int().nonnegative().default(4900),
  FREE_DELIVERY_THRESHOLD_MINOR: z.coerce.number().int().nonnegative().default(59900),
  TAX_RATE: z.coerce.number().min(0).max(1).default(0.05),

  ORDER_SIMULATION_ENABLED: boolish('true'),
  ORDER_STEP_PREPARING_MS: z.coerce.number().int().positive().default(8000),
  ORDER_STEP_OUT_FOR_DELIVERY_MS: z.coerce.number().int().positive().default(12000),
  ORDER_STEP_DELIVERED_MS: z.coerce.number().int().positive().default(15000),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(200),
  ORDER_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(15),

  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).default('info'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid environment configuration:\n${details}`);
}

export const env = Object.freeze({
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  clientOrigins: parsed.data.CLIENT_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
});

export default env;
