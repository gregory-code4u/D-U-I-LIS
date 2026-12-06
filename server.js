const http = require('http');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
function arg(name, dflt) {
  const i = args.findIndex(a => a === name || a.startsWith(name + '='));
  if (i < 0) return dflt;
  const a = args[i];
  return a.includes('=') ? a.split('=')[1] : args[i + 1];
}
/* npm swallows --host/--port and re-delivers them as positional args plus
   npm_config_* env vars set to "true" — accept every form, never trust "true" */
const pos = args.filter((a, i) => !a.startsWith('-') && (i === 0 || args[i - 1] !== '--host' && args[i - 1] !== '--port'));
const envv = v => (v && v !== 'true' && v !== 'false') ? v : undefined;
let port = Number(arg('--port', process.env.PORT || envv(process.env.npm_config_port) || pos[1] || 7100));
if (!(port >= 0 && port < 65536)) port = 7100;
const host = arg('--host', process.env.HOST || envv(process.env.npm_config_host) || pos[0] || '127.0.0.1');
const root = __dirname;
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg' };

http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(root, p));
  if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    /* no-cache: the preview must always serve the current files, never a stale mix */
    res.writeHead(200, { 'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}).listen(port, host, () => console.log(`web-synth dev server: http://${host}:${port}/`));
