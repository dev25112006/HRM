import { HealthService } from './health.service';

describe('HealthService readiness', () => {
  it('reports not ready while the subscription price migration is pending', async () => {
    const prisma = {
      $queryRaw: jest.fn()
        .mockResolvedValueOnce([{ connected: 1 }])
        .mockResolvedValueOnce([{ ready: true }])
        .mockResolvedValueOnce([{ ready: false }]),
    };
    const service = new HealthService(prisma as never);

    await expect(service.getReadiness()).resolves.toMatchObject({
      ready: false,
      databaseConnected: true,
      commerceSchemaReady: true,
      subscriptionPriceSchemaReady: false,
    });
  });

  it('reports not ready without exposing connection errors when PostgreSQL is unavailable', async () => {
    const prisma = { $queryRaw: jest.fn().mockRejectedValue(new Error('connection details must not escape')) };
    const service = new HealthService(prisma as never);

    await expect(service.getReadiness()).resolves.toMatchObject({
      ready: false,
      databaseConnected: false,
      commerceSchemaReady: false,
      subscriptionPriceSchemaReady: false,
    });
  });
});
