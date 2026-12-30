/* Menlo Chess: the folder chess/ served on this computer, to look at the page before it goes up.
   node tools/chess/serve.js [port] [strict]
   With "strict" every answer carries the tightest content policy the page is built for: its own files
   and nothing else, no inline script or style. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..', 'chess');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const CSP = "default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
function serve(port, strict) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/chess') { res.writeHead(308, { Location: '/chess/' }); res.end(); return; }
    if (p.indexOf('/chess/') !== 0) { res.writeHead(404); res.end('not found'); return; }
    p = p.slice(7) || 'index.html';
    const file = path.join(ROOT, p);
    if (file.indexOf(ROOT) !== 0 || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    const head = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' };
    if (strict) head['Content-Security-Policy'] = CSP;
    res.writeHead(200, head); fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(port, '127.0.0.1', () => resolve(server)));
}
module.exports = { serve: serve, CSP: CSP };
if (require.main === module) {
  const port = +process.argv[2] || 8787, strict = process.argv[3] === 'strict';
  serve(port, strict).then(() => console.log('http://127.0.0.1:' + port + '/chess/' + (strict ? '  (strict content policy)' : '')));
}
