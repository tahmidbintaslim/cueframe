import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle, status } from './handler.mjs';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const types = {'.wasm':'application/wasm','.woff2':'font/woff2','.xml':'application/xml','.txt':'text/plain; charset=utf-8','.png':'image/png','.mjs':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.svg':'image/svg+xml','.mp4':'video/mp4','.vtt':'text/vtt','.json':'application/json'};

// The same headers as production, so a blocked script or host fails here first.
const production=Object.fromEntries(JSON.parse(await readFile(new URL('../vercel.json',import.meta.url))).headers[0].headers.map(h=>[h.key,h.value]));

export const server=createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/api/astra/status') return status(req,res);
    if (path === '/api/astra/analyze') return await handle(req,res);
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
    const route=path.replace(/\/$/,'');
    const name = !route ? 'index.html' : route.slice(1) + (/^\/[a-z-]+$/.test(route)?'.html':'');
    if (name !== basename(name) || !Object.hasOwn(types, extname(name))) throw new Error('Not found');
    const file = join(root, name);
    const {size} = await stat(file);
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
    const start = range ? Number(range[1]) : 0;
    const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end) {
      res.writeHead(416, {'Content-Range': `bytes */${size}`}).end();
      return;
    }
    const headers = {...production,'Content-Type':types[extname(name)],'Content-Length':end-start+1,'Accept-Ranges':'bytes'};
    if (range) headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
    res.writeHead(range ? 206 : 200, headers);
    if (req.method === 'HEAD') res.end();
    else createReadStream(file, {start,end}).pipe(res);
  } catch {
    if (!res.headersSent && req.headers.accept?.includes('text/html')) {
      res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'});
      createReadStream(join(root,'404.html')).pipe(res);
    } else {
      if (!res.headersSent) res.writeHead(404);
      res.end();
    }
  }
}).listen(Number(process.env.PORT ?? 3000), '127.0.0.1');
