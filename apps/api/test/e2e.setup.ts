import { config } from 'dotenv';
import { resolve } from 'node:path';

const repositoryRoot = resolve(__dirname, '..', '..', '..');
config({ path: resolve(repositoryRoot, '.env') });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('E2E preflight: DATABASE_URL is required');

const parsedUrl = new URL(databaseUrl);
const databaseName = decodeURIComponent(parsedUrl.pathname.replace(/^\/+/, ''));
if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(parsedUrl.hostname) || databaseName !== 'hrm_dev') {
  throw new Error('E2E preflight: tests are restricted to local hrm_dev');
}

if (process.env.NODE_ENV && process.env.NODE_ENV !== 'development' && process.env.NODE_ENV !== 'test') {
  throw new Error('E2E preflight: NODE_ENV must be development or test');
}

process.env.NODE_ENV = 'test';
