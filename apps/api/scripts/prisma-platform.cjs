const fs = require('node:fs');
const path = require('node:path');

function queryEngineFilename(binaryTarget) {
  if (binaryTarget === 'windows') return 'query_engine-windows.dll.node';
  if (binaryTarget === 'darwin' || binaryTarget === 'darwin-arm64') {
    return `libquery_engine-${binaryTarget}.dylib.node`;
  }
  if (/^(?:linux-|debian-|rhel-)/.test(binaryTarget)) {
    return `libquery_engine-${binaryTarget}.so.node`;
  }
  return null;
}

function hasQueryEngine(clientDirectory, binaryTarget, fileSystem = fs) {
  const filename = queryEngineFilename(binaryTarget);
  if (!filename) return false;

  try {
    const engine = fileSystem.statSync(path.join(clientDirectory, filename));
    return engine.isFile() && engine.size > 0;
  } catch {
    return false;
  }
}

module.exports = { hasQueryEngine, queryEngineFilename };
