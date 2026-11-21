import { createRequire } from 'node:module';
import path from 'node:path';
const prismaPlatform = createRequire(__filename)('../../scripts/prisma-platform.cjs') as {
  hasQueryEngine: (clientDirectory: string, binaryTarget: string, fileSystem?: { statSync: (path: string) => { isFile: () => boolean; size: number } }) => boolean;
  queryEngineFilename: (binaryTarget: string) => string | null;
};
const { hasQueryEngine, queryEngineFilename } = prismaPlatform;

describe('Prisma platform engine detection', () => {
  it.each([
    ['windows', 'query_engine-windows.dll.node'],
    ['debian-openssl-3.0.x', 'libquery_engine-debian-openssl-3.0.x.so.node'],
    ['linux-musl-openssl-3.0.x', 'libquery_engine-linux-musl-openssl-3.0.x.so.node'],
    ['darwin-arm64', 'libquery_engine-darwin-arm64.dylib.node'],
  ])('uses the expected Prisma engine filename for %s', (binaryTarget, expected) => {
    expect(queryEngineFilename(binaryTarget)).toBe(expected);
  });

  it('does not accept unknown binary targets', () => {
    expect(queryEngineFilename('unknown-platform')).toBeNull();
  });

  it('recognizes a non-empty engine file for the current target', () => {
    const fileSystem = { statSync: jest.fn(() => ({ isFile: () => true, size: 1 })) };
    expect(hasQueryEngine('generated-client', 'windows', fileSystem)).toBe(true);
    expect(fileSystem.statSync).toHaveBeenCalledWith(path.join('generated-client', 'query_engine-windows.dll.node'));
  });

  it('recognizes a non-empty Debian Linux engine file', () => {
    const fileSystem = { statSync: jest.fn(() => ({ isFile: () => true, size: 1 })) };
    expect(hasQueryEngine('generated-client', 'debian-openssl-3.0.x', fileSystem)).toBe(true);
    expect(fileSystem.statSync).toHaveBeenCalledWith(path.join('generated-client', 'libquery_engine-debian-openssl-3.0.x.so.node'));
  });

  it('rejects missing, empty, and non-file engine artifacts', () => {
    expect(hasQueryEngine('generated-client', 'debian-openssl-3.0.x', { statSync: () => { throw new Error('missing'); } })).toBe(false);
    expect(hasQueryEngine('generated-client', 'debian-openssl-3.0.x', { statSync: () => ({ isFile: () => true, size: 0 }) })).toBe(false);
    expect(hasQueryEngine('generated-client', 'debian-openssl-3.0.x', { statSync: () => ({ isFile: () => false, size: 12 }) })).toBe(false);
  });
});
