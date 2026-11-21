const path = require('node:path');
const fs = require('node:fs');
const { randomUUID, createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const dotenv = require('dotenv');
const { hasQueryEngine } = require('./prisma-platform.cjs');

const apiRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(apiRoot, '..', '..');

dotenv.config({ path: path.join(repoRoot, '.env') });

const command = process.argv[2];
const isGenerateCommand = command === 'generate' || command === 'generate-if-needed';
const clientEntry = require.resolve('@prisma/client', { paths: [apiRoot] });
const generatedClientDir = path.resolve(path.dirname(clientEntry), '..', '..', '.prisma', 'client');
const sourceSchemaPath = path.join(apiRoot, 'prisma', 'schema.prisma');
const lockPath = path.join(apiRoot, '.prisma-generate.lock');
const lockToken = randomUUID();

async function generatedClientIsCurrent() {
  try {
    const prismaPackagePath = require.resolve('prisma/package.json', { paths: [apiRoot] });
    const platformModulePath = require.resolve('@prisma/get-platform', { paths: [path.dirname(prismaPackagePath)] });
    const { getBinaryTargetForCurrentPlatform } = require(platformModulePath);
    const binaryTarget = await getBinaryTargetForCurrentPlatform();
    const sourceSchema = fs.statSync(sourceSchemaPath);
    const generatedSchemaPath = path.join(generatedClientDir, 'schema.prisma');
    const generatedIndexPath = path.join(generatedClientDir, 'index.js');
    const generatedPackagePath = path.join(generatedClientDir, 'package.json');
    const generatedSchema = fs.statSync(generatedSchemaPath);
    const generatedIndex = fs.readFileSync(generatedIndexPath, 'utf8');
    const generatedPackage = JSON.parse(fs.readFileSync(generatedPackagePath, 'utf8'));
    const clientVersion = require('@prisma/client/package.json').version;
    const prismaVersion = require('prisma/package.json').version;
    const generatedSchemaHash = createHash('sha256').update(fs.readFileSync(generatedSchemaPath)).digest('hex');
    const packageHash = typeof generatedPackage.name === 'string'
      ? generatedPackage.name.match(/^prisma-client-([a-f\d]{64})$/i)?.[1]
      : undefined;

    return sourceSchema.mtimeMs <= generatedSchema.mtimeMs
      && clientVersion === prismaVersion
      && generatedIndex.includes(`client: "${clientVersion}"`)
      && packageHash?.toLowerCase() === generatedSchemaHash
      && hasQueryEngine(generatedClientDir, binaryTarget);
  } catch {
    return false;
  }
}

function processIsAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if (error && error.code === 'ESRCH') return false;
    return true;
  }
}

function acquireGenerationLock() {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const descriptor = fs.openSync(lockPath, 'wx');
      fs.writeFileSync(descriptor, JSON.stringify({ pid: process.pid, token: lockToken }));
      fs.closeSync(descriptor);
      return;
    } catch (error) {
      if (!error || error.code !== 'EEXIST') throw error;
    }

    let existing;
    try {
      existing = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    } catch {
      throw new Error(`A Prisma generation lock exists at ${lockPath} but cannot be validated; refusing to generate concurrently.`);
    }
    if (!Number.isSafeInteger(existing.pid) || existing.pid < 1 || typeof existing.token !== 'string') {
      throw new Error(`An invalid Prisma generation lock exists at ${lockPath}; refusing to generate concurrently.`);
    }
    if (processIsAlive(existing.pid)) {
      throw new Error(`Prisma Client generation is already running (PID ${existing.pid}); refusing to start a concurrent generator.`);
    }

    const staleLockPath = `${lockPath}.stale-${lockToken}`;
    try {
      fs.renameSync(lockPath, staleLockPath);
    } catch (error) {
      if (error && error.code === 'ENOENT') continue;
      throw error;
    }
    try {
      const stale = JSON.parse(fs.readFileSync(staleLockPath, 'utf8'));
      if (stale.pid === existing.pid && stale.token === existing.token) fs.unlinkSync(staleLockPath);
      else if (!fs.existsSync(lockPath)) fs.renameSync(staleLockPath, lockPath);
    } catch (error) {
      if (fs.existsSync(staleLockPath) && !fs.existsSync(lockPath)) fs.renameSync(staleLockPath, lockPath);
      if (!error || error.code !== 'ENOENT') throw error;
    }
  }
  throw new Error('Could not acquire the Prisma generation lock after retrying.');
}

function releaseGenerationLock() {
  try {
    const existing = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    if (existing.pid === process.pid && existing.token === lockToken) fs.unlinkSync(lockPath);
  } catch {
    // The lock may already have been recovered after an abnormal shutdown.
  }
}

async function main() {
  if (command === 'generate-if-needed' && await generatedClientIsCurrent()) {
    process.stdout.write('Prisma Client is current; skipping generation.\n');
    return 0;
  }

  if (isGenerateCommand) acquireGenerationLock();
  const cliPath = require.resolve('prisma/build/index.js');
  const cliArgs = command === 'generate-if-needed' ? ['generate'] : process.argv.slice(2);
  const result = spawnSync(process.execPath, [cliPath, ...cliArgs], {
    cwd: apiRoot,
    env: process.env,
    stdio: 'inherit',
  });

  if (isGenerateCommand) releaseGenerationLock();

  if (result.error) {
    process.stderr.write(`Could not start Prisma CLI: ${result.error.message}\n`);
    return 1;
  }

  return result.status ?? 1;
}

main()
  .then((status) => { process.exitCode = status; })
  .catch((error) => {
    if (isGenerateCommand) releaseGenerationLock();
    process.stderr.write(`Prisma CLI wrapper failed: ${error instanceof Error ? error.message : 'unknown error'}\n`);
    process.exitCode = 1;
  });
