import { createHash, randomBytes, X509Certificate } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rootCertificates } from 'node:tls';

export function makeStagingTestEnvironment() {
  const directory = mkdtempSync(join(tmpdir(), 'people-pilot-staging-test-'));
  const ca = rootCertificates.find((certificate) => new X509Certificate(certificate).ca);
  if (!ca) throw new Error('No trusted CA available for staging configuration tests');
  const caPath = join(directory, 'staging-ca.pem');
  writeFileSync(caPath, ca, { mode: 0o600 });
  const env = {
    NODE_ENV: 'production',
    DEPLOYMENT_ENV: 'staging',
    STAGING_DATABASE_HOST: 'staging-db.example.net',
    STAGING_DATABASE_PORT: '5432',
    STAGING_DATABASE_CA_SHA256: createHash('sha256').update(ca).digest('hex'),
    DATABASE_URL: `postgresql://staging:${randomBytes(24).toString('hex')}@staging-db.example.net:5432/peoplepilot_staging?sslmode=require&sslaccept=strict&sslcert=${encodeURIComponent(caPath)}`,
  };
  return { env, cleanup: () => rmSync(directory, { recursive: true, force: true }) };
}
