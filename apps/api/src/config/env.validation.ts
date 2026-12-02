import { z } from 'zod';
import { isAbsolute } from 'node:path';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DEPLOYMENT_ENV: z.enum(['staging', 'production']).optional(),
  API_PORT: z.coerce.number().int().positive().default(4000),
  PORT: z.coerce.number().int().positive().default(4000),
  API_HOST: z.string().default('0.0.0.0'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  AUTH_COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).optional(),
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
  ATTENDANCE_STORAGE_DIR: z.string().min(1).optional(),
  ATTENDANCE_STORAGE_ENCRYPTION_KEY: z.string().regex(/^[a-fA-F0-9]{64}$/, 'must be 64 hex characters').optional(),
  DOCUMENT_MAX_FILE_SIZE_MB: z.coerce.number().int().min(1).max(50).default(5),
  AI_PROVIDER_URL: z.string().url().optional(),
  AI_PROVIDER_API_KEY: z.string().min(1).optional(),
  AI_PROVIDER_MODEL: z.string().min(1).optional(),
}).superRefine((env, context) => {
  const hasEmailProviderUrl = Boolean(env.EMAIL_PROVIDER_URL);
  const hasEmailProviderKey = Boolean(env.EMAIL_PROVIDER_API_KEY);
  if (hasEmailProviderUrl !== hasEmailProviderKey) {
    const missingField = hasEmailProviderUrl ? 'EMAIL_PROVIDER_API_KEY' : 'EMAIL_PROVIDER_URL';
    context.addIssue({ code: z.ZodIssueCode.custom, path: [missingField], message: 'must be configured together with the other email provider setting' });
  }
  if (env.NODE_ENV === 'production' && (!hasEmailProviderUrl || !hasEmailProviderKey)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['EMAIL_PROVIDER_URL'], message: 'EMAIL_PROVIDER_URL and EMAIL_PROVIDER_API_KEY are required in production for email delivery' });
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
  if (env.NODE_ENV === 'production' && !env.DOCUMENT_STORAGE_ENCRYPTION_KEY) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['DOCUMENT_STORAGE_ENCRYPTION_KEY'], message: 'is required in production for encrypted private document storage' });
  }
  if (env.NODE_ENV === 'production') {
    if (!env.ATTENDANCE_STORAGE_ENCRYPTION_KEY) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['ATTENDANCE_STORAGE_ENCRYPTION_KEY'], message: 'is required in production for encrypted private attendance evidence' });
    }
    for (const field of ['DOCUMENT_STORAGE_DIR', 'ATTENDANCE_STORAGE_DIR'] as const) {
      if (!env[field]) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: [field], message: 'is required in production and must point to a private durable storage mount' });
      } else if (!isAbsolute(env[field])) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: [field], message: 'must be an absolute path to a private durable storage mount in production' });
      }
    }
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
    for (const field of ['PUBLIC_APP_URL', 'EMAIL_PROVIDER_URL', 'PAYU_SUCCESS_URL', 'PAYU_FAILURE_URL'] as const) {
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
