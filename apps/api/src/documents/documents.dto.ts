import { Type } from 'class-transformer';
import { IsBoolean, IsDateString, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';

export const DOCUMENT_CATEGORIES = ['PERSONAL', 'PROFESSIONAL', 'EDUCATIONAL', 'EMPLOYMENT', 'BANKING_PAYROLL', 'OTHER'] as const;
export type DocumentCategory = typeof DOCUMENT_CATEGORIES[number];
export const EMPLOYMENT_TYPES = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN', 'SEASONAL'] as const;
export type EmploymentType = typeof EMPLOYMENT_TYPES[number];

export class CreateDocumentTypeDto {
  @IsString() @MinLength(2) @MaxLength(120) name!: string;
  @IsIn(DOCUMENT_CATEGORIES) category!: DocumentCategory;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsOptional() @Type(() => Boolean) @IsBoolean() isSensitive?: boolean;
  @IsOptional() @Type(() => Boolean) @IsBoolean() employeeCanUpload?: boolean;
  @IsOptional() @Type(() => Boolean) @IsBoolean() requiresExpiry?: boolean;
}

export class UpdateDocumentTypeDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string | null;
  @IsOptional() @Type(() => Boolean) @IsBoolean() isActive?: boolean;
  @IsOptional() @Type(() => Boolean) @IsBoolean() isSensitive?: boolean;
  @IsOptional() @Type(() => Boolean) @IsBoolean() employeeCanUpload?: boolean;
  @IsOptional() @Type(() => Boolean) @IsBoolean() requiresExpiry?: boolean;
}

export class UpsertDocumentRequirementDto {
  @IsUUID() documentTypeId!: string;
  @IsOptional() @IsUUID() departmentId?: string | null;
  @IsOptional() @IsUUID() designationId?: string | null;
  @IsOptional() @IsIn(EMPLOYMENT_TYPES) employmentType?: EmploymentType | null;
  @IsOptional() @IsString() @MaxLength(80) onboardingStage?: string | null;
  @Type(() => Boolean) @IsBoolean() isRequired!: boolean;
}

export class UploadDocumentDto {
  @IsOptional() @IsDateString() expiryDate?: string;
}

export class ReviewDocumentDto {
  @IsIn(['APPROVED', 'REJECTED', 'RESUBMISSION_REQUIRED']) status!: 'APPROVED' | 'REJECTED' | 'RESUBMISSION_REQUIRED';
  @IsOptional() @IsString() @MaxLength(2000) remarks?: string;
}

export class EmployeeDocumentQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
  @IsOptional() @IsString() @MaxLength(120) search?: string;
  @IsOptional() @IsIn(['all', 'complete', 'incomplete']) completion?: 'all' | 'complete' | 'incomplete';
  @IsOptional() @IsIn(DOCUMENT_CATEGORIES) category?: DocumentCategory;
  @IsOptional() @IsIn(['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'RESUBMISSION_REQUIRED', 'EXPIRED']) status?: string;
}
