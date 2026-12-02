import { Module } from '@nestjs/common';
import { RecruitmentController } from './recruitment.controller';
import { RecruitmentService } from './recruitment.service';
import { PublicRecruitmentController } from './public-recruitment.controller';
import { PublicRecruitmentService } from './public-recruitment.service';
import { DocumentsModule } from '../documents/documents.module';

@Module({
  imports: [DocumentsModule],
  controllers: [RecruitmentController, PublicRecruitmentController],
  providers: [RecruitmentService, PublicRecruitmentService],
  exports: [RecruitmentService],
})
export class RecruitmentModule {}
