import { BadRequestException } from '@nestjs/common';
import { parseXlsx } from '../common/tabular-files';
import { UploadedFile } from '../common/uploaded-file';

export function parseEmployeeCsv(input: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], field = '', quoted = false;
  for (let i = 0; i < input.length; i += 1) {
    const char = input[i]!;
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') { field += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field.length === 0) quoted = true;
    else if (char === ',') { row.push(field.trim()); field = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i += 1;
      row.push(field.trim()); field = '';
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
    } else field += char;
  }
  if (quoted) throw new BadRequestException('CSV contains an unterminated quoted field');
  row.push(field.trim()); if (row.some((cell) => cell !== '')) rows.push(row);
  if (rows.length < 2) throw new BadRequestException('CSV must include a header and at least one employee row');
  const headers = rows[0]!.map((header) => header.replace(/^\uFEFF/, '').trim());
  if (headers.some((header) => !header) || new Set(headers).size !== headers.length) throw new BadRequestException('CSV headers must be non-empty and unique');
  const required = ['firstName', 'lastName', 'workEmail', 'hireDate', 'employmentType'];
  const missing = required.filter((header) => !headers.includes(header));
  if (missing.length) throw new BadRequestException(`Missing required CSV columns: ${missing.join(', ')}`);
  if (headers.some((header) => !FIELDS.has(header))) throw new BadRequestException(`Unsupported CSV column: ${headers.find((header) => !FIELDS.has(header))}`);
  if (rows.length > 1001) throw new BadRequestException('CSV is limited to 1,000 employee rows per request');
  return rows.slice(1).map((cells, index) => {
    if (cells.length !== headers.length) throw new BadRequestException(`Row ${index + 2} has ${cells.length} columns; expected ${headers.length}`);
    return Object.fromEntries(headers.map((header, column) => [header, cells[column] ?? '']));
  });
}

export const EMPLOYEE_CSV_HEADERS = ['firstName', 'lastName', 'middleName', 'workEmail', 'personalEmail', 'phone', 'employeeId', 'departmentId', 'designationId', 'branchId', 'hireDate', 'employmentType', 'employmentStatus', 'dateOfBirth', 'gender', 'nationality', 'managerId'];
const FIELDS = new Set(EMPLOYEE_CSV_HEADERS);

export function parseEmployeeFile(file?: UploadedFile): Record<string, string>[] {
  if (!file?.buffer?.length || file.size > 5 * 1024 * 1024) throw new BadRequestException('Upload a CSV or XLSX file no larger than 5 MB');
  const name = file.originalname.toLowerCase();
  if (name.endsWith('.csv') && ['text/csv', 'application/vnd.ms-excel', 'application/csv', 'text/plain'].includes(file.mimetype)) {
    const input = file.buffer.toString('utf8');
    if (input.includes('\u0000')) throw new BadRequestException('CSV contains invalid binary data');
    return parseEmployeeCsv(input);
  }
  if (name.endsWith('.xlsx') && ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/octet-stream'].includes(file.mimetype)) {
    const table = parseXlsx(file.buffer);
    const serialize = (value: string) => `"${value.replace(/"/g, '""')}"`;
    return parseEmployeeCsv([table.headers, ...table.rows].map((row) => row.map(serialize).join(',')).join('\n'));
  }
  throw new BadRequestException('Upload a valid .csv or .xlsx employee file');
}
