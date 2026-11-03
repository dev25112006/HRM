import { IsOptional, IsUUID, IsEnum, IsString, registerDecorator, ValidationOptions } from 'class-validator';
import { AttendanceSource } from '@prisma/client';

function IsCalendarDate(validationOptions?: ValidationOptions) {
  return (object: object, propertyName: string) => {
    registerDecorator({
      name: 'isCalendarDate',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown) {
          if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
          const [year, month, day] = value.split('-').map(Number) as [number, number, number];
          const date = new Date(Date.UTC(year, month - 1, day));
          return (
            date.getUTCFullYear() === year &&
            date.getUTCMonth() === month - 1 &&
            date.getUTCDate() === day
          );
        },
        defaultMessage() {
          return 'date must be a valid calendar date (YYYY-MM-DD)';
        },
      },
    });
  };
}


export class CheckInDto {
  @IsOptional()
  @IsUUID()
  employeeId?: string;

  @IsOptional()
  @IsEnum(AttendanceSource)
  source?: AttendanceSource;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsCalendarDate()

  date?: string;
}
