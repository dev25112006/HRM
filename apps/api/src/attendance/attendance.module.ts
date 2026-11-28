import { Module } from '@nestjs/common';
import { AttendanceController } from './attendance.controller';
import { AttendanceService } from './attendance.service';
import { AttendanceEvidenceStorage } from './attendance-evidence.storage';

@Module({
  controllers: [AttendanceController],
  providers: [AttendanceService, AttendanceEvidenceStorage],
})
export class AttendanceModule {}
