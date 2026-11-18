import { Injectable, BadRequestException, ForbiddenException } from '@nestjs/common';
import { EmploymentType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PlanEntitlementService } from './plan-entitlement.service';

@Injectable()
export class EmployeeManualService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly planEntitlementService: PlanEntitlementService,
  ) {}

  async createEmployee(userId: string, data: {
    organizationId: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    jobTitle?: string;
    department?: string;
    designation?: string;
    employmentType?: string;
    salary?: number;
  }) {
    const { organizationId, email } = data;

    // Check organization membership
    const membership = await this.prisma.organizationMembership.findFirst({
      where: { userId, organizationId, isActive: true },
    });
    if (!membership) throw new ForbiddenException('Not a member of this organization');

    // Check plan employee limit
    const { withinLimit } = await this.planEntitlementService.checkPlanLimit(
      organizationId,
      (await this.prisma.employeeProfile.count({ where: { organizationId } })) + 1,
      'starter',
    );
    if (!withinLimit) throw new BadRequestException('Employee limit exceeded for your plan');

    // Check if employee with same email already exists
    const existingEmployee = await this.prisma.employeeProfile.findFirst({
      where: { organizationId, user: { email } },
    });
    if (existingEmployee) throw new BadRequestException('An employee with this email already exists');

    // Create employee profile
    const employee = await this.prisma.employeeProfile.create({
      data: {
        userId,
        organizationId,
        employeeId: `EMP-${Date.now()}`,
        hireDate: new Date(),
        employmentType: EmploymentType.FULL_TIME,
      },
    });

    return { employee, message: 'Employee created successfully' };
  }
}