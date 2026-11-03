import { IsOptional, IsUUID, IsString } from 'class-validator';

export class CheckOutDto {
  @IsOptional()
  @IsUUID()
  employeeId?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
