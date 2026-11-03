import { IsString } from 'class-validator';

export class RejectLeaveDto {
  @IsString()
  reason!: string;
}
