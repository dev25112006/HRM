import { Injectable } from '@nestjs/common';
import { HealthResponse } from '@hrm/shared';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  getStatus(): HealthResponse {
    return {
      status: 'ok',
      service: 'hrm-api',
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version ?? '0.1.0',
    };
  }

  async getReadiness() {
    let databaseConnected = false;
    let commerceSchemaReady = false;
    let subscriptionPriceSchemaReady = false;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      databaseConnected = true;
      const result = await this.prisma.$queryRaw<Array<{ ready: boolean }>>`SELECT to_regclass('"CommerceOutbox"') IS NOT NULL AS ready`;
      commerceSchemaReady = Boolean(result[0]?.ready);
      const subscriptionPriceColumn = await this.prisma.$queryRaw<Array<{ ready: boolean }>>`
        SELECT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = current_schema()
            AND table_name = 'TenantSubscription'
            AND column_name = 'priceId'
        ) AS ready`;
      subscriptionPriceSchemaReady = Boolean(subscriptionPriceColumn[0]?.ready);
    } catch {
      // Keep readiness details limited to capability status; never expose connection errors.
    }
    return {
      ready: databaseConnected && commerceSchemaReady && subscriptionPriceSchemaReady,
      databaseConnected,
      commerceSchemaReady,
      subscriptionPriceSchemaReady,
      timestamp: new Date().toISOString(),
    };
  }
}
