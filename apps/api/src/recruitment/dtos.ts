import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Matches,
  Min,
  MinLength,
} from 'class-validator';

const APPLICATION_STAGES = [
  'APPLIED',
  'SCREENING',
  'SHORTLISTED',
  'INTERVIEW',
  'SELECTED',
  'OFFER_RELEASED',
  'HIRED',
  'REJECTED',
  'WITHDRAWN',
] as const;

export class CreateJobOpeningDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  location?: string;

  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @IsOptional()
  @IsUUID()
  designationId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  vacancyCount?: number;

  @IsOptional()
  @IsDateString()
  hireBy?: string;

  @IsOptional()
  @IsIn(['PENDING', 'ACTIVE', 'CLOSED'])
  status?: 'PENDING' | 'ACTIVE' | 'CLOSED';

  @IsOptional()
  @Transform(({ value }) => value === 'true' ? true : value === 'false' ? false : value)
  @IsBoolean()
  publicVisible?: boolean;

  @IsOptional() @IsDateString() expiresAt?: string;
  @IsOptional() @IsString() @MaxLength(10000) responsibilities?: string;
  @IsOptional() @IsString() @MaxLength(10000) requirements?: string;
  @IsOptional() @IsString() @MaxLength(10000) qualifications?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) skills?: string[];
  @IsOptional() @IsIn(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN', 'SEASONAL']) employmentType?: string;
  @IsOptional() @Transform(({ value }) => value === 'true' ? true : value === 'false' ? false : value) @IsBoolean() salaryVisible?: boolean;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) salaryMinimum?: number;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) salaryMaximum?: number;
  @IsOptional() @IsString() @Matches(/^[A-Z]{3}$/) salaryCurrency?: string;
}

export class UpdateJobOpeningDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  location?: string;

  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @IsOptional()
  @IsUUID()
  designationId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  vacancyCount?: number;

  @IsOptional()
  @IsDateString()
  hireBy?: string;

  @IsOptional()
  @IsIn(['PENDING', 'ACTIVE', 'CLOSED'])
  status?: 'PENDING' | 'ACTIVE' | 'CLOSED';

  @IsOptional()
  @Transform(({ value }) => value === 'true' ? true : value === 'false' ? false : value)
  @IsBoolean()
  publicVisible?: boolean;

  @IsOptional() @IsDateString() expiresAt?: string;
  @IsOptional() @IsString() @MaxLength(10000) responsibilities?: string;
  @IsOptional() @IsString() @MaxLength(10000) requirements?: string;
  @IsOptional() @IsString() @MaxLength(10000) qualifications?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) skills?: string[];
  @IsOptional() @IsIn(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN', 'SEASONAL']) employmentType?: string;
  @IsOptional() @Transform(({ value }) => value === 'true' ? true : value === 'false' ? false : value) @IsBoolean() salaryVisible?: boolean;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) salaryMinimum?: number;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) salaryMaximum?: number;
  @IsOptional() @IsString() @Matches(/^[A-Z]{3}$/) salaryCurrency?: string;
}

export class JobQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  search?: string;

  @IsOptional()
  @IsIn(['PENDING', 'ACTIVE', 'CLOSED'])
  status?: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' ? true : value === 'false' ? false : value)
  @IsBoolean()
  isPublished?: boolean;

  @IsOptional()
  @Transform(({ value }) => value === 'true' ? true : value === 'false' ? false : value)
  @IsBoolean()
  isArchived?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;
}

export class CreateCandidateDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  firstName!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  lastName!: string;

  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  source?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  sourceReference?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  currentTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  currentCompany?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  currentSalary?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(80)
  experienceYears?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  noticePeriod?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];

  @IsOptional()
  @IsObject()
  education?: Record<string, unknown>;
}

export class UpdateCandidateDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  lastName?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  source?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  sourceReference?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  currentTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  currentCompany?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  currentSalary?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(80)
  experienceYears?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  noticePeriod?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];

  @IsOptional()
  @IsObject()
  education?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class CandidateQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  search?: string;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;
}

export class CreateApplicationDto {
  @IsUUID()
  candidateId!: string;

  @IsUUID()
  jobOpeningId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  notes?: string;
}

export class UpdateStageDto {
  @IsIn(APPLICATION_STAGES)
  stage!: (typeof APPLICATION_STAGES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  rejectionReason?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  notes?: string;
}

export class ScheduleInterviewDto {
  @IsUUID()
  applicationId!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  round = 1;

  @IsDateString()
  scheduledAt!: string;

  @IsIn(['video', 'phone', 'in-person'])
  mode!: 'video' | 'phone' | 'in-person';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  locationOrLink?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  interviewerIds?: string[];
}

export class UpdateInterviewDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  round?: number;

  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  @IsOptional()
  @IsIn(['video', 'phone', 'in-person'])
  mode?: 'video' | 'phone' | 'in-person';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  locationOrLink?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  interviewerIds?: string[];

  @IsOptional()
  @IsIn(['SCHEDULED', 'COMPLETED', 'CANCELLED'])
  status?: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
}

export class CreateInterviewFeedbackDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  feedback?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  strengths?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  areasForImprovement?: string;

  @IsOptional()
  @IsIn(['STRONG_YES', 'YES', 'MIXED', 'NO', 'STRONG_NO'])
  results?: string;
}

export class CreateJobOfferDto {
  @IsUUID()
  candidateId!: string;

  @IsOptional()
  @IsUUID()
  jobOpeningId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  designation!: string;

  @IsString()
  @Matches(/^(?:[1-9]\d{0,9}|0)(?:\.\d{1,2})?$/)
  salary!: string;

  @IsDateString()
  joiningDate!: string;

  @IsDateString()
  expiryDate!: string;
}

export class UpdateOfferDto {
  @IsIn(['ACCEPTED', 'REJECTED', 'WITHDRAWN'])
  status!: 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';
}

export class LinkOfferEmployeeDto {
  @IsUUID()
  employeeProfileId!: string;
}

export class InterviewQueryDto {
  @IsOptional()
  @IsIn(['SCHEDULED', 'COMPLETED', 'CANCELLED'])
  status?: string;

  @IsOptional()
  @IsUUID()
  applicationId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;
}

export class ApplicationQueryDto {
  @IsOptional()
  @IsUUID()
  jobOpeningId?: string;

  @IsOptional()
  @IsIn(APPLICATION_STAGES)
  stage?: string;
}
