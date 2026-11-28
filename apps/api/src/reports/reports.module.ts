import { Module } from '@nestjs/common';
import { PlatformGuard } from '../platform/platform.guard';
import { EmployeesModule } from '../employees/employees.module';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({ imports: [EmployeesModule], controllers: [ReportsController], providers: [ReportsService, PlatformGuard] })
export class ReportsModule {}
