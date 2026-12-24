// Serves the site the way GitHub Pages does, with 404.html for any address
// that is missing. python -m http.server is enough to work on the site, but it
// refuses connections when several browsers load the page at once.

import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = normalize(fileURLToPath(new URL('..', import.meta.url)));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
};

async function find(url) {
  const path = decodeURIComponent(new URL(url, 'http://localhost').pathname);
  const file = join(root, path.endsWith('/') ? `${path}index.html` : path);
  if (!file.startsWith(root.endsWith(sep) ? root : root + sep)) throw new Error('outside the site');
  return { body: await readFile(file), type: TYPES[extname(file)] ?? 'application/octet-stream' };
}

createServer(async ({ url }, response) => {
  try {
    const { body, type } = await find(url);
    response.writeHead(200, { 'content-type': type }).end(body);
  } catch {
    response.writeHead(404, { 'content-type': TYPES['.html'] }).end(await readFile(join(root, '404.html')));
  }
}).listen(Number(process.env.PORT ?? 8778), '127.0.0.1');
