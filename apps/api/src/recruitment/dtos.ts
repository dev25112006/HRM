export interface CreateJobOpeningDto {
  title: string;
  description?: string;
  location?: string;
  departmentId?: string;
  designationId?: string;
  vacancyCount?: number;
  hireBy?: Date;
  status?: 'PENDING' | 'ACTIVE' | 'CLOSED';
  isPublished?: boolean;
}

export interface UpdateJobOpeningDto {
  title?: string;
  description?: string;
  location?: string;
  departmentId?: string;
  designationId?: string;
  vacancyCount?: number;
  hireBy?: Date;
  status?: 'PENDING' | 'ACTIVE' | 'CLOSED';
  isPublished?: boolean;
}

export interface JobQueryDto {
  search?: string;
  status?: string;
  isPublished?: boolean;
  isArchived?: boolean;
  page?: number;
  pageSize?: number;
}

export interface CreateCandidateDto {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  source?: string;
  sourceReference?: string;
  currentTitle?: string;
  currentCompany?: string;
  currentSalary?: number;
  experienceYears?: number;
  noticePeriod?: string;
  skills?: string[];
  education?: any;
  isActive?: boolean;
}

export interface UpdateCandidateDto {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  source?: string;
  sourceReference?: string;
  currentTitle?: string;
  currentCompany?: string;
  currentSalary?: number;
  experienceYears?: number;
  noticePeriod?: string;
  skills?: string[];
  education?: any;
  isActive?: boolean;
}

export interface CandidateQueryDto {
  search?: string;
  isActive?: boolean;
  page?: number;
  pageSize?: number;
}

export interface CreateApplicationDto {
  candidateId: string;
  jobOpeningId: string;
}

export interface UpdateStageDto {
  stage: 'APPLIED' | 'SCREENING' | 'SHORTLISTED' | 'INTERVIEW' | 'SELECTED' | 'OFFER_RELEASED' | 'HIRED' | 'REJECTED' | 'WITHDRAWN';
  recruiterId?: string;
}

export interface RejectWithdrawDto {
  rejectionReason?: string;
}

export interface ScheduleInterviewDto {
  jobOpeningId?: string;
  applicationId?: string;
  candidateId: string;
  title: string;
  description?: string;
  round?: number;
  scheduledAt: Date;
  mode: 'video' | 'phone' | 'in-person';
  locationOrLink?: string;
  interviewerIds?: string[];
}

export interface UpdateInterviewDto {
  title?: string;
  description?: string;
  round?: number;
  scheduledAt?: Date;
  mode?: 'video' | 'phone' | 'in-person';
  locationOrLink?: string;
  interviewerIds?: string[];
  status?: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
}

export interface CreateInterviewFeedbackDto {
  rating: number;
  feedback?: string;
  strengths?: string;
  areasForImprovement?: string;
  results?: string;
}

export interface CreateJobOfferDto {
  candidateId: string;
  jobOpeningId?: string;
  designation: string;
  salary: number;
  joiningDate: Date;
  expiryDate: Date;
}

export interface UpdateOfferDto {
  designation?: string;
  salary?: number;
  joiningDate?: Date;
  expiryDate?: Date;
  status?: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';
}