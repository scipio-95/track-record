// Local test server: serves public/ and runs functions/api/sync.js with an in-memory KV store.
//   node tools/dev-server.mjs [port]
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { onRequest } from '../functions/api/sync.js';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const store = new Map();
const SYNC = { get: async k => store.get(k) ?? null, put: async (k, v) => { store.set(k, v); }, delete: async k => { store.delete(k); } };
const types = { '.html': 'text/html', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.js': 'text/javascript' };
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/sync') {
    const body = await new Promise(r => { let b = ''; req.on('data', c => b += c); req.on('end', () => r(b)); });
    const request = new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body });
    const out = await onRequest({ request, env: process.env.NOKV ? {} : { SYNC } });
    res.writeHead(out.status, { 'content-type': 'application/json' }); res.end(await out.text()); return;
  }
  const p = url.pathname === '/' ? '/index.html' : url.pathname;
  try { const f = await readFile(join(root, p)); res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); res.end(f); }
  catch { res.writeHead(404); res.end('not found'); }
}).listen(+process.argv[2] || 8787, () => console.log('dev server on', +process.argv[2] || 8787));
