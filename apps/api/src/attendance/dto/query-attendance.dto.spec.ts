import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { QueryAttendanceDto } from './query-attendance.dto';

describe('QueryAttendanceDto', () => {
  it('transforms and validates pagination', async () => {
    const dto = plainToInstance(QueryAttendanceDto, { page: '2', pageSize: '10' });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
    expect(dto.page).toBe(2);
    expect(dto.pageSize).toBe(10);
  });

  it('rejects invalid pagination', async () => {
    const dto = plainToInstance(QueryAttendanceDto, { page: '0', pageSize: '101' });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects non-integer pagination', async () => {
    const dto = plainToInstance(QueryAttendanceDto, { page: '1.5' });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});