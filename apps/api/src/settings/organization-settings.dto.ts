import {
  IsBoolean,
  MaxLength,
  IsOptional,
  IsString,
} from 'class-validator';

export class OrganizationSettingsDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  companyName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  timezone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  locale?: string;

  @IsOptional()
  @IsBoolean()
  branchManagement?: boolean;

  @IsOptional()
  @IsBoolean()
  departmentManagement?: boolean;

  @IsOptional()
  @IsBoolean()
  designationManagement?: boolean;

  @IsOptional()
  @IsBoolean()
  employeeConfiguration?: boolean;

  @IsOptional()
  @IsBoolean()
  workSchedules?: boolean;

  @IsOptional()
  @IsBoolean()
  shiftManagement?: boolean;

  @IsOptional()
  @IsBoolean()
  attendancePolicies?: boolean;

  @IsOptional()
  @IsBoolean()
  leavePolicies?: boolean;

  @IsOptional()
  @IsBoolean()
  holidayCalendar?: boolean;

  @IsOptional()
  @IsBoolean()
  payrollConfiguration?: boolean;

  @IsOptional()
  @IsBoolean()
  recruitmentConfiguration?: boolean;

  @IsOptional()
  @IsBoolean()
  userInvitations?: boolean;

  @IsOptional()
  @IsBoolean()
  rolePermissionManagement?: boolean;

  @IsOptional()
  @IsBoolean()
  notificationConfiguration?: boolean;

  @IsOptional()
  @IsBoolean()
  organizationSecurity?: boolean;

  @IsOptional()
  @IsBoolean()
  subscriptionBilling?: boolean;

  @IsOptional()
  @IsBoolean()
  auditLogs?: boolean;
}
