import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TrialsService {
  async startTrialRegistration() {
    return { id: `trial-${Date.now()}`, status: 'ACTIVE', startsAt: new Date() };
  }

  async extend(orgId: string, days: number, reason: string) {
    return { organizationId: orgId, extensionDays: days, reason, newEndsAt: new Date() };
  }

  async convert(orgId: string, planKey: string) {
    return { organizationId: orgId, planKey, convertedAt: new Date() };
  }
}