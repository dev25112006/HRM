import { UnauthorizedException, BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { CommerceOrderStatus, OutboxStatus, Prisma } from '@prisma/client';
import { createHash, createHmac } from 'node:crypto';
import { CommerceService } from './commerce.service';

describe('CommerceService payment webhook', () => {
  const secret = 'test-webhook-secret-value-at-least-thirty-two';
  let prisma: any;
  let service: CommerceService;
  const originalSecret = process.env.PAYMENT_WEBHOOK_SECRET;
  const originalOrderSecret = process.env.ORDER_ACCESS_SECRET;
  const originalProviderMode = process.env.PAYMENT_PROVIDER_MODE;

  beforeEach(() => {
    process.env.PAYMENT_WEBHOOK_SECRET = secret;
    process.env.ORDER_ACCESS_SECRET = secret;
    prisma = { commercePayment: { findUnique: jest.fn() }, commerceOrder: { findUnique: jest.fn() }, commerceOutbox: { findUnique: jest.fn(), update: jest.fn() }, subscriptionPlan: { findFirst: jest.fn() }, user: { findUnique: jest.fn() }, commerceCustomer: { upsert: jest.fn() }, $transaction: jest.fn(), $queryRaw: jest.fn().mockResolvedValue([]) };
    service = new CommerceService(prisma, {} as never);
  });

  afterAll(() => {
    if (originalSecret === undefined) delete process.env.PAYMENT_WEBHOOK_SECRET; else process.env.PAYMENT_WEBHOOK_SECRET = originalSecret;
    if (originalOrderSecret === undefined) delete process.env.ORDER_ACCESS_SECRET; else process.env.ORDER_ACCESS_SECRET = originalOrderSecret;
    if (originalProviderMode === undefined) delete process.env.PAYMENT_PROVIDER_MODE; else process.env.PAYMENT_PROVIDER_MODE = originalProviderMode;
  });

  function signed(event: Record<string, unknown>, at = Math.floor(Date.now() / 1000)) {
    const body = Buffer.from(JSON.stringify(event));
    const timestamp = String(at);
    const signature = createHmac('sha256', secret).update(timestamp).update('.').update(body).digest('hex');
    return { body, timestamp, signature };
  }

  const event = { eventId: 'evt-1', paymentId: 'sandbox-pay-1', orderId: 'order-1', status: 'SUCCEEDED', amountMinor: 12500, currency: 'INR' };

  describe('subscription checkout authorization', () => {
    const input = { planKey: 'professional', priceId: 'price-1', interval: 'MONTHLY' as const, action: 'SUBSCRIBE' as const };

    it.each(['hr_manager', 'employee'])(
      'rejects %s even if the token contains the billing permission',
      async (role) => {
        await expect(service.createSubscriptionCheckoutSession(
          { sub: 'user-1', email: 'user@example.test', orgId: 'org-1', role, permissions: ['subscriptions.billing.manage'] },
          input,
          'idempotency-key-1',
        )).rejects.toBeInstanceOf(ForbiddenException);
        expect(prisma.organization).toBeUndefined();
        expect(prisma.$transaction).not.toHaveBeenCalled();
      },
    );

    it('rejects an organization admin without the billing permission', async () => {
      await expect(service.createSubscriptionCheckoutSession(
        { sub: 'user-1', email: 'admin@example.test', orgId: 'org-1', role: 'org_admin', permissions: [] },
        input,
        'idempotency-key-1',
      )).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects a request without an organization, preserving tenant ownership enforcement', async () => {
      await expect(service.createSubscriptionCheckoutSession(
        { sub: 'user-1', email: 'admin@example.test', orgId: null, role: 'org_admin', permissions: ['subscriptions.billing.manage'] },
        input,
        'idempotency-key-1',
      )).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects a price ID whose billing interval differs from the selected interval', async () => {
      const keys = ['PAYMENT_PROVIDER_MODE', 'PAYU_ENV', 'PAYU_MERCHANT_KEY', 'PAYU_MERCHANT_SALT', 'PAYU_SUCCESS_URL', 'PAYU_FAILURE_URL'];
      const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
      Object.assign(process.env, { PAYMENT_PROVIDER_MODE: 'payu', PAYU_ENV: 'test', PAYU_MERCHANT_KEY: 'merchant-test', PAYU_MERCHANT_SALT: 'merchant-salt', PAYU_SUCCESS_URL: 'https://app.example.test/return', PAYU_FAILURE_URL: 'https://app.example.test/failure' });
      prisma.organization = { findFirst: jest.fn().mockResolvedValue({ id: 'org-1', status: 'ACTIVE' }) };
      prisma.tenantSubscription = { findUnique: jest.fn().mockResolvedValue(null) };
      prisma.user.findUnique.mockResolvedValue({ firstName: 'Admin', lastName: 'User', email: 'admin@example.test' });
      prisma.subscriptionPlan.findFirst.mockResolvedValue({ id: 'plan-1', key: 'professional', name: 'Professional', tierRank: 1, entitlements: {}, product: { id: 'product-1', slug: 'hrm' } });
      prisma.planPrice = { findFirst: jest.fn().mockResolvedValue({ id: 'price-1', amountMinor: 2966600, currency: 'INR', billingInterval: 'YEARLY' }) };
      try {
        await expect(service.createSubscriptionCheckoutSession(
          { sub: 'user-1', email: 'admin@example.test', orgId: 'org-1', role: 'org_admin', permissions: ['subscriptions.billing.manage'] },
          input,
          'interval-validation-01',
        )).rejects.toThrow('SELECTED_PRICE_INTERVAL_MISMATCH');
      } finally {
        keys.forEach((key) => previous[key] === undefined ? delete process.env[key] : process.env[key] = previous[key]);
      }
    });
  });

  describe('monthly and yearly plan price versions', () => {
    const validInput = { amountMinor: 149900, currency: 'INR', interval: 'MONTHLY' as const };
    const transaction = () => ({
      subscriptionPlan: { findUnique: jest.fn().mockResolvedValue({ id: 'plan-1', key: 'professional', product: { slug: 'hrm' } }) },
      planPrice: { findMany: jest.fn().mockResolvedValue([{ version: 3 }]), updateMany: jest.fn().mockResolvedValue({ count: 1 }), create: jest.fn().mockResolvedValue({ id: 'price-4', planId: 'plan-1', amountMinor: 149900, currency: 'INR', billingInterval: 'MONTHLY', version: 4 }), },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    });

    it('creates the next immutable monthly INR version and deactivates the prior active version atomically', async () => {
      const tx = transaction();
      prisma.$transaction.mockImplementation((callback: (arg: typeof tx) => unknown) => callback(tx));
      await expect(service.createPrice('plan-1', validInput, 'platform-admin')).resolves.toMatchObject({ id: 'price-4', version: 4 });
      expect(tx.planPrice.updateMany).toHaveBeenCalledWith({ where: { planId: 'plan-1', currency: 'INR', billingInterval: 'MONTHLY', isActive: true }, data: { isActive: false } });
      expect(tx.planPrice.create).toHaveBeenCalledWith({ data: { planId: 'plan-1', amountMinor: 149900, currency: 'INR', billingInterval: 'MONTHLY', version: 4 } });
    });

    it('activates a plan only after confirming an active monthly INR price and valid entitlements', async () => {
      const entitlements = { maxUsers: 100, perUserMonthlyFeeMinor: 0, modules: ['dashboard', 'employees'] };
      prisma.subscriptionPlan = {
        findUnique: jest.fn().mockResolvedValue({
          id: 'plan-1', key: 'professional', name: 'Professional', description: null,
          tierRank: 1, isActive: false, entitlements, product: { slug: 'hrm' },
        }),
        update: jest.fn().mockResolvedValue({
          id: 'plan-1', key: 'professional', name: 'Professional', description: null,
          tierRank: 1, isActive: true, entitlements,
        }),
      };
      prisma.planPrice = { count: jest.fn().mockResolvedValue(1) };
      prisma.auditLog = { create: jest.fn().mockResolvedValue({}) };

      await expect(service.updatePlan('plan-1', { isActive: true }, 'platform-admin')).resolves.toMatchObject({ isActive: true });
      expect(prisma.planPrice.count).toHaveBeenCalledWith({ where: { planId: 'plan-1', isActive: true, amountMinor: { gt: 0 }, currency: 'INR', billingInterval: 'MONTHLY' } });
      expect(prisma.subscriptionPlan.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'plan-1' }, data: expect.objectContaining({ isActive: true }) }));
    });

    it.each([
      [{ ...validInput, amountMinor: 0 }],
      [{ ...validInput, amountMinor: 1.5 }],
      [{ ...validInput, currency: 'USD' }],
    ])('rejects an invalid plan price before starting a database transaction', async (input) => {
      await expect(service.createPrice('plan-1', input, 'platform-admin')).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('creates an immutable yearly INR price version', async () => {
      const tx = transaction();
      tx.planPrice.create.mockResolvedValue({ id: 'yearly-price', planId: 'plan-1', amountMinor: 2966600, currency: 'INR', billingInterval: 'YEARLY', version: 4 });
      prisma.$transaction.mockImplementation((callback: (arg: typeof tx) => unknown) => callback(tx));
      await expect(service.createPrice('plan-1', { amountMinor: 2966600, currency: 'INR', interval: 'YEARLY' }, 'platform-admin')).resolves.toMatchObject({ billingInterval: 'YEARLY', amountMinor: 2966600 });
      expect(tx.planPrice.updateMany).toHaveBeenCalledWith({ where: { planId: 'plan-1', currency: 'INR', billingInterval: 'YEARLY', isActive: true }, data: { isActive: false } });
    });

    it('returns a conflict if a concurrent request collides with the next unique price version', async () => {
      const tx = transaction();
      tx.planPrice.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('unique conflict', { code: 'P2002', clientVersion: 'test' }));
      prisma.$transaction.mockImplementation(async (callback: (arg: typeof tx) => unknown) => callback(tx));
      await expect(service.createPrice('plan-1', validInput, 'platform-admin')).rejects.toBeInstanceOf(ConflictException);
    });
  });

  it('rejects a forged signature before querying payment records', async () => {
    const request = signed(event);
    await expect(service.processWebhook('sandbox', request.body, request.timestamp, '0'.repeat(64))).rejects.toThrow(UnauthorizedException);
    expect(prisma.commercePayment.findUnique).not.toHaveBeenCalled();
  });

  it('tracks a welcome email accepted by the configured provider without returning credentials', async () => {
    const oldKey = process.env.EMAIL_PROVIDER_API_KEY;
    const oldFrom = process.env.EMAIL_FROM;
    process.env.EMAIL_PROVIDER_API_KEY = 'test-key';
    process.env.EMAIL_FROM = 'People Pilot <no-reply@example.test>';
    prisma.commerceOrder.findUnique.mockResolvedValue({ id: 'order-1', status: CommerceOrderStatus.COMPLETED, payments: [{ status: 'SUCCEEDED', verifiedAt: new Date() }] });
    prisma.commerceEmailAttempt = { create: jest.fn() };
    prisma.auditLog = { create: jest.fn() };
    const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true } as Response);
    try {
      const result = await service.sendProvisioningWelcomeEmail({ orderId: 'order-1', organizationId: 'org-1', adminUserId: 'admin-1', actorId: 'platform-1', organizationName: 'Acme', loginEmail: 'admin@acme.test', temporaryPassword: 'secret-temporary-value' });
      expect(result).toEqual({ status: 'SENT', sent: true });
      expect(fetch).toHaveBeenCalledWith('https://api.resend.com/emails', expect.objectContaining({ method: 'POST' }));
      expect(JSON.parse(String(fetch.mock.calls[0][1]?.body)).from).toBe('People Pilot <no-reply@example.test>');
      expect(JSON.stringify(result)).not.toContain('secret-temporary-value');
      expect(JSON.stringify(prisma.auditLog.create.mock.calls)).not.toContain('secret-temporary-value');
      expect(JSON.stringify(prisma.commerceEmailAttempt.create.mock.calls)).not.toContain('secret-temporary-value');
    } finally {
      fetch.mockRestore();
      if (oldKey === undefined) delete process.env.EMAIL_PROVIDER_API_KEY; else process.env.EMAIL_PROVIDER_API_KEY = oldKey;
      if (oldFrom === undefined) delete process.env.EMAIL_FROM; else process.env.EMAIL_FROM = oldFrom;
    }
  });

  it('records a failed welcome email while retaining account provisioning', async () => {
    const oldKey = process.env.EMAIL_PROVIDER_API_KEY;
    const oldFrom = process.env.EMAIL_FROM;
    process.env.EMAIL_PROVIDER_API_KEY = 'test-key';
    process.env.EMAIL_FROM = 'People Pilot <no-reply@example.test>';
    prisma.commerceOrder.findUnique.mockResolvedValue({ id: 'order-1', status: CommerceOrderStatus.COMPLETED, payments: [{ status: 'SUCCEEDED', verifiedAt: new Date() }] });
    prisma.commerceEmailAttempt = { create: jest.fn() };
    prisma.auditLog = { create: jest.fn() };
    const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false } as Response);
    try {
      const result = await service.sendProvisioningWelcomeEmail({ orderId: 'order-1', organizationId: 'org-1', adminUserId: 'admin-1', actorId: 'platform-1', organizationName: 'Acme', loginEmail: 'admin@acme.test', temporaryPassword: 'secret-temporary-value' });
      expect(result).toEqual({ status: 'FAILED', sent: false });
      expect(prisma.commerceEmailAttempt.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ kind: 'MANUAL_WELCOME', status: 'FAILED', lastError: 'EMAIL_DELIVERY_FAILED' }) }));
      expect(JSON.stringify(prisma.auditLog.create.mock.calls)).not.toContain('secret-temporary-value');
    } finally {
      fetch.mockRestore();
      if (oldKey === undefined) delete process.env.EMAIL_PROVIDER_API_KEY; else process.env.EMAIL_PROVIDER_API_KEY = oldKey;
      if (oldFrom === undefined) delete process.env.EMAIL_FROM; else process.env.EMAIL_FROM = oldFrom;
    }
  });

  it('does not send a production welcome email with a localhost fallback URL', async () => {
    const oldKey = process.env.EMAIL_PROVIDER_API_KEY;
    const oldFrom = process.env.EMAIL_FROM;
    const oldAppUrl = process.env.PUBLIC_APP_URL;
    const oldNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    process.env.EMAIL_PROVIDER_API_KEY = 'test-key';
    process.env.EMAIL_FROM = 'People Pilot <no-reply@example.test>';
    delete process.env.PUBLIC_APP_URL;
    prisma.commerceOrder.findUnique.mockResolvedValue({ id: 'order-1', status: CommerceOrderStatus.COMPLETED, payments: [{ status: 'SUCCEEDED', verifiedAt: new Date() }] });
    prisma.commerceEmailAttempt = { create: jest.fn() };
    prisma.auditLog = { create: jest.fn() };
    const fetch = jest.spyOn(globalThis, 'fetch');
    try {
      const result = await service.sendProvisioningWelcomeEmail({ orderId: 'order-1', organizationId: 'org-1', adminUserId: 'admin-1', actorId: 'platform-1', organizationName: 'Acme', loginEmail: 'admin@acme.test', temporaryPassword: 'secret-temporary-value' });
      expect(result).toEqual({ status: 'FAILED', sent: false });
      expect(fetch).not.toHaveBeenCalled();
      expect(prisma.commerceEmailAttempt.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'FAILED', lastError: 'PUBLIC_APP_URL_NOT_CONFIGURED' }) }));
    } finally {
      fetch.mockRestore();
      if (oldKey === undefined) delete process.env.EMAIL_PROVIDER_API_KEY; else process.env.EMAIL_PROVIDER_API_KEY = oldKey;
      if (oldFrom === undefined) delete process.env.EMAIL_FROM; else process.env.EMAIL_FROM = oldFrom;
      if (oldAppUrl === undefined) delete process.env.PUBLIC_APP_URL; else process.env.PUBLIC_APP_URL = oldAppUrl;
      if (oldNodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = oldNodeEnv;
    }
  });

  it('rejects stale signed events', async () => {
    const request = signed(event, Math.floor(Date.now() / 1000) - 301);
    await expect(service.processWebhook('sandbox', request.body, request.timestamp, request.signature)).rejects.toThrow('INVALID_WEBHOOK');
  });

  it('rejects a correctly signed event with the wrong amount', async () => {
    prisma.commercePayment.findUnique.mockResolvedValue({
      id: 'payment-1', provider: 'sandbox', providerPaymentId: event.paymentId,
      orderId: event.orderId, amountMinor: 12500, currency: 'INR',
      order: { id: event.orderId, amountMinor: 12500, currency: 'INR', status: 'PENDING_PAYMENT' },
    });
    const request = signed({ ...event, amountMinor: 1 });
    await expect(service.processWebhook('sandbox', request.body, request.timestamp, request.signature)).rejects.toThrow(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('persists a verified success and outbox event transactionally', async () => {
    prisma.commercePayment.findUnique.mockResolvedValue({
      id: 'payment-1', provider: 'sandbox', providerPaymentId: event.paymentId,
      orderId: event.orderId, amountMinor: 12500, currency: 'INR',
      order: { id: event.orderId, amountMinor: 12500, currency: 'INR', status: 'PENDING_PAYMENT' },
    });
    const tx = {
      paymentWebhookEvent: { create: jest.fn(), update: jest.fn() },
      commercePayment: { update: jest.fn() },
      commerceOrder: { update: jest.fn() },
      commerceOutbox: { createMany: jest.fn() },
    };
    prisma.$transaction.mockImplementation((fn: (value: unknown) => unknown) => fn(tx));
    const request = signed(event);
    await expect(service.processWebhook('sandbox', request.body, request.timestamp, request.signature)).resolves.toEqual({ accepted: true, duplicate: false });
    expect(tx.commerceOrder.update).toHaveBeenCalledWith({ where: { id: event.orderId }, data: { status: 'PAID' } });
    expect(tx.commerceOutbox.createMany).toHaveBeenCalledWith({ data: [{ orderId: event.orderId, eventType: 'PAID_ORDER_PROVISIONING' }], skipDuplicates: true });
  });

  it('records a failed payment without enqueueing tenant provisioning', async () => {
    prisma.commercePayment.findUnique.mockResolvedValue({
      id: 'payment-1', provider: 'sandbox', providerPaymentId: event.paymentId,
      orderId: event.orderId, amountMinor: 12500, currency: 'INR',
      order: { id: event.orderId, amountMinor: 12500, currency: 'INR', status: 'PENDING_PAYMENT' },
    });
    const tx = {
      paymentWebhookEvent: { create: jest.fn(), update: jest.fn() },
      commercePayment: { update: jest.fn() }, commerceOrder: { update: jest.fn() },
      commerceOutbox: { createMany: jest.fn() },
    };
    prisma.$transaction.mockImplementation((fn: (value: unknown) => unknown) => fn(tx));
    const request = signed({ ...event, status: 'FAILED' });
    await service.processWebhook('sandbox', request.body, request.timestamp, request.signature);
    expect(tx.commerceOrder.update).toHaveBeenCalledWith({ where: { id: event.orderId }, data: { status: 'PAYMENT_FAILED' } });
    expect(tx.commerceOutbox.createMany).not.toHaveBeenCalled();
  });

  it('deduplicates a repeated provider event id', async () => {
    prisma.commercePayment.findUnique.mockResolvedValue({
      id: 'payment-1', provider: 'sandbox', providerPaymentId: event.paymentId,
      orderId: event.orderId, amountMinor: 12500, currency: 'INR',
      order: { id: event.orderId, amountMinor: 12500, currency: 'INR', status: 'PENDING_PAYMENT' },
    });
    prisma.$transaction.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('unique constraint', { code: 'P2002', clientVersion: '6.19.3' }));
    const request = signed(event);
    await expect(service.processWebhook('sandbox', request.body, request.timestamp, request.signature)).resolves.toEqual({ accepted: true, duplicate: true });
  });

  it('backs off and logs a missing outbox table once until recovery', async () => {
    const errorLog = jest.spyOn((service as any).logger, 'error').mockImplementation(() => undefined);
    const recoveryLog = jest.spyOn((service as any).logger, 'log').mockImplementation(() => undefined);
    prisma.$queryRaw
      .mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('missing table', { code: 'P2021', clientVersion: '6.19.3' }))
      .mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('missing table', { code: 'P2021', clientVersion: '6.19.3' }))
      .mockResolvedValueOnce([]);

    await service.processOutbox();
    expect((service as any).consecutivePollFailures).toBe(1);
    await service.processOutbox();
    expect((service as any).consecutivePollFailures).toBe(2);
    expect(errorLog).toHaveBeenCalledTimes(1);
    await service.processOutbox();
    expect(recoveryLog).toHaveBeenCalledWith(JSON.stringify({ event: 'commerce.outbox.poll.recovered' }));
    expect((service as any).consecutivePollFailures).toBe(0);
    await service.onModuleDestroy();
  });

  it('continues polling after a temporary database failure and logs recovery', async () => {
    const errorLog = jest.spyOn((service as any).logger, 'error').mockImplementation(() => undefined);
    const recoveryLog = jest.spyOn((service as any).logger, 'log').mockImplementation(() => undefined);
    const unsafeDiagnostic = 'postgresql://demo-user:demo-password@db.example.test:5432/demo?token=fake-token account owner@example.test';
    prisma.$queryRaw
      .mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError(unsafeDiagnostic, { code: 'P1001', clientVersion: '6.19.3' }))
      .mockResolvedValueOnce([]);

    await service.processOutbox();
    expect((service as any).consecutivePollFailures).toBe(1);
    const diagnostic = JSON.parse(errorLog.mock.calls[0][0] as string);
    expect(diagnostic).toMatchObject({
      event: 'commerce.outbox.poll.failed',
      reason: 'database_poll_failed',
      stage: 'query_claim',
      errorName: 'PrismaClientKnownRequestError',
      errorCode: 'P1001',
      message: 'Database server was unreachable.',
    });
    expect(JSON.stringify(diagnostic)).not.toContain('demo-password');
    expect(JSON.stringify(diagnostic)).not.toContain('fake-token');
    expect(JSON.stringify(diagnostic)).not.toContain('owner@example.test');
    expect(JSON.stringify(diagnostic)).not.toContain('postgresql://');

    await service.processOutbox();
    expect(recoveryLog).toHaveBeenCalledWith(JSON.stringify({ event: 'commerce.outbox.poll.recovered' }));
    expect((service as any).consecutivePollFailures).toBe(0);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
    await service.onModuleDestroy();
  });

  it('classifies P2028 when an interactive transaction cannot start before maxWait', async () => {
    const errorLog = jest.spyOn((service as any).logger, 'error').mockImplementation(() => undefined);
    prisma.$queryRaw.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError(
      'Transaction API error: Unable to start a transaction in the given time.',
      { code: 'P2028', clientVersion: '6.19.3' },
    ));

    await service.processOutbox();

    const diagnostic = JSON.parse(errorLog.mock.calls[0][0] as string);
    expect(diagnostic).toMatchObject({
      errorCode: 'P2028',
      message: 'Interactive transaction could not start before maxWait.',
      stage: 'query_claim',
    });
    expect(JSON.stringify(diagnostic)).not.toContain('given time');
    await service.onModuleDestroy();
  });

  it('classifies P2028 when Prisma metadata identifies an already closed or expired transaction', async () => {
    const errorLog = jest.spyOn((service as any).logger, 'error').mockImplementation(() => undefined);
    const privateDetail = 'expired transaction for user owner@example.test at postgresql://db-user:db-password@db.example.test';
    prisma.$queryRaw.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError(
      'Transaction API error',
      { code: 'P2028', clientVersion: '6.19.3', meta: { cause: `Transaction already closed: ${privateDetail}` } },
    ));

    await service.processOutbox();

    const diagnostic = JSON.parse(errorLog.mock.calls[0][0] as string);
    expect(diagnostic).toMatchObject({
      errorCode: 'P2028',
      message: 'Interactive transaction was already closed or expired.',
    });
    for (const value of ['owner@example.test', 'db-password', 'postgresql://', privateDetail]) {
      expect(JSON.stringify(diagnostic)).not.toContain(value);
    }
    await service.onModuleDestroy();
  });

  it('uses a safe fallback for unknown P2028 transaction lifecycle failures', async () => {
    const errorLog = jest.spyOn((service as any).logger, 'error').mockImplementation(() => undefined);
    const privateDetail = 'unexpected transaction error at postgresql://db-user:db-password@db.example.test owner@example.test';
    prisma.$queryRaw.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError(
      privateDetail,
      { code: 'P2028', clientVersion: '6.19.3', meta: { rawQuery: privateDetail, secret: 'fake-token' } },
    ));

    await service.processOutbox();

    const diagnostic = JSON.parse(errorLog.mock.calls[0][0] as string);
    expect(diagnostic).toMatchObject({
      errorCode: 'P2028',
      message: 'Other or unrecognized transaction lifecycle failure.',
    });
    for (const value of ['owner@example.test', 'db-password', 'postgresql://', 'fake-token', privateDetail]) {
      expect(JSON.stringify(diagnostic)).not.toContain(value);
    }
    await service.onModuleDestroy();
  });

  it('identifies the query/claim stage for a failure in the atomic polling statement', async () => {
    const errorLog = jest.spyOn((service as any).logger, 'error').mockImplementation(() => undefined);
    prisma.$queryRaw.mockRejectedValueOnce(new Error('unsafe user supplied diagnostic'));

    await service.processOutbox();

    const diagnostic = JSON.parse(errorLog.mock.calls[0][0] as string);
    expect(diagnostic).toMatchObject({ stage: 'query_claim', errorName: 'Error', message: 'Database operation failed.' });
    expect(JSON.stringify(diagnostic)).not.toContain('unsafe user supplied diagnostic');
    await service.onModuleDestroy();
  });

  it('does not start an overlapping poll while the atomic database claim is pending', async () => {
    let resolveClaim!: (result: Array<{ id: string }>) => void;
    prisma.$queryRaw.mockImplementationOnce(() => new Promise<Array<{ id: string }>>((resolve) => { resolveClaim = resolve; }));

    const firstPoll = service.processOutbox();
    await Promise.resolve();
    await service.processOutbox();
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);

    resolveClaim([]);
    await firstPoll;
    await service.onModuleDestroy();
  });

  it('claims one job with a single atomic row-locking statement and no interactive transaction', async () => {
    await service.processOutbox();

    const statement = prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(statement.sql).toContain('WITH candidate AS MATERIALIZED');
    expect(statement.sql).toContain('FOR UPDATE SKIP LOCKED');
    expect(statement.sql).toContain('UPDATE "CommerceOutbox"');
    expect(statement.sql).toContain('"attempts" = outbox."attempts" + 1');
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    await service.onModuleDestroy();
  });

  it('keeps a failed provisioning event pending for retry', async () => {
    const now = Date.now();
    const job = {
      id: 'outbox-1', orderId: 'order-1', attempts: 1,
      order: {
        id: 'order-1', status: CommerceOrderStatus.PAID, organizationName: 'Acme',
        organizationSlug: 'acme', ownerEmail: 'owner@example.com', ownerName: 'Owner',
        planSnapshot: { entitlements: {} }, plan: { key: 'starter' },
      },
    };
    prisma.$queryRaw.mockResolvedValueOnce([{ id: job.id }]);
    prisma.commerceOutbox.findUnique.mockResolvedValue(job);
    prisma.commerceOrder.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    prisma.$transaction.mockImplementation((operations: any[]) => Promise.all(operations));
    (service as any).provisioning = { provision: jest.fn().mockRejectedValue(new Error('TRANSIENT_PROVISIONING_ERROR')) };

    await service.processOutbox();

    const retryUpdate = prisma.commerceOutbox.update.mock.calls[0][0];
    expect(retryUpdate.data.status).toBe(OutboxStatus.RETRY_WAIT);
    expect(retryUpdate.data.nextAttemptAt.getTime()).toBeGreaterThan(now);
    expect(retryUpdate.data.lockedAt).toBeNull();
    expect(retryUpdate.data.lastError).toBe('TRANSIENT_PROVISIONING_ERROR');
    expect(prisma.commerceOrder.updateMany.mock.calls[1][0].data.status).toBe(CommerceOrderStatus.PAID);
    expect(retryUpdate.data.status).not.toBe(OutboxStatus.COMPLETED);
    await service.onModuleDestroy();
  });

  it('marks a successfully provisioned outbox event complete', async () => {
    const job = {
      id: 'outbox-2', orderId: 'order-2', attempts: 1,
      order: {
        id: 'order-2', status: CommerceOrderStatus.PAID, organizationName: 'Acme',
        organizationSlug: 'acme', ownerEmail: 'owner@example.com', ownerName: 'Owner',
        planSnapshot: { entitlements: {} }, plan: { key: 'starter' },
      },
    };
    prisma.$queryRaw.mockResolvedValueOnce([{ id: job.id }]);
    prisma.commerceOutbox.findUnique.mockResolvedValue(job);
    prisma.commerceOrder.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    prisma.commerceOrder.update = jest.fn().mockResolvedValue({});
    prisma.$transaction.mockImplementation((operations: any[]) => Promise.all(operations));
    const provision = jest.fn().mockResolvedValue({ activationToken: null });
    (service as any).provisioning = { provision };
    jest.spyOn(service as any, 'sendOnboardingEmails').mockResolvedValue(undefined);

    await service.processOutbox();

    expect(provision).toHaveBeenCalledWith(expect.objectContaining({ orderId: job.orderId }), `paid-order-${job.orderId}`);
    expect(prisma.commerceOrder.update).toHaveBeenCalledWith({ where: { id: job.orderId }, data: { status: CommerceOrderStatus.COMPLETED } });
    expect(prisma.commerceOutbox.update).toHaveBeenCalledWith({
      where: { id: job.id },
      data: expect.objectContaining({ status: OutboxStatus.COMPLETED, lockedAt: null, lastError: null }),
    });
    await service.onModuleDestroy();
  });

  it('calculates a new order from persisted price and snapshots that price', async () => {
    prisma.commerceOrder.findUnique.mockResolvedValue(null);
    prisma.subscriptionPlan.findFirst.mockResolvedValue({ id: 'plan-1', key: 'professional', name: 'Professional', entitlements: { maxUsers: 15, maxEmployees: 15, perUserMonthlyFeeMinor: 4900 }, product: { id: 'product-1', slug: 'hrm' }, prices: [{ id: 'price-1', amountMinor: 269900, currency: 'INR', billingInterval: 'MONTHLY' }] });
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.commerceCustomer.upsert.mockResolvedValue({ id: 'customer-1' });
    const tx = {
      commerceOrder: { create: jest.fn(async ({ data }: any) => ({ ...data, status: 'PENDING_PAYMENT' })) },
      commerceOrderItem: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation((fn: (value: unknown) => unknown) => fn(tx));
    const result = await service.createOrder({ productSlug: 'hrm', planKey: 'professional', interval: 'MONTHLY', currency: 'INR', organizationName: 'Acme', organizationSlug: 'acme', ownerName: 'Owner', ownerEmail: 'owner@example.com' }, 'checkout-key-0001');
    expect(result.amountMinor).toBe(274800);
    expect(tx.commerceOrder.create.mock.calls[0][0].data.planSnapshot).toMatchObject({ amountMinor: 274800, flatPriceMinor: 269900, perUserMonthlyFeeMinor: 4900, billableUsers: 1, currency: 'INR', entitlements: { maxUsers: 15, maxEmployees: 15, perUserMonthlyFeeMinor: 4900 } });
    expect(tx.commerceOrderItem.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ unitAmountMinor: 274800, totalAmountMinor: 274800 }) }));
  });

  it.each([
    ['professional', 'MONTHLY', 269900, 4900, 15, 15, 343400],
    ['enterprise', 'MONTHLY', 599900, 5900, 60, 60, 953900],
    ['professional', 'YEARLY', 2966600, 4900, 15, 15, 3848600],
    ['enterprise', 'YEARLY', 6599900, 5900, 60, 60, 10847900],
  ])('uses backend registered-user count for %s %s subscription checkout', async (planKey, interval, flat, perUser, limit, users, expected) => {
    const envKeys = ['PAYMENT_PROVIDER_MODE', 'PAYU_ENV', 'PAYU_MERCHANT_KEY', 'PAYU_MERCHANT_SALT', 'PAYU_SUCCESS_URL', 'PAYU_FAILURE_URL'];
    const previous = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
    Object.assign(process.env, { PAYMENT_PROVIDER_MODE: 'payu', PAYU_ENV: 'test', PAYU_MERCHANT_KEY: 'merchant-test', PAYU_MERCHANT_SALT: 'merchant-salt', PAYU_SUCCESS_URL: 'https://app.example.test/return', PAYU_FAILURE_URL: 'https://app.example.test/failure' });
    try {
      prisma.organization = { findFirst: jest.fn().mockResolvedValue({ id: 'org-1', name: 'Acme', slug: 'acme', status: 'ACTIVE' }) };
      prisma.tenantSubscription = { findUnique: jest.fn().mockResolvedValue(null) };
      prisma.organizationMembership = { count: jest.fn().mockResolvedValue(users) };
      prisma.planPrice = { findFirst: jest.fn().mockResolvedValue({ id: 'price-1', planId: 'plan-1', amountMinor: flat, currency: 'INR', billingInterval: interval }) };
      prisma.subscriptionPlan.findFirst.mockResolvedValue({ id: 'plan-1', key: planKey, name: planKey, tierRank: planKey === 'professional' ? 1 : 2, entitlements: { maxUsers: limit, maxEmployees: planKey === 'professional' ? 15 : 60, perUserMonthlyFeeMinor: perUser }, product: { id: 'product-1', slug: 'hrm' } });
      prisma.user.findUnique.mockResolvedValue({ firstName: 'A', lastName: 'Admin', email: 'admin@example.test' });
      prisma.commerceCustomer = { upsert: jest.fn().mockResolvedValue({ id: 'customer-1' }) };
      prisma.commerceOrder.findUnique.mockResolvedValue(null);
      const tx = { commerceOrder: { create: jest.fn(async ({ data }: any) => ({ ...data, status: 'PENDING_PAYMENT' })) }, commerceOrderItem: { create: jest.fn() } };
      prisma.$transaction.mockImplementation((fn: (value: unknown) => unknown) => fn(tx));
      jest.spyOn(service, 'createPaymentSession').mockResolvedValue({ provider: 'payu', paymentId: 'pay-1' } as any);
      const result = await service.createSubscriptionCheckoutSession(
        { sub: 'admin-1', email: 'admin@example.test', orgId: 'org-1', role: 'org_admin', permissions: ['subscriptions.billing.manage'] },
        { planKey, priceId: 'price-1', interval, action: 'SUBSCRIBE' }, 'seat-count-checkout-01',
      );
      expect(prisma.organizationMembership.count).toHaveBeenCalledWith({ where: { organizationId: 'org-1', user: { deletedAt: null, platformRoleId: null } } });
      expect(tx.commerceOrder.create.mock.calls[0][0].data.amountMinor).toBe(expected);
      expect(tx.commerceOrder.create.mock.calls[0][0].data.planSnapshot).toMatchObject({ amountMinor: expected, billableUsers: users, perUserMonthlyFeeMinor: perUser, billingInterval: interval, catalogAmountMinor: flat });
      expect(result.action).toBe('SUBSCRIBE');
    } finally {
      envKeys.forEach((key) => previous[key] === undefined ? delete process.env[key] : process.env[key] = previous[key]);
    }
  });

  it('rejects employee subscription checkout before reading organization data', async () => {
    await expect(service.createSubscriptionCheckoutSession({ sub: 'user-1', email: 'e@example.com', orgId: 'org-1', role: 'employee', permissions: ['subscriptions.billing.manage'] }, { planKey: 'starter', priceId: 'price-1', interval: 'MONTHLY', action: 'SUBSCRIBE' }, 'request-key-123')).rejects.toThrow(ForbiddenException);
    expect(prisma.organization).toBeUndefined();
  });

  it('refuses subscription checkout when only sandbox payments are configured', async () => {
    process.env.PAYMENT_PROVIDER_MODE = 'sandbox';
    await expect(service.createSubscriptionCheckoutSession({ sub: 'user-1', email: 'admin@example.com', orgId: 'org-1', role: 'org_admin', permissions: ['subscriptions.billing.manage'] }, { planKey: 'starter', priceId: 'price-1', interval: 'MONTHLY', action: 'SUBSCRIBE' }, 'request-key-123')).rejects.toThrow('PAYU_SUBSCRIPTION_BILLING_NOT_CONFIGURED');
    expect(prisma.organization).toBeUndefined();
  });

  it('does not create sandbox sessions for organization subscription orders', async () => {
    process.env.PAYMENT_PROVIDER_MODE = 'sandbox';
    const accessToken = 'order-token-that-is-long-enough';
    prisma.commerceOrder.findUnique.mockResolvedValue({ id: 'order-sub-1', organizationId: 'org-1', status: CommerceOrderStatus.PENDING_PAYMENT, accessTokenHash: createHash('sha256').update(accessToken).digest('hex') });
    await expect(service.createPaymentSession('order-sub-1', accessToken)).rejects.toThrow('PAYU_REQUIRED_FOR_SUBSCRIPTION_PAYMENT');
  });

  function renewalFixture(users: number) {
    const endsAt = new Date(Date.now() + 86_400_000);
    const current = { id: 'sub-1', organizationId: 'org-1', planId: 'enterprise-id', priceId: 'enterprise-price', status: 'ACTIVE', startsAt: new Date(Date.now() - 30 * 86_400_000), endsAt, plan: { id: 'enterprise-id', tierRank: 2 }, price: { currency: 'INR', billingInterval: 'MONTHLY' } };
    const event = { id: 'scheduled-event', action: 'subscription.downgrade.scheduled', newValues: { targetPlanId: 'professional-id', targetPlanKey: 'professional', targetPlanName: 'Professional', targetPriceId: 'professional-price', flatMonthlyFeeMinor: 12000, seatLimit: 20, effectiveAt: endsAt.toISOString() }, createdAt: new Date() };
    const tx: any = {
      planPrice: { findUnique: jest.fn().mockResolvedValue({ id: 'professional-price', planId: 'professional-id', amountMinor: 12000, currency: 'INR', billingInterval: 'MONTHLY' }) },
      subscriptionPlan: { findUnique: jest.fn().mockResolvedValue({ id: 'professional-id', tierRank: 1, entitlements: { maxUsers: 20, perUserMonthlyFeeMinor: 100 } }) },
      tenantSubscription: { findUnique: jest.fn().mockResolvedValue(current), update: jest.fn(async ({ data }: any) => ({ ...current, ...data })) },
      tenantSubscriptionEvent: { findFirst: jest.fn().mockResolvedValue(event), create: jest.fn() },
      organizationMembership: { count: jest.fn().mockImplementation((args: any) => Promise.resolve(args.where.role ? 0 : users)) },
      auditLog: { create: jest.fn() },
    };
    const snapshot = { purpose: 'ORGANIZATION_SUBSCRIPTION', action: 'RENEW', organizationId: 'org-1', subscriptionId: 'sub-1', currentPlanId: 'enterprise-id', currentPriceId: 'enterprise-price', planId: 'professional-id', planKey: 'professional', planName: 'Professional', priceId: 'professional-price', amountMinor: 13000, catalogAmountMinor: 12000, billableUsers: 10, perUserMonthlyFeeMinor: 100, currency: 'INR', billingInterval: 'MONTHLY', entitlements: { maxUsers: 20 }, scheduledChangeEventId: 'scheduled-event', initiatedByUserId: 'admin-1' };
    const order: any = { id: 'order-1', organizationId: 'org-1', planId: 'professional-id', priceId: 'professional-price', amountMinor: 13000, currency: 'INR', planSnapshot: snapshot };
    return { tx, order, endsAt };
  }

  it('applies the scheduled downgrade only after verified manual renewal', async () => {
    const { tx, order } = renewalFixture(10);
    const result = await (service as any).applyVerifiedSubscriptionOrder(tx, order);
    expect(result.planId).toBe('professional-id');
    expect(tx.tenantSubscription.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ planId: 'professional-id', priceId: 'professional-price' }) }));
    expect(tx.tenantSubscriptionEvent.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ action: 'subscription.downgrade.applied' }) }));
  });

  it('blocks renewal downgrade if registered seats exceed the scheduled plan cap', async () => {
    const { tx, order } = renewalFixture(21);
    await expect((service as any).applyVerifiedSubscriptionOrder(tx, order)).rejects.toThrow('registered users exceed the Professional limit of 20');
    expect(tx.tenantSubscription.update).not.toHaveBeenCalled();
  });
});
