import { z } from 'zod';

const optional = <T extends z.ZodType>(schema: T) => z.preprocess(
  (value) => typeof value === 'string' && value.trim() === '' ? undefined : value,
  schema.optional(),
);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DEPLOYMENT_ENV: optional(z.enum(['staging', 'production'])),
  API_PORT: z.coerce.number().int().positive().default(4000),
  PORT: z.coerce.number().int().positive().default(4000),
  API_HOST: z.string().default('0.0.0.0'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  AUTH_COOKIE_SAME_SITE: optional(z.enum(['lax', 'strict', 'none'])),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  LOG_LEVEL: z.string().default('info'),
  PAYMENT_PROVIDER_MODE: z.enum(['sandbox', 'payu', 'disabled']).default('sandbox'),
  PAYU_ENV: z.enum(['test', 'production']).default('test'),
  PAYU_MERCHANT_KEY: optional(z.string().min(1)),
  PAYU_MERCHANT_SALT: optional(z.string().min(1)),
  PAYU_PAYMENT_URL: optional(z.string().url()),
  PAYU_VERIFY_PAYMENT_URL: optional(z.string().url()),
  PAYU_SUCCESS_URL: optional(z.string().url()),
  PAYU_FAILURE_URL: optional(z.string().url()),
  PAYU_WEBHOOK_URL: optional(z.string().url()),
  PAYMENT_WEBHOOK_SECRET: optional(z.string().min(32)),
  ORDER_ACCESS_SECRET: optional(z.string().min(32)),
  PUBLIC_APP_URL: optional(z.string().url()),
  OUTBOX_POLL_INTERVAL_MS: z.coerce.number().int().min(500).max(60000).default(3000),
  PAYMENT_GRACE_PERIOD_DAYS: z.coerce.number().int().min(0).max(30).default(7),
  EMAIL_PROVIDER_API_KEY: optional(z.string().min(1)),
  EMAIL_FROM: optional(z.string().min(3).max(254).refine((value) => !/[\r\n]/.test(value), 'must not contain line breaks')),
  FILE_STORAGE_ENCRYPTION_KEY: optional(z.string().regex(/^[a-fA-F0-9]{64}$/, 'must be 64 hex characters')),
  DOCUMENT_MAX_FILE_SIZE_MB: z.coerce.number().int().min(1).max(50).default(5),
  AI_PROVIDER_URL: optional(z.string().url()),
  AI_PROVIDER_API_KEY: optional(z.string().min(1)),
  AI_PROVIDER_MODEL: optional(z.string().min(1)),
}).superRefine((env, context) => {
  const hasEmailProviderKey = Boolean(env.EMAIL_PROVIDER_API_KEY);
  const hasEmailFrom = Boolean(env.EMAIL_FROM);
  const emailSettingsCount = Number(hasEmailProviderKey) + Number(hasEmailFrom);
  if (emailSettingsCount === 1) {
    const missingField = !hasEmailProviderKey ? 'EMAIL_PROVIDER_API_KEY' : 'EMAIL_FROM';
    context.addIssue({ code: z.ZodIssueCode.custom, path: [missingField], message: 'must be configured together with the other Resend setting' });
  }
  if (env.NODE_ENV === 'production' && (!hasEmailProviderKey || !hasEmailFrom)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['EMAIL_PROVIDER_API_KEY'], message: 'EMAIL_PROVIDER_API_KEY and EMAIL_FROM are required in production for Resend email delivery' });
  }
  if (env.PAYU_ENV === 'production' && env.NODE_ENV !== 'production') {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['PAYU_ENV'], message: 'production PayU endpoints can only be used when NODE_ENV=production' });
  }
  if (env.DEPLOYMENT_ENV && env.NODE_ENV !== 'production') {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['DEPLOYMENT_ENV'], message: 'DEPLOYMENT_ENV can only be set when NODE_ENV=production' });
  }
  if (env.NODE_ENV === 'production') {
    if (!env.DEPLOYMENT_ENV) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['DEPLOYMENT_ENV'], message: 'must explicitly identify staging or production when NODE_ENV=production' });
    }
    if (!env.PAYMENT_PROVIDER_MODE || env.PAYMENT_PROVIDER_MODE === 'sandbox') {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['PAYMENT_PROVIDER_MODE'], message: 'must be explicitly set to payu or disabled in production; sandbox mode is not allowed' });
    }
    if (env.DEPLOYMENT_ENV === 'production' && env.PAYMENT_PROVIDER_MODE === 'payu' && env.PAYU_ENV !== 'production') {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['PAYU_ENV'], message: 'must be explicitly set to production for live PayU in the production deployment' });
    }
    if (env.DEPLOYMENT_ENV === 'staging' && env.PAYMENT_PROVIDER_MODE === 'payu' && env.PAYU_ENV !== 'test') {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['PAYU_ENV'], message: 'must be test for PayU in the staging deployment' });
    }
  }
  if (env.NODE_ENV === 'production') {
    if (!env.FILE_STORAGE_ENCRYPTION_KEY) context.addIssue({ code: z.ZodIssueCode.custom, path: ['FILE_STORAGE_ENCRYPTION_KEY'], message: 'is required in production for encrypted file data in PostgreSQL' });
  }
  if (env.PAYMENT_PROVIDER_MODE === 'payu') {
    for (const field of ['PAYU_MERCHANT_KEY', 'PAYU_MERCHANT_SALT', 'PAYU_SUCCESS_URL', 'PAYU_FAILURE_URL', 'PUBLIC_APP_URL'] as const) {
      if (!env[field]) context.addIssue({ code: z.ZodIssueCode.custom, path: [field], message: 'is required when PAYMENT_PROVIDER_MODE=payu' });
    }
  }
  const aiFields = [env.AI_PROVIDER_URL, env.AI_PROVIDER_API_KEY, env.AI_PROVIDER_MODEL].filter(Boolean).length;
  if (aiFields !== 0 && aiFields !== 3) context.addIssue({ code: z.ZodIssueCode.custom, path: ['AI_PROVIDER_URL'], message: 'AI_PROVIDER_URL, AI_PROVIDER_API_KEY, and AI_PROVIDER_MODEL must be configured together' });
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
  if (result.data.NODE_ENV === 'production') {
    if (!env.CORS_ORIGIN?.trim()) {
      throw new Error('Invalid environment configuration: CORS_ORIGIN must explicitly list trusted production frontend origins');
    }
    if (!env.AUTH_COOKIE_SAME_SITE) {
      throw new Error('Invalid environment configuration: AUTH_COOKIE_SAME_SITE must be explicitly set to lax, strict, or none in production');
    }
    const origins = result.data.CORS_ORIGIN.split(',').map((origin) => origin.trim());
    if (origins.some((origin) => {
      try {
        const parsed = new URL(origin);
        return parsed.protocol !== 'https:' || parsed.origin !== origin || parsed.username !== '' || parsed.password !== '';
      } catch {
        return true;
      }
    })) {
      throw new Error('Invalid environment configuration: production CORS_ORIGIN values must be exact HTTPS origins without paths or wildcards');
    }
    for (const field of ['PUBLIC_APP_URL', 'PAYU_SUCCESS_URL', 'PAYU_FAILURE_URL'] as const) {
      const value = result.data[field];
      if (!value) continue;
      try {
        const parsed = new URL(value);
        if (parsed.protocol !== 'https:' || parsed.username !== '' || parsed.password !== '') throw new Error();
      } catch {
        throw new Error(`Invalid environment configuration: ${field} must use HTTPS and must not contain embedded credentials in production`);
      }
    }
  }
  return result.data;
}
