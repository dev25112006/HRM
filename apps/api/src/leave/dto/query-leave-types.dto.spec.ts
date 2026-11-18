import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { QueryLeaveTypesDto } from './query-leave-types.dto';

describe('QueryLeaveTypesDto', () => {
  it.each([
    ['true', true],
    ['false', false],
  ])('parses %s as a boolean', (input, expected) => {
    const dto = plainToInstance(QueryLeaveTypesDto, { activeOnly: input });
    expect(dto.activeOnly).toBe(expected);
    expect(validateSync(dto)).toHaveLength(0);
  });

  it('rejects unrecognized boolean query values', () => {
    const dto = plainToInstance(QueryLeaveTypesDto, { includeInactive: 'no' });
    expect(validateSync(dto).some((error) => error.property === 'includeInactive')).toBe(true);
  });
});
