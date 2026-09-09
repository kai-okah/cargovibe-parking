/**
 * Makes the local API reachable from a phone on the same network.
 *
 * Only needed to run the Expo app on a physical device. Not part of the API.
 *
 * Azure Functions Core Tools always binds to 127.0.0.1, so a phone gets a
 * refused connection even with the right IP - and `--port` and ASPNETCORE_URLS
 * do not change that. This listens on every interface and forwards to the
 * host's loopback address.
 *
 * It can share the port because Windows prefers the more specific binding:
 * traffic to 127.0.0.1:7071 still reaches Core Tools directly, and only
 * traffic arriving on the LAN address lands here. So nothing needs
 * reconfiguring - the app's derived url just works.
 *
 *   node scripts/lan-proxy.mjs
 */

import http from 'node:http';
import { networkInterfaces } from 'node:os';

const PORT = Number(process.env.PORT ?? 7071);
const TARGET = '127.0.0.1';

const server = http.createServer((request, response) => {
  const upstream = http.request(
    {
      host: TARGET,
      port: PORT,
      path: request.url,
      method: request.method,
      headers: { ...request.headers, host: `${TARGET}:${PORT}` },
    },
    (upstreamResponse) => {
      response.writeHead(upstreamResponse.statusCode ?? 502, upstreamResponse.headers);
      upstreamResponse.pipe(response);
    },
  );

  upstream.on('error', () => {
    response.writeHead(502, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ error: 'The API is not running on this machine.' }));
  });

  request.pipe(upstream);
});

server.on('error', (error) => {
  console.error(`Could not listen on port ${PORT}: ${error.message}`);
  process.exit(1);
});

server.listen(PORT, '0.0.0.0', () => {
  const addresses = Object.values(networkInterfaces())
    .flat()
    .filter((entry) => entry && entry.family === 'IPv4' && !entry.internal)
    .map((entry) => entry.address);

  console.log(`Forwarding LAN traffic on port ${PORT} to ${TARGET}:${PORT}`);
  console.log('Reachable from a device at:');

  for (const address of addresses) {
    console.log(`  http://${address}:${PORT}/api/parking-requests`);
  }
});
