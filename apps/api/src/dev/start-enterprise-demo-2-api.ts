import { config } from 'dotenv';
import { resolve } from 'node:path';

const apiRoot = resolve(__dirname, '..', '..');
config({ path: resolve(apiRoot, '..', '..', '.env') });
const demoConfig = config({ path: resolve(apiRoot, '.env.demo-subscriptions.local'), override: true });
if (demoConfig.error) throw new Error('Enterprise Demo 2 local API config is unavailable.');

const databaseUrl = new URL(process.env.DATABASE_URL ?? '');
const databaseName = decodeURIComponent(databaseUrl.pathname.replace(/^\/+/, '')).toLowerCase();
if (process.env.NODE_ENV !== 'development' || process.env.ALLOW_PEOPLE_PILOT_DEMO_SEED !== 'YES' || !['localhost', '127.0.0.1', '[::1]'].includes(databaseUrl.hostname) || databaseName !== 'hrm_demo_subscriptions') {
  throw new Error('Refusing to start the demo API outside the exact authorized loopback hrm_demo_subscriptions database.');
}

// Bind to loopback and override the root .env database only in this process;
// never edit that file. The Enterprise Demo web app targets 4001 by default.
const port = Number(process.env.DEMO_API_PORT ?? 4001);
if (!Number.isInteger(port) || ![4000, 4001].includes(port)) throw new Error('DEMO_API_PORT must be 4000 or 4001.');
process.env.PORT = String(port);
process.env.API_PORT = String(port);
process.env.API_HOST = '127.0.0.1';
console.log(`Starting the local Enterprise Demo 2 API on 127.0.0.1:${port} using hrm_demo_subscriptions.`);
void import('../main');
