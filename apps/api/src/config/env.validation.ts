import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().positive().default(4000),
  PORT: z.coerce.number().int().positive().default(4000),
  API_HOST: z.string().default('0.0.0.0'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  LOG_LEVEL: z.string().default('info'),
  PAYMENT_PROVIDER_MODE: z.enum(['sandbox', 'payu', 'disabled']).default('sandbox'),
  PAYU_ENV: z.enum(['test', 'production']).default('test'),
  PAYU_MERCHANT_KEY: z.string().min(1).optional(),
  PAYU_MERCHANT_SALT: z.string().min(1).optional(),
  PAYU_PAYMENT_URL: z.string().url().optional(),
  PAYU_VERIFY_PAYMENT_URL: z.string().url().optional(),
  PAYU_SUCCESS_URL: z.string().url().optional(),
  PAYU_FAILURE_URL: z.string().url().optional(),
  PAYU_WEBHOOK_URL: z.string().url().optional(),
  PAYMENT_WEBHOOK_SECRET: z.string().min(32).optional(),
  ORDER_ACCESS_SECRET: z.string().min(32).optional(),
  PUBLIC_APP_URL: z.string().url().optional(),
  OUTBOX_POLL_INTERVAL_MS: z.coerce.number().int().min(500).max(60000).default(3000),
  PAYMENT_GRACE_PERIOD_DAYS: z.coerce.number().int().min(0).max(30).default(7),
  EMAIL_PROVIDER_URL: z.string().url().optional(),
  EMAIL_PROVIDER_API_KEY: z.string().min(1).optional(),
  DOCUMENT_STORAGE_DIR: z.string().min(1).optional(),
  DOCUMENT_STORAGE_ENCRYPTION_KEY: z.string().regex(/^[a-fA-F0-9]{64}$/, 'must be 64 hex characters').optional(),
  DOCUMENT_MAX_FILE_SIZE_MB: z.coerce.number().int().min(1).max(50).default(5),
}).superRefine((env, context) => {
  if (env.NODE_ENV === 'production' && !env.DOCUMENT_STORAGE_ENCRYPTION_KEY) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['DOCUMENT_STORAGE_ENCRYPTION_KEY'], message: 'is required in production for encrypted private document storage' });
  }
  if (env.PAYMENT_PROVIDER_MODE === 'payu') {
    for (const field of ['PAYU_MERCHANT_KEY', 'PAYU_MERCHANT_SALT', 'PAYU_SUCCESS_URL', 'PAYU_FAILURE_URL', 'PUBLIC_APP_URL'] as const) {
      if (!env[field]) context.addIssue({ code: z.ZodIssueCode.custom, path: [field], message: 'is required when PAYMENT_PROVIDER_MODE=payu' });
    }
  }
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(env: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  return result.data;
}
