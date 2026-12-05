import { validateEnv } from './env.validation';

const productionEnv = {
  NODE_ENV: 'production',
  DEPLOYMENT_ENV: 'production',
  PAYMENT_PROVIDER_MODE: 'disabled',
  DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
  JWT_SECRET: 'test-only-secret-value-with-at-least-32-chars',
  FILE_STORAGE_ENCRYPTION_KEY: 'a'.repeat(64),
  CORS_ORIGIN: 'https://app.example.invalid',
  AUTH_COOKIE_SAME_SITE: 'lax',
  EMAIL_PROVIDER_API_KEY: 'test-only-provider-key',
  EMAIL_FROM: 'People Pilot <no-reply@example.invalid>',
};

describe('production environment security configuration', () => {
  it('treats blank optional settings in copied env templates as unset', () => {
    expect(() => validateEnv({
      NODE_ENV: 'development',
      DATABASE_URL: productionEnv.DATABASE_URL,
      JWT_SECRET: productionEnv.JWT_SECRET,
      AUTH_COOKIE_SAME_SITE: '',
      FILE_STORAGE_ENCRYPTION_KEY: '',
      EMAIL_PROVIDER_API_KEY: '',
      EMAIL_FROM: '',
      PAYU_MERCHANT_KEY: '',
      PAYU_MERCHANT_SALT: '',
      AI_PROVIDER_URL: '',
      AI_PROVIDER_API_KEY: '',
      AI_PROVIDER_MODEL: '',
    })).not.toThrow();
  });

  it('requires an explicit deployment stage and payment mode in production', () => {
    expect(() => validateEnv({ ...productionEnv, DEPLOYMENT_ENV: undefined })).toThrow('DEPLOYMENT_ENV: must explicitly identify staging or production');
    expect(() => validateEnv({ ...productionEnv, PAYMENT_PROVIDER_MODE: undefined })).toThrow('PAYMENT_PROVIDER_MODE: must be explicitly set to payu or disabled');
    expect(() => validateEnv({ ...productionEnv, PAYMENT_PROVIDER_MODE: 'sandbox' })).toThrow('sandbox mode is not allowed');
  });

  it('requires live PayU in production and test PayU in staging', () => {
    const livePayu = { ...productionEnv, PAYMENT_PROVIDER_MODE: 'payu', PAYU_ENV: 'test', PAYU_MERCHANT_KEY: 'key', PAYU_MERCHANT_SALT: 'salt', PAYU_SUCCESS_URL: 'https://api.example.invalid/return', PAYU_FAILURE_URL: 'https://api.example.invalid/return', PUBLIC_APP_URL: 'https://app.example.invalid' };
    expect(() => validateEnv(livePayu)).toThrow('PAYU_ENV: must be explicitly set to production for live PayU');
    expect(() => validateEnv({ ...livePayu, DEPLOYMENT_ENV: 'staging', PAYU_ENV: 'production' })).toThrow('PAYU_ENV: must be test for PayU in the staging deployment');
    expect(() => validateEnv({ ...livePayu, PAYU_ENV: 'production' })).not.toThrow();
    expect(() => validateEnv({ ...livePayu, DEPLOYMENT_ENV: 'staging' })).not.toThrow();
  });

  it('requires a complete email provider configuration in production', () => {
    expect(() => validateEnv({ ...productionEnv, EMAIL_PROVIDER_API_KEY: undefined })).toThrow('EMAIL_PROVIDER_API_KEY and EMAIL_FROM are required in production for Resend email delivery');
    expect(() => validateEnv({ ...productionEnv, EMAIL_FROM: undefined })).toThrow('EMAIL_PROVIDER_API_KEY and EMAIL_FROM are required in production for Resend email delivery');
  });

  it('rejects a production PayU environment outside production', () => {
    expect(() => validateEnv({
      NODE_ENV: 'development',
      DATABASE_URL: productionEnv.DATABASE_URL,
      JWT_SECRET: productionEnv.JWT_SECRET,
      PAYU_ENV: 'production',
    })).toThrow('production PayU endpoints can only be used when NODE_ENV=production');
  });

  it('requires complete server-side PayU credentials and callback configuration when PayU mode is enabled', () => {
    const validPayuTest = {
      NODE_ENV: 'development',
      DATABASE_URL: productionEnv.DATABASE_URL,
      JWT_SECRET: productionEnv.JWT_SECRET,
      PAYMENT_PROVIDER_MODE: 'payu',
      PAYU_ENV: 'test',
      PAYU_MERCHANT_KEY: 'test-merchant-key',
      PAYU_MERCHANT_SALT: 'test-only-merchant-salt',
      PAYU_SUCCESS_URL: 'https://api.example.invalid/api/v1/payments/payu/return',
      PAYU_FAILURE_URL: 'https://api.example.invalid/api/v1/payments/payu/return',
      PUBLIC_APP_URL: 'https://app.example.invalid',
    };
    expect(() => validateEnv(validPayuTest)).not.toThrow();
    expect(() => validateEnv({ ...validPayuTest, PAYU_MERCHANT_KEY: undefined })).toThrow('PAYU_MERCHANT_KEY: is required when PAYMENT_PROVIDER_MODE=payu');
    expect(() => validateEnv({ ...validPayuTest, PAYU_MERCHANT_SALT: undefined })).toThrow('PAYU_MERCHANT_SALT: is required when PAYMENT_PROVIDER_MODE=payu');
    expect(() => validateEnv({ ...validPayuTest, PAYU_SUCCESS_URL: undefined })).toThrow('PAYU_SUCCESS_URL: is required when PAYMENT_PROVIDER_MODE=payu');
    expect(() => validateEnv({ ...validPayuTest, PAYU_FAILURE_URL: undefined })).toThrow('PAYU_FAILURE_URL: is required when PAYMENT_PROVIDER_MODE=payu');
    expect(() => validateEnv({ ...validPayuTest, PUBLIC_APP_URL: undefined })).toThrow('PUBLIC_APP_URL: is required when PAYMENT_PROVIDER_MODE=payu');
  });

  it('rejects partial email provider configuration', () => {
    expect(() => validateEnv({
      NODE_ENV: 'development',
      DATABASE_URL: productionEnv.DATABASE_URL,
      JWT_SECRET: productionEnv.JWT_SECRET,
      EMAIL_FROM: 'People Pilot <no-reply@example.invalid>',
    })).toThrow('EMAIL_PROVIDER_API_KEY: must be configured together');
  });

  it('rejects sender values with header injection newlines', () => {
    expect(() => validateEnv({ ...productionEnv, EMAIL_FROM: `People Pilot <sender@example.invalid>${String.fromCharCode(13, 10)}Bcc: attacker@example.invalid` })).toThrow('EMAIL_FROM: must not contain line breaks');
  });

  it('requires an explicitly configured production CORS allowlist', () => {
    const withoutCors = { ...productionEnv };
    delete withoutCors.CORS_ORIGIN;
    expect(() => validateEnv(withoutCors)).toThrow('CORS_ORIGIN must explicitly list trusted production frontend origins');
  });

  it('requires an explicit cookie SameSite policy', () => {
    const withoutSameSite = { ...productionEnv };
    delete withoutSameSite.AUTH_COOKIE_SAME_SITE;
    expect(() => validateEnv(withoutSameSite)).toThrow('AUTH_COOKIE_SAME_SITE must be explicitly set');
  });

  it.each([
    'http://app.example.invalid',
    'https://app.example.invalid/path',
    '*',
  ])('rejects non-exact production origin %s', (origin) => {
    expect(() => validateEnv({ ...productionEnv, CORS_ORIGIN: origin })).toThrow('production CORS_ORIGIN values must be exact HTTPS origins');
  });

  it('accepts explicit HTTPS origins and a supported cookie policy', () => {
    const config = validateEnv({ ...productionEnv, CORS_ORIGIN: 'https://app.example.invalid,https://admin.example.invalid', AUTH_COOKIE_SAME_SITE: 'none' });
    expect(config.CORS_ORIGIN).toBe('https://app.example.invalid,https://admin.example.invalid');
    expect(config.AUTH_COOKIE_SAME_SITE).toBe('none');
  });

  it('requires a shared encryption key for file data in production', () => {
    expect(() => validateEnv({ ...productionEnv, FILE_STORAGE_ENCRYPTION_KEY: '' })).toThrow('FILE_STORAGE_ENCRYPTION_KEY');
  });

  it.each(['PUBLIC_APP_URL', 'PAYU_SUCCESS_URL', 'PAYU_FAILURE_URL'] as const)(
    'requires %s to use HTTPS in production',
    (field) => {
      expect(() => validateEnv({ ...productionEnv, [field]: 'http://provider.example.invalid/path' })).toThrow(`${field} must use HTTPS`);
    },
  );

});
