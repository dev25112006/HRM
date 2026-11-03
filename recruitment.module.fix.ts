import { Module } from '@nestjs/common';
import { RecruitmentController } from './recruitment.controller';
import { RecruitmentService } from './recruitment.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtModule } from '../auth/jwt.module';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';

@Module({
  controllers: [RecruitmentController],
  providers: [RecruitmentService, PrismaService],
  exports: [RecruitmentService],
})
export class RecruitmentModule {}