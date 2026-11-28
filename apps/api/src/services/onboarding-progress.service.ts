import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OnboardingProgressService {
  constructor(private readonly prisma: PrismaService) { }

  async getProgress(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new BadRequestException('User not found');

    const membership = await this.prisma.organizationMembership.findFirst({
      where: { userId, isActive: true },
      include: { organization: { include: { _count: { select: { employeeProfiles: true } } } } },
    });

    return {
      userId: user.id,
      organizationId: membership?.organizationId ?? null,
      organizationName: membership?.organization?.name ?? null,
      employeeCount: membership?.organization?._count?.employeeProfiles ?? 0,
    };
  }
}
