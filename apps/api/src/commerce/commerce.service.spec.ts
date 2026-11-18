import { UnauthorizedException, BadRequestException, ForbiddenException } from '@nestjs/common';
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
    prisma = { commercePayment: { findUnique: jest.fn() }, commerceOrder: { findUnique: jest.fn() }, subscriptionPlan: { findFirst: jest.fn() }, user: { findUnique: jest.fn() }, commerceCustomer: { upsert: jest.fn() }, $transaction: jest.fn() };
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

  it('rejects a forged signature before querying payment records', async () => {
    const request = signed(event);
    await expect(service.processWebhook('sandbox', request.body, request.timestamp, '0'.repeat(64))).rejects.toThrow(UnauthorizedException);
    expect(prisma.commercePayment.findUnique).not.toHaveBeenCalled();
  });

  it('tracks a welcome email accepted by the configured provider without returning credentials', async () => {
    const oldUrl = process.env.EMAIL_PROVIDER_URL;
    const oldKey = process.env.EMAIL_PROVIDER_API_KEY;
    process.env.EMAIL_PROVIDER_URL = 'https://mail.test/send';
    process.env.EMAIL_PROVIDER_API_KEY = 'test-key';
    prisma.commerceOrder.findUnique.mockResolvedValue({ id: 'order-1', status: CommerceOrderStatus.COMPLETED, payments: [{ status: 'SUCCEEDED', verifiedAt: new Date() }] });
    prisma.commerceEmailAttempt = { create: jest.fn() };
    prisma.auditLog = { create: jest.fn() };
    const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true } as Response);
    try {
      const result = await service.sendProvisioningWelcomeEmail({ orderId: 'order-1', organizationId: 'org-1', adminUserId: 'admin-1', actorId: 'platform-1', organizationName: 'Acme', loginEmail: 'admin@acme.test', temporaryPassword: 'secret-temporary-value' });
      expect(result).toEqual({ status: 'SENT', sent: true });
      expect(fetch).toHaveBeenCalledWith('https://mail.test/send', expect.objectContaining({ method: 'POST' }));
      expect(JSON.stringify(result)).not.toContain('secret-temporary-value');
      expect(JSON.stringify(prisma.auditLog.create.mock.calls)).not.toContain('secret-temporary-value');
      expect(JSON.stringify(prisma.commerceEmailAttempt.create.mock.calls)).not.toContain('secret-temporary-value');
    } finally {
      fetch.mockRestore();
      if (oldUrl === undefined) delete process.env.EMAIL_PROVIDER_URL; else process.env.EMAIL_PROVIDER_URL = oldUrl;
      if (oldKey === undefined) delete process.env.EMAIL_PROVIDER_API_KEY; else process.env.EMAIL_PROVIDER_API_KEY = oldKey;
    }
  });

  it('records a failed welcome email while retaining account provisioning', async () => {
    const oldUrl = process.env.EMAIL_PROVIDER_URL;
    const oldKey = process.env.EMAIL_PROVIDER_API_KEY;
    process.env.EMAIL_PROVIDER_URL = 'https://mail.test/send';
    process.env.EMAIL_PROVIDER_API_KEY = 'test-key';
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
      if (oldUrl === undefined) delete process.env.EMAIL_PROVIDER_URL; else process.env.EMAIL_PROVIDER_URL = oldUrl;
      if (oldKey === undefined) delete process.env.EMAIL_PROVIDER_API_KEY; else process.env.EMAIL_PROVIDER_API_KEY = oldKey;
    }
  });

  it('does not send a production welcome email with a localhost fallback URL', async () => {
    const oldUrl = process.env.EMAIL_PROVIDER_URL;
    const oldKey = process.env.EMAIL_PROVIDER_API_KEY;
    const oldAppUrl = process.env.PUBLIC_APP_URL;
    const oldNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    process.env.EMAIL_PROVIDER_URL = 'https://mail.test/send';
    process.env.EMAIL_PROVIDER_API_KEY = 'test-key';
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
      if (oldUrl === undefined) delete process.env.EMAIL_PROVIDER_URL; else process.env.EMAIL_PROVIDER_URL = oldUrl;
      if (oldKey === undefined) delete process.env.EMAIL_PROVIDER_API_KEY; else process.env.EMAIL_PROVIDER_API_KEY = oldKey;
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
    prisma.$transaction
      .mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('missing table', { code: 'P2021', clientVersion: '6.19.3' }))
      .mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('missing table', { code: 'P2021', clientVersion: '6.19.3' }))
      .mockResolvedValueOnce(null);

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
    const tx = {
      commerceOutbox: {
        findFirst: jest.fn().mockResolvedValue({ id: job.id, status: OutboxStatus.PENDING, lockedAt: null }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUnique: jest.fn().mockResolvedValue(job),
      },
    };
    prisma.commerceOutbox = { update: jest.fn().mockResolvedValue({}) };
    prisma.commerceOrder.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    prisma.$transaction.mockImplementation((operation: any) => typeof operation === 'function' ? operation(tx) : Promise.resolve(operation));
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
    const tx = {
      commerceOutbox: {
        findFirst: jest.fn().mockResolvedValue({ id: job.id, status: OutboxStatus.PENDING, lockedAt: null }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUnique: jest.fn().mockResolvedValue(job),
      },
    };
    prisma.commerceOrder.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    prisma.commerceOrder.update = jest.fn().mockResolvedValue({});
    prisma.commerceOutbox = { update: jest.fn().mockResolvedValue({}) };
    prisma.$transaction.mockImplementation((operation: any) => typeof operation === 'function' ? operation(tx) : Promise.resolve(operation));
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
    prisma.subscriptionPlan.findFirst.mockResolvedValue({ id: 'plan-1', key: 'starter', name: 'Starter', entitlements: { maxEmployees: 5 }, product: { id: 'product-1', slug: 'hrm' }, prices: [{ id: 'price-1', amountMinor: 12900, currency: 'INR', billingInterval: 'MONTHLY' }] });
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.commerceCustomer.upsert.mockResolvedValue({ id: 'customer-1' });
    const tx = {
      commerceOrder: { create: jest.fn(async ({ data }: any) => ({ ...data, status: 'PENDING_PAYMENT' })) },
      commerceOrderItem: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation((fn: (value: unknown) => unknown) => fn(tx));
    const result = await service.createOrder({ productSlug: 'hrm', planKey: 'starter', interval: 'MONTHLY', currency: 'INR', organizationName: 'Acme', organizationSlug: 'acme', ownerName: 'Owner', ownerEmail: 'owner@example.com' }, 'checkout-key-0001');
    expect(result.amountMinor).toBe(12900);
    expect(tx.commerceOrder.create.mock.calls[0][0].data.planSnapshot).toMatchObject({ amountMinor: 12900, currency: 'INR', entitlements: { maxEmployees: 5 } });
    expect(tx.commerceOrderItem.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ unitAmountMinor: 12900, totalAmountMinor: 12900 }) }));
  });

  it('rejects employee subscription checkout before reading organization data', async () => {
    await expect(service.createSubscriptionCheckoutSession({ sub: 'user-1', email: 'e@example.com', orgId: 'org-1', role: 'employee', permissions: ['subscriptions.billing.manage'] }, { planKey: 'starter', priceId: 'price-1', action: 'SUBSCRIBE' }, 'request-key-123')).rejects.toThrow(ForbiddenException);
    expect(prisma.organization).toBeUndefined();
  });

  it('refuses subscription checkout when only sandbox payments are configured', async () => {
    process.env.PAYMENT_PROVIDER_MODE = 'sandbox';
    await expect(service.createSubscriptionCheckoutSession({ sub: 'user-1', email: 'admin@example.com', orgId: 'org-1', role: 'org_admin', permissions: ['subscriptions.billing.manage'] }, { planKey: 'starter', priceId: 'price-1', action: 'SUBSCRIBE' }, 'request-key-123')).rejects.toThrow('PAYU_SUBSCRIPTION_BILLING_NOT_CONFIGURED');
    expect(prisma.organization).toBeUndefined();
  });

  it('does not create sandbox sessions for organization subscription orders', async () => {
    process.env.PAYMENT_PROVIDER_MODE = 'sandbox';
    const accessToken = 'order-token-that-is-long-enough';
    prisma.commerceOrder.findUnique.mockResolvedValue({ id: 'order-sub-1', organizationId: 'org-1', status: CommerceOrderStatus.PENDING_PAYMENT, accessTokenHash: createHash('sha256').update(accessToken).digest('hex') });
    await expect(service.createPaymentSession('order-sub-1', accessToken)).rejects.toThrow('PAYU_REQUIRED_FOR_SUBSCRIPTION_PAYMENT');
  });
});
