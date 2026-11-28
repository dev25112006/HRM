import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateEmployeeDto } from './create-employee.dto';
import { UpdateEmployeeDto } from './update-employee.dto';

describe('employee name DTO validation', () => {
  const createPayload = {
    firstName: 'Ada',
    lastName: 'Lovelace',
    workEmail: 'ada@example.com',
    hireDate: '2024-01-01',
    employmentType: 'FULL_TIME',
  };

  it.each([
    ['firstName', ''],
    ['firstName', '   '],
    ['lastName', ''],
    ['lastName', '   '],
  ])('rejects empty or whitespace-only create %s', async (field, value) => {
    const dto = plainToInstance(CreateEmployeeDto, { ...createPayload, [field]: value });
    const errors = await validate(dto);

    expect(errors.some((error) => error.property === field)).toBe(true);
  });

  it.each(['firstName', 'lastName'])('keeps create %s required', async (field) => {
    const { firstName, lastName, ...requiredFields } = createPayload;
    const payload =
      field === 'firstName'
        ? { lastName, ...requiredFields }
        : { firstName, ...requiredFields };
    const dto = plainToInstance(CreateEmployeeDto, payload);
    const errors = await validate(dto);

    expect(errors.some((error) => error.property === field)).toBe(true);
  });

  it('allows omitted names in a partial update', async () => {
    const errors = await validate(plainToInstance(UpdateEmployeeDto, {}));

    expect(errors).toHaveLength(0);
  });

  it.each([
    ['firstName', ''],
    ['firstName', '   '],
    ['lastName', ''],
    ['lastName', '   '],
  ])('rejects empty or whitespace-only update %s', async (field, value) => {
    const dto = plainToInstance(UpdateEmployeeDto, { [field]: value });
    const errors = await validate(dto);

    expect(errors.some((error) => error.property === field)).toBe(true);
  });

  it('accepts valid names for create and update', async () => {
    const createErrors = await validate(plainToInstance(CreateEmployeeDto, createPayload));
    const updateErrors = await validate(
      plainToInstance(UpdateEmployeeDto, { firstName: 'Ada', lastName: 'Lovelace' }),
    );

    expect(createErrors).toHaveLength(0);
    expect(updateErrors).toHaveLength(0);
  });
});
