import { ProvisioningService } from './provisioning.service';

describe('staging demo trial provisioning', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalDeploymentEnv = process.env.DEPLOYMENT_ENV;
  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    if (originalDeploymentEnv === undefined) delete process.env.DEPLOYMENT_ENV;
    else process.env.DEPLOYMENT_ENV = originalDeploymentEnv;
  });

  function makeTx(planLimit = 15) {
    return {
      subscriptionPlan: { findFirst: jest.fn().mockResolvedValue({
        id: 'plan-id', key: 'professional', entitlements: { maxUsers: planLimit, maxEmployees: 15, modules: ['employees'] },
        prices: [{ id: 'price-id', billingInterval: 'MONTHLY', amountMinor: 10000, currency: 'INR' }],
      }) },
      tenantSubscription: { findUnique: jest.fn().mockResolvedValue(null), create: jest.fn().mockImplementation(({ data }) => Promise.resolve(data)) },
    };
  }

  it('copies the configured catalog price and actual plan entitlements into a non-billing trial', async () => {
    process.env.NODE_ENV = 'production';
    process.env.DEPLOYMENT_ENV = 'staging';
    const tx = makeTx();
    const service = new ProvisioningService({} as never);
    const result = await service.createStagingDemoTrial(tx as never, 'org-id', 'professional', 15);
    expect(tx.subscriptionPlan.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { key: 'professional', isActive: true, product: { slug: 'hrm', isActive: true } } }));
    expect(result).toMatchObject({ organizationId: 'org-id', planId: 'plan-id', priceId: 'price-id', status: 'TRIAL', entitlements: { maxUsers: 15, maxEmployees: 15, modules: ['employees'] } });
    expect(result.trialEndsAt.getTime()).toBeGreaterThan(result.startsAt.getTime());
  });

  it('refuses to run outside staging or when the actual plan seat entitlement differs', async () => {
    const service = new ProvisioningService({} as never);
    const tx = makeTx();
    process.env.NODE_ENV = 'production';
    process.env.DEPLOYMENT_ENV = 'production';
    await expect(service.createStagingDemoTrial(tx as never, 'org-id', 'professional', 15)).rejects.toThrow('STAGING_DEMO_TRIALS_REQUIRE_STAGING');
    process.env.DEPLOYMENT_ENV = 'staging';
    const mismatchTx = makeTx(50);
    await expect(service.createStagingDemoTrial(mismatchTx as never, 'org-id', 'professional', 15)).rejects.toThrow('STAGING_DEMO_PLAN_ENTITLEMENT_MISMATCH');
  });
});
