import { BadRequestException } from '@nestjs/common';
import { parseEmployeeCsv } from './csv-import';

describe('parseEmployeeCsv', () => {
  it('parses a valid row and escaped comma inside a quoted value', () => {
    const parsed = parseEmployeeCsv('firstName,lastName,workEmail,hireDate,employmentType\n"Asha, M",Shah,asha@example.com,2026-01-15,FULL_TIME\n');
    expect(parsed).toEqual([{ firstName: 'Asha, M', lastName: 'Shah', workEmail: 'asha@example.com', hireDate: '2026-01-15', employmentType: 'FULL_TIME' }]);
  });

  it('accepts the documented employeeId column and preserves blank optional fields', () => {
    // Correct the shifted commas in the pasted sample so the email and employee ID
    // occupy their documented workEmail and employeeId columns.
    const csv = 'firstName,lastName,middleName,workEmail,personalEmail,phone,employeeId,departmentId,designationId,branchId,hireDate,employmentType,employmentStatus,dateOfBirth,gender,nationality,managerId\nAsha,Shah,,asha@example.com,,,EMP-1001,,,,2026-01-15,FULL_TIME,ACTIVE,,,,\n';
    const [row] = parseEmployeeCsv(csv);
    expect(row?.employeeId).toBe('EMP-1001');
    expect(row?.workEmail).toBe('asha@example.com');
    expect(row?.departmentId).toBe('');
  });

  it('rejects files with missing required columns', () => {
    expect(() => parseEmployeeCsv('firstName,lastName\nAsha,Shah')).toThrow(BadRequestException);
  });

  it('rejects malformed row widths', () => {
    expect(() => parseEmployeeCsv('firstName,lastName,workEmail,hireDate,employmentType\nAsha,Shah')).toThrow('expected 5');
  });

  it('bounds a file to one thousand employee rows', () => {
    const rows = Array.from({ length: 1001 }, () => 'Asha,Shah,asha@example.com,2026-01-15,FULL_TIME').join('\n');
    expect(() => parseEmployeeCsv(`firstName,lastName,workEmail,hireDate,employmentType\n${rows}`)).toThrow('limited to 1,000');
  });
});
