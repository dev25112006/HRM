import { createHash, timingSafeEqual } from 'node:crypto';

export type PayuFields = Record<string, unknown>;

function value(fields: PayuFields, key: string): string {
  const raw = fields[key];
  return raw === null || raw === undefined ? '' : String(raw);
}

export function payuRequestHash(fields: PayuFields, salt: string): string {
  const sequence = [
    value(fields, 'key'), value(fields, 'txnid'), value(fields, 'amount'),
    value(fields, 'productinfo'), value(fields, 'firstname'), value(fields, 'email'),
    value(fields, 'udf1'), value(fields, 'udf2'), value(fields, 'udf3'),
    value(fields, 'udf4'), value(fields, 'udf5'), '', '', '', '', '', salt,
  ];
  return createHash('sha512').update(sequence.join('|'), 'utf8').digest('hex');
}

export function payuCommandHash(key: string, command: string, variable: string, salt: string): string {
  return createHash('sha512').update(`${key}|${command}|${variable}|${salt}`, 'utf8').digest('hex');
}

export function payuResponseHash(fields: PayuFields, salt: string): string {
  const sequence = [
    ...(value(fields, 'additional_charges') ? [value(fields, 'additional_charges')] : []),
    salt,
    value(fields, 'status'),
    ...(value(fields, 'splitInfo') ? [value(fields, 'splitInfo')] : []),
    '', '', '', '', '',
    value(fields, 'udf5'), value(fields, 'udf4'), value(fields, 'udf3'),
    value(fields, 'udf2'), value(fields, 'udf1'), value(fields, 'email'),
    value(fields, 'firstname'), value(fields, 'productinfo'), value(fields, 'amount'),
    value(fields, 'txnid'), value(fields, 'key'),
  ];
  return createHash('sha512').update(sequence.join('|'), 'utf8').digest('hex');
}

export function safelyMatchesPayuHash(expectedHex: string, suppliedHex: string): boolean {
  if (!/^[a-f0-9]{128}$/.test(suppliedHex)) return false;
  const expected = Buffer.from(expectedHex, 'hex');
  const supplied = Buffer.from(suppliedHex, 'hex');
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}
