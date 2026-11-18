import { Module } from '@nestjs/common';
import { PlatformGuard } from '../platform/platform.guard';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({ controllers: [ReportsController], providers: [ReportsService, PlatformGuard] })
export class ReportsModule {}
