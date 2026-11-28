const path = require('node:path');
const { spawnSync } = require('node:child_process');
const dotenv = require('dotenv');

const apiRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(apiRoot, '..', '..');

dotenv.config({ path: path.join(repoRoot, '.env') });

const cliPath = require.resolve('prisma/build/index.js');
const result = spawnSync(process.execPath, [cliPath, ...process.argv.slice(2)], {
  cwd: apiRoot,
  env: process.env,
  stdio: 'inherit',
});

if (result.error) {
  process.stderr.write(`Could not start Prisma CLI: ${result.error.message}\n`);
  process.exit(1);
}

process.exit(result.status ?? 1);
