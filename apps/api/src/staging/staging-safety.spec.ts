import { assertBootstrapAuthorization, assertStagingTarget, hashBootstrapSecret, StagingSafetyError } from './staging-safety';
import { createHash, randomBytes, X509Certificate } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rootCertificates } from 'node:tls';

const tempCaDir = mkdtempSync(join(tmpdir(), 'people-pilot-staging-ca-'));
const caPem = rootCertificates.find((certificate) => new X509Certificate(certificate).ca);
if (!caPem) throw new Error('No trusted CA available for staging URL tests');
const caPath = join(tempCaDir, 'staging-ca.pem');
writeFileSync(caPath, caPem, { mode: 0o600 });
const testDbPassword = randomBytes(24).toString('hex');

afterAll(() => rmSync(tempCaDir, { recursive: true, force: true }));

const valid = () => ({
  NODE_ENV: 'production',
  DEPLOYMENT_ENV: 'staging',
  STAGING_DATABASE_HOST: 'staging-db.example.net',
  STAGING_DATABASE_PORT: '5432',
  STAGING_DATABASE_CA_SHA256: createHash('sha256').update(caPem).digest('hex'),
  DATABASE_URL: `postgresql://staging:${testDbPassword}@staging-db.example.net:5432/peoplepilot_staging?sslmode=require&sslaccept=strict&sslcert=${encodeURIComponent(caPath)}`,
});

describe('staging command safety', () => {
  it('accepts only the named staging database at the pinned TLS host', () => {
    expect(assertStagingTarget(valid()).hostname).toBe('staging-db.example.net');
  });

  it.each([
    { NODE_ENV: 'production', DEPLOYMENT_ENV: 'production' },
    { STAGING_DATABASE_HOST: ' staging-db.example.net ' },
    { DATABASE_URL: `postgresql://staging:${testDbPassword}@staging-db.example.net/peoplepilot_staging?sslmode=require&sslaccept=strict&sslcert=${encodeURIComponent(caPath)}` },
    { DATABASE_URL: `postgresql://staging:${testDbPassword}@staging-db.example.net:5432/hrm_dev?sslmode=require&sslaccept=strict&sslcert=${encodeURIComponent(caPath)}` },
    { DATABASE_URL: `postgresql://staging:${testDbPassword}@other-db.example.net:5432/peoplepilot_staging?sslmode=require&sslaccept=strict&sslcert=${encodeURIComponent(caPath)}` },
    { DATABASE_URL: `postgresql://staging:${testDbPassword}@staging-db.example.net:5432/peoplepilot_staging?sslmode=verify-full&sslaccept=strict&sslcert=${encodeURIComponent(caPath)}` },
    { DATABASE_URL: `postgresql://staging:${testDbPassword}@staging-db.example.net:5432/peoplepilot_staging?sslmode=require&sslaccept=accept_invalid_certs&sslcert=${encodeURIComponent(caPath)}` },
    { DATABASE_URL: `postgresql://staging:${testDbPassword}@staging-db.example.net:5432/peoplepilot_staging?sslmode=require&sslaccept=strict&sslcert=${encodeURIComponent(caPath)}&host=%2Fvar%2Frun%2Fpostgresql` },
    { DATABASE_URL: `postgresql://staging:${testDbPassword}@staging-db.example.net:5432/peoplepilot_staging?sslmode=require&sslaccept=strict&sslaccept=accept_invalid_certs&sslcert=${encodeURIComponent(caPath)}` },
    { DATABASE_URL: `postgresql://staging:${testDbPassword}@staging-db.example.net:5433/peoplepilot_staging?sslmode=require&sslaccept=strict&sslcert=${encodeURIComponent(caPath)}` },
    { DATABASE_URL: `postgresql://staging:${testDbPassword}@staging-db.example.net:5432/%68rm_dev?sslmode=require&sslaccept=strict&sslcert=${encodeURIComponent(caPath)}` },
  ])('rejects an unsafe or unverified target', (override) => {
    expect(() => assertStagingTarget({ ...valid(), ...override })).toThrow(StagingSafetyError);
  });

  it('rejects a malformed CA file before constructing a database client', () => {
    const badCaPath = join(tempCaDir, 'not-a-ca.pem');
    writeFileSync(badCaPath, 'not a certificate');
    const url = new URL(valid().DATABASE_URL);
    url.searchParams.set('sslcert', badCaPath);
    expect(() => assertStagingTarget({ ...valid(), DATABASE_URL: url.toString() })).toThrow('readable CA certificate');
  });

  it('rejects a CA file that does not match the separately pinned certificate digest', () => {
    expect(() => assertStagingTarget({ ...valid(), STAGING_DATABASE_CA_SHA256: randomBytes(32).toString('hex') })).toThrow('readable CA certificate');
  });

  it('compares explicit bootstrap authorization in constant time', () => {
    const secret = randomBytes(48).toString('base64url');
    expect(() => assertBootstrapAuthorization({ STAGING_ADMIN_BOOTSTRAP_SECRET: secret, STAGING_ADMIN_BOOTSTRAP_SECRET_SHA256: hashBootstrapSecret(secret) })).not.toThrow();
    expect(() => assertBootstrapAuthorization({ STAGING_ADMIN_BOOTSTRAP_SECRET: secret, STAGING_ADMIN_BOOTSTRAP_SECRET_SHA256: hashBootstrapSecret('a-different-one-time-secret-value') })).toThrow(StagingSafetyError);
  });
});
