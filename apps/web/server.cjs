const http = require('node:http');
const path = require('node:path');
const { spawn } = require('node:child_process');
const next = require('next');

const root = path.resolve(__dirname, '../..');
const apiHost = process.env.API_HOST || '127.0.0.1';
const apiPort = Number(process.env.API_PORT || 4000);
const webPort = Number(process.env.PORT || 3000);
const apiPrefix = '/backend';
const socketPath = `${apiPrefix}/socket.io`;

if (!Number.isInteger(apiPort) || apiPort < 1 || apiPort > 65535) {
  throw new Error('API_PORT must be a valid TCP port.');
}
if (!Number.isInteger(webPort) || webPort < 1 || webPort > 65535) {
  throw new Error('PORT must be a valid TCP port.');
}

const api = spawn(process.execPath, [path.join(root, 'apps/api/dist/src/main.js')], {
  cwd: root,
  env: { ...process.env, API_HOST: apiHost, API_PORT: String(apiPort) },
  stdio: 'inherit',
});
let shuttingDown = false;

api.on('error', (error) => {
  console.error('Could not start the HRM API process:', error.message);
  process.exit(1);
});
api.on('exit', (code, signal) => {
  if (shuttingDown) return;
  console.error(`HRM API process exited (code=${code}, signal=${signal}).`);
  process.exit(code ?? 1);
});

const app = next({ dev: false, dir: __dirname });
const handleNext = app.getRequestHandler();

function proxyApi(request, response) {
  const requestUrl = new URL(request.url || '/', 'http://render.internal');
  if (requestUrl.pathname === apiPrefix || requestUrl.pathname.startsWith(`${apiPrefix}/`)) {
    requestUrl.pathname = requestUrl.pathname.slice(apiPrefix.length) || '/';
  }
  const upstream = http.request({
    hostname: apiHost,
    port: apiPort,
    method: request.method,
    path: `${requestUrl.pathname}${requestUrl.search}`,
    headers: { ...request.headers, host: `${apiHost}:${apiPort}` },
  }, (upstreamResponse) => {
    response.writeHead(upstreamResponse.statusCode || 502, upstreamResponse.headers);
    upstreamResponse.pipe(response);
  });
  upstream.on('error', () => {
    if (!response.headersSent) {
      response.writeHead(502, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    }
    response.end(JSON.stringify({ statusCode: 502, message: 'API temporarily unavailable' }));
  });
  request.pipe(upstream);
}

function proxySocket(request, client, head) {
  const requestUrl = new URL(request.url || '/', 'http://render.internal');
  if (requestUrl.pathname !== socketPath && !requestUrl.pathname.startsWith(`${socketPath}/`)) {
    client.destroy();
    return;
  }

  const upstream = http.request({
    hostname: apiHost,
    port: apiPort,
    method: request.method,
    path: `${requestUrl.pathname.slice(apiPrefix.length)}${requestUrl.search}`,
    headers: { ...request.headers, host: `${apiHost}:${apiPort}` },
  });
  upstream.on('upgrade', (response, socket, upstreamHead) => {
    const statusLine = `HTTP/${response.httpVersion} ${response.statusCode} ${response.statusMessage}\r\n`;
    client.write(statusLine);
    for (const [name, value] of Object.entries(response.headers)) {
      if (Array.isArray(value)) for (const entry of value) client.write(`${name}: ${entry}\r\n`);
      else if (value !== undefined) client.write(`${name}: ${value}\r\n`);
    }
    client.write('\r\n');
    if (upstreamHead.length) client.write(upstreamHead);
    if (head.length) socket.write(head);
    socket.pipe(client).pipe(socket);
  });
  upstream.on('response', (response) => {
    client.write(`HTTP/${response.httpVersion} ${response.statusCode} ${response.statusMessage}\r\nConnection: close\r\n\r\n`);
    client.end();
  });
  upstream.on('error', () => client.destroy());
  upstream.end();
}

let server;
app.prepare().then(() => {
  server = http.createServer((request, response) => {
    const pathname = new URL(request.url || '/', 'http://render.internal').pathname;
    if (pathname === '/health' || pathname.startsWith('/health/') || pathname === apiPrefix || pathname.startsWith(`${apiPrefix}/`)) {
      proxyApi(request, response);
      return;
    }
    void handleNext(request, response);
  });
  server.on('upgrade', proxySocket);
  server.listen(webPort, '0.0.0.0', () => {
    console.log(`PeoplePilot web and API gateway listening on port ${webPort}`);
  });
}).catch((error) => {
  console.error('Could not start the Next.js server:', error);
  process.exit(1);
});

function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  server?.close();
  api.kill('SIGTERM');
  const timeout = setTimeout(() => api.kill('SIGKILL'), 10_000);
  timeout.unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
