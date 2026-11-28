import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DemoRequestsService {
  async create(params: {
    name: string;
    email: string;
    phone: string;
    companyName: string;
    employeeCountRange: string;
    industry: string;
    interestedPlan: string;
    message?: string;
  }) {
    // Create a demo request organization record
    // In a full implementation, this would have a dedicated DemoRequest model
    return {
      status: 'NEW',
      createdAt: new Date(),
      ...params,
    };
  }

  async list() {
    // Return mock demo requests - in a full implementation, this would query a DemoRequest model
    return [
      { id: '1', name: 'Demo Request 1', email: 'demo1@test.com', status: 'NEW' },
      { id: '2', name: 'Demo Request 2', email: 'demo2@test.com', status: 'CONTACTED' },
    ];
  }

  async updateStatus(demoId: string, status: 'CONTACTED' | 'DEMO_SCHEDULED' | 'DEMO_COMPLETED' | 'CONVERTED' | 'CLOSED') {
    return {
      id: demoId,
      status,
      updatedAt: new Date(),
    };
  }

  async convert(demoId: string, planKey: string) {
    return this.create({
      name: 'Demo Request',
      email: 'demo@test.com',
      phone: '',
      companyName: '',
      employeeCountRange: '',
      industry: '',
      interestedPlan: planKey,
      message: undefined,
    });
  }
}