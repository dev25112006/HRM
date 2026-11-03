import { IsEnum } from 'class-validator';
import { EmploymentStatus } from '@prisma/client';

export class UpdateStatusDto {
  @IsEnum(EmploymentStatus)
  status!: EmploymentStatus;
}
