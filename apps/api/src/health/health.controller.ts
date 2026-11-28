import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { HealthService } from './health.service';
import { HealthResponse } from '@hrm/shared';

@Controller('health')
@Public()
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  getHealth(): HealthResponse {
    return this.healthService.getStatus();
  }

  @Get('readiness')
  async getReadiness(@Res() response: Response) {
    const readiness = await this.healthService.getReadiness();
    return response.status(readiness.ready ? 200 : 503).json(readiness);
  }
}
