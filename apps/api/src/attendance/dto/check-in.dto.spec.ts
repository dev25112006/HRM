import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CheckInDto } from './check-in.dto';

describe('CheckInDto', () => {
  it('accepts a valid ISO date', async () => {
    const dto = plainToInstance(CheckInDto, { date: '2024-02-29' });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejects a malformed date', async () => {
    const dto = plainToInstance(CheckInDto, { date: '2024-2-2' });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects an impossible calendar date', async () => {
    const dto = plainToInstance(CheckInDto, { date: '2023-02-29' });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});