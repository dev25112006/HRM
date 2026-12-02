import { Module } from '@nestjs/common';
import { DocumentsModule } from '../documents/documents.module';
import { AssetsController, HelpdeskController, TrainingController } from './employee-experience.controller';
import { EmployeeExperienceService } from './employee-experience.service';

@Module({ imports: [DocumentsModule], controllers: [TrainingController, HelpdeskController, AssetsController], providers: [EmployeeExperienceService], exports: [EmployeeExperienceService] })
export class EmployeeExperienceModule {}
