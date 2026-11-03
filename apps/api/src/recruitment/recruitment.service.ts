import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateJobOpeningDto, UpdateJobOpeningDto, JobQueryDto } from './dtos';
import { Candidate, JobOpening, JobApplication } from '@prisma/client';

@Injectable()
export class RecruitmentService {
  constructor(private readonly prisma: PrismaService) {}
  async dashboard(user: any) {
    const organizationId = this.getOrgId(user);
    const now = new Date();

    const [
      totalJobs,
      activeJobs,
      totalCandidates,
      totalApplications,
      pendingApplications,
      totalInterviews,
      upcomingInterviews,
    ] = await Promise.all([
      this.prisma.jobOpening.count({
        where: { organizationId, isArchived: false },
      }),
      this.prisma.jobOpening.count({
        where: { organizationId, isArchived: false, status: 'ACTIVE' },
      }),
      this.prisma.candidate.count({
        where: { organizationId, isActive: true },
      }),
      this.prisma.jobApplication.count({ where: { organizationId } }),
      this.prisma.jobApplication.count({
        where: { organizationId, stage: 'APPLIED' },
      }),
      this.prisma.interview.count({ where: { organizationId } }),
      this.prisma.interview.count({
        where: {
          organizationId,
          status: 'SCHEDULED',
          scheduledAt: { gte: now },
        },
      }),
    ]);

    return {
      jobs: { total: totalJobs, active: activeJobs },
      candidates: { total: totalCandidates },
      applications: { total: totalApplications, pending: pendingApplications },
      interviews: { total: totalInterviews, upcoming: upcomingInterviews },
    };
  }

  private getOrgId(user: any): string {
    if (!user.orgId) throw new ForbiddenException('No organization context');
    return user.orgId;
  }

  // --- Interview ---

  async scheduleInterview(user: any, data: any) {
    const orgId = this.getOrgId(user);
    return this.prisma.interview.create({
      data: {
        organizationId: orgId,
        jobOpeningId: data.jobOpeningId,
        applicationId: data.applicationId,
        candidateId: data.candidateId,
        title: data.title,
        description: data.description,
        round: data.round ?? 1,
        scheduledAt: data.scheduledAt,
        mode: data.mode,
        locationOrLink: data.locationOrLink,
        interviewerIds: data.interviewerIds ?? [],
        status: 'SCHEDULED',
      },
    });
  }

  async findInterviews(user: any, query: any) {
    const orgId = this.getOrgId(user);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const skip = (page - 1) * pageSize;

    const where: any = {
      organizationId: orgId,
      ...(query.status && { status: query.status }),
      ...(query.candidateId && { candidateId: query.candidateId }),
      ...(query.jobOpeningId && { jobOpeningId: query.jobOpeningId }),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.interview.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { scheduledAt: 'desc' },
        include: {
          jobOpening: { select: { id: true, title: true } },
          candidate: { select: { id: true, firstName: true, lastName: true } },
          feedbackEntries: {
            where: { raterId: query.raterId },
            include: { rater: { select: { id: true, firstName: true, lastName: true } } },
          },
        },
      }),
      this.prisma.interview.count({ where }),
    ]);

    return { items, total, page, pageSize };
  }

  async findInterview(user: any, id: string) {
    const orgId = this.getOrgId(user);
    const interview = await this.prisma.interview.findFirst({
      where: { id, organizationId: orgId },
      include: {
        jobOpening: { select: { id: true, title: true } },
        candidate: { select: { id: true, firstName: true, lastName: true } },
        application: { include: { candidate: { select: { id: true, firstName: true, lastName: true } } } },
        feedbackEntries: {
          include: { rater: { select: { id: true, firstName: true, lastName: true } } },
        },
      },
    });
    if (!interview) throw new NotFoundException('Interview not found');
    return interview;
  }

  async updateInterview(user: any, id: string, data: any) {
    const orgId = this.getOrgId(user);
    return this.prisma.interview.update({
      where: { id },
      data: {
        title: data.title,
        description: data.description,
        round: data.round,
        scheduledAt: data.scheduledAt,
        mode: data.mode,
        locationOrLink: data.locationOrLink,
        interviewerIds: data.interviewerIds,
        status: data.status,
      },
    });
  }

  async cancelInterview(user: any, id: string) {
    const orgId = this.getOrgId(user);
    return this.prisma.interview.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
  }

  async addInterviewFeedback(user: any, data: any) {
    const orgId = this.getOrgId(user);
    return this.prisma.interviewFeedback.create({
      data: {
        organizationId: orgId,
        interviewId: data.interviewId,
        raterId: data.raterId,
        rating: data.rating,
        feedback: data.feedback,
        strengths: data.strengths,
        areasForImprovement: data.areasForImprovement,
        results: data.results,
      },
    });
  }

  async getInterviewFeedback(user: any, interviewId: string) {
    const orgId = this.getOrgId(user);
    return this.prisma.interviewFeedback.findMany({
      where: { interviewId },
      include: { rater: { select: { id: true, firstName: true, lastName: true, email: true } } },
    });
  }

  // --- Job Offer ---

  async createJobOpening(user: any, dto: CreateJobOpeningDto) {
    const orgId = this.getOrgId(user);
    return this.prisma.jobOpening.create({
      data: {
        organizationId: orgId,
        title: dto.title,
        slug: dto.title.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-') + '-' + randomUUID().slice(0, 8),
        description: dto.description,
        location: dto.location,
        departmentId: dto.departmentId,
        designationId: dto.designationId,
        vacancyCount: dto.vacancyCount ?? 1,
        hireBy: dto.hireBy,
        status: dto.status ?? 'PENDING',
        isPublished: dto.isPublished ?? false,
        isArchived: false,
      },
      include: {
        organization: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
        designation: { select: { id: true, name: true } },
      },
    });
  }

  async findJobOpenings(user: any, query: JobQueryDto) {
    const orgId = this.getOrgId(user);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const skip = (page - 1) * pageSize;

    const where: any = {
      organizationId: orgId,
      ...(query.isPublished !== undefined && { isPublished: query.isPublished }),
      ...(query.isArchived !== undefined && { isArchived: query.isArchived }),
    };

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    if (query.status) {
      where.status = query.status;
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.jobOpening.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          department: { select: { id: true, name: true } },
          designation: { select: { id: true, name: true } },
        },
      }),
      this.prisma.jobOpening.count({ where }),
    ]);

    return { items, total, page, pageSize };
  }

  async findJobOpening(user: any, id: string) {
    const orgId = this.getOrgId(user);
    const opening = await this.prisma.jobOpening.findFirst({
      where: { id, organizationId: orgId },
      include: {
        organization: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
        designation: { select: { id: true, name: true } },
        applications: {
          include: { candidate: { select: { id: true, firstName: true, lastName: true } } },
        },
      },
    });
    if (!opening) throw new NotFoundException('Job opening not found');
    return opening;
  }

  async updateJobOpening(user: any, id: string, dto: UpdateJobOpeningDto) {
    const orgId = this.getOrgId(user);
    const opening = await this.prisma.jobOpening.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!opening) throw new NotFoundException('Job opening not found');

    return this.prisma.jobOpening.update({
      where: { id },
      data: {
        title: dto.title ?? opening.title,
        description: dto.description ?? opening.description,
        location: dto.location ?? opening.location,
        departmentId: dto.departmentId ?? opening.departmentId,
        designationId: dto.designationId ?? opening.designationId,
        vacancyCount: dto.vacancyCount ?? opening.vacancyCount,
        hireBy: dto.hireBy ?? opening.hireBy,
        status: dto.status ?? opening.status,
        isPublished: dto.isPublished ?? opening.isPublished,
      },
      include: {
        organization: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
        designation: { select: { id: true, name: true } },
      },
    });
  }

  async deleteJobOpening(user: any, id: string) {
    const orgId = this.getOrgId(user);
    const opening = await this.prisma.jobOpening.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!opening) throw new NotFoundException('Job opening not found');

    return this.prisma.jobOpening.update({
      where: { id },
      data: { isArchived: true },
    });
  }
}
