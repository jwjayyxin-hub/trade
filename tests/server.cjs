'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { once } = require('node:events');
const createServer = require('../serve.cjs');

async function test() {
  const html = fs.readFileSync(path.join(__dirname, '..', 'docs', 'index.html'));
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  const request = (path, method = 'GET') => new Promise((resolve, reject) => {
    http.request({ host: '127.0.0.1', port, path, method, agent: false }, res => {
      const body = [];
      res.on('data', chunk => body.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(body) }));
      res.on('error', reject);
    }).on('error', reject).end();
  });
  try {
    for (const route of ['/', '/index.html', '/?src=test']) {
      const page = await request(route);
      assert.equal(page.status, 200);
      assert.match(page.headers['content-type'], /^text\/html; charset=utf-8$/);
      assert.deepEqual(page.body, html);
    }
    const head = await request('/', 'HEAD');
    assert.equal(head.status, 200);
    assert.equal(Number(head.headers['content-length']), html.length);
    assert.equal(head.body.length, 0);
    assert.equal((await request('/', 'POST')).status, 405);
    for (const route of ['/.git/config', '/serve.cjs', '/../index.html', '/docs/index.html', '/backup.json']) {
      assert.equal((await request(route)).status, 404);
    }
    console.log('Local server checks passed.');
  } finally {
    server.close();
  }
}

test().catch(error => { console.error(error); process.exitCode = 1; });
