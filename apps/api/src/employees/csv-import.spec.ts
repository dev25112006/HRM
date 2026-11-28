import { BadRequestException } from '@nestjs/common';
import { parseEmployeeCsv } from './csv-import';

describe('parseEmployeeCsv', () => {
  it('parses a valid row and escaped comma inside a quoted value', () => {
    const parsed = parseEmployeeCsv('firstName,lastName,workEmail,hireDate,employmentType\n"Asha, M",Shah,asha@example.com,2026-01-15,FULL_TIME\n');
    expect(parsed).toEqual([{ firstName: 'Asha, M', lastName: 'Shah', workEmail: 'asha@example.com', hireDate: '2026-01-15', employmentType: 'FULL_TIME' }]);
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
