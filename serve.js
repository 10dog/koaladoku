/* node serve.js [port] : tiny static server, no dependencies. Add --lan to open it from a phone on the same Wi-Fi. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const args = process.argv.slice(2), port = +args.find((a) => /^\d+$/.test(a)) || 5173, host = args.includes('--lan') ? '0.0.0.0' : '127.0.0.1';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(req.url.split('?')[0]); } catch (err) { res.writeHead(400).end(); return; }
  const file = path.join(__dirname, rel === '/' ? 'index.html' : rel), type = types[path.extname(file)];
  if (!type || !file.startsWith(__dirname + path.sep)) { res.writeHead(404).end('Not found'); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store' }).end(data);
  });
}).listen(port, host, () => console.log(`Koaladoku: http://localhost:${port}`));
