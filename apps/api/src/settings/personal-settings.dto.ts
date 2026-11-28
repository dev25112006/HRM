import {
  MaxLength,
  Matches,
  IsOptional,
  IsString,
} from 'class-validator';

export class PersonalSettingsDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Matches(/\S/)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Matches(/\S/)
  lastName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  timeZone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  locale?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @Matches(/^$|^https?:\/\//i, { message: 'profilePhoto must be an HTTP or HTTPS URL' })
  profilePhoto?: string;
}
