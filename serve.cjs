'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { execFile } = require('node:child_process');

function createServer() {
  // Only serve the built workbench. Never resolve a URL against the filesystem.
  const html = fs.readFileSync(path.join(__dirname, 'docs', 'index.html'));
  return http.createServer((request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    const route = request.url.split('?', 1)[0];
    if (route !== '/' && route !== '/index.html') {
      response.writeHead(404).end();
    } else if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    } else {
      response.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Length': html.length
      }).end(request.method === 'HEAD' ? undefined : html);
    }
  });
}

if (require.main === module) {
  const host = process.env.HOST || '127.0.0.1';
  const port = process.env.PORT || '4173';
  if (!/^\d+$/.test(port) || Number(port) > 65535) {
    console.error('PORT must be an integer from 0 to 65535.');
    process.exit(1);
  }
  const server = createServer();
  server.on('error', error => {
    console.error(error.code === 'EADDRINUSE'
      ? 'Port ' + port + ' is already in use. Stop the other server or choose another PORT.'
      : error.message);
    process.exitCode = 1;
  });
  server.listen(Number(port), host, () => {
    const address = server.address();
    const ip = address.address === '0.0.0.0' ? '127.0.0.1'
      : address.address === '::' ? '::1' : address.address;
    const url = 'http://' + (ip.includes(':') ? '[' + ip + ']' : ip) + ':' + address.port + '/';
    console.log('TradeDocs: ' + url + '\nPress Ctrl+C to stop.');
    if (process.platform === 'win32' && process.argv.includes('--open')) {
      execFile('rundll32.exe', ['url.dll,FileProtocolHandler', url], { windowsHide: true }, error => {
        if (error) console.error('Please open ' + url + ' in your browser.');
      });
    }
  });
}

module.exports = createServer;
