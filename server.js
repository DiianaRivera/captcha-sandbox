#!/usr/bin/env node
// Local preview server for the CAPTCHA Sandbox. The site is plain static files in static/
// (the CAPTCHAs run in the browser), so this only serves files, the same way GitHub Pages does.
// No dependencies; needs Node 18+. Run: npm start, then open http://localhost:8000

'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const STATIC = path.join(__dirname, 'static');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function resolve(urlPath) {
  let rel = decodeURIComponent(urlPath).replace(/^\/+/, '');
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  else if (!path.extname(rel)) rel += '.html'; // /v1 -> v1.html, like GitHub Pages
  const file = path.resolve(STATIC, rel);
  return file.startsWith(STATIC + path.sep) ? file : null;
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain' });
    return res.end('Method not allowed');
  }
  let file;
  try { file = resolve(new URL(req.url, 'http://localhost').pathname); } catch { file = null; }
  if (!file) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    return res.end('Not found');
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not found');
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
});

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 8000);
server.listen(port, host, () => console.log(`CAPTCHA Sandbox running at http://localhost:${port}`));
