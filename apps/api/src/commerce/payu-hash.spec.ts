import { createHash } from 'node:crypto';
import { payuCommandHash, payuRequestHash, payuResponseHash, safelyMatchesPayuHash } from './payu-hash';

const digest = (value: string) => createHash('sha512').update(value, 'utf8').digest('hex');

describe('PayU Hosted Checkout SHA-512 hashes', () => {
  it('uses the documented request field order and five empty UDF separators', () => {
    const fields = { key: 'test-key', txnid: 'txn-1', amount: '125.00', productinfo: 'HRM', firstname: 'Dev', email: 'dev@example.test', udf1: 'order-1' };
    expect(payuRequestHash(fields, 'test-salt')).toBe(digest('test-key|txn-1|125.00|HRM|Dev|dev@example.test|order-1||||||||||test-salt'));
  });

  it('hashes command API requests using key, command, variable, and salt', () => {
    expect(payuCommandHash('test-key', 'verify_payment', 'txn-1', 'test-salt')).toBe(digest('test-key|verify_payment|txn-1|test-salt'));
  });

  it('uses reverse response hashing with optional UDFs and compares in constant time', () => {
    const fields = { status: 'success', key: 'test-key', txnid: 'txn-1', amount: '125.00', productinfo: 'HRM', firstname: 'Dev', email: 'dev@example.test', udf1: 'order-1', udf2: '', udf3: '', udf4: '', udf5: '' };
    const expected = digest('test-salt|success||||||||||order-1|dev@example.test|Dev|HRM|125.00|txn-1|test-key');
    const hash = payuResponseHash(fields, 'test-salt');
    expect(hash).toBe(expected);
    expect(safelyMatchesPayuHash(hash, expected)).toBe(true);
    const altered = `${expected.slice(0, -1)}${expected.endsWith('0') ? '1' : '0'}`;
    expect(safelyMatchesPayuHash(hash, altered)).toBe(false);
    expect(safelyMatchesPayuHash(hash, expected.toUpperCase())).toBe(false);
    expect(safelyMatchesPayuHash(hash, 'bad')).toBe(false);
  });

  it('includes documented additional charge and split fields when present', () => {
    const fields = { status: 'success', key: 'test-key', txnid: 'txn-1', amount: '125.00', productinfo: 'HRM', firstname: 'Dev', email: 'dev@example.test', additional_charges: '2.50', splitInfo: '{"splitStatus":"captured"}' };
    const expected = digest('2.50|test-salt|success|{"splitStatus":"captured"}|||||||||||dev@example.test|Dev|HRM|125.00|txn-1|test-key');
    expect(payuResponseHash(fields, 'test-salt')).toBe(expected);
  });
});
