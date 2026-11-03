import { IsOptional, IsString } from 'class-validator';

export class CancelLeaveDto {
  @IsOptional()
  @IsString()
  reason?: string;
}
