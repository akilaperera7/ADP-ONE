import {spawn} from 'node:child_process';
import http from 'node:http';
import {readFile, stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../dist/client/', import.meta.url));
const shell = await readFile(new URL('../dist/client/staging.html', import.meta.url));
const port = Number(process.env.ADP_PREVIEW_PORT || 8374);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('ADP_PREVIEW_PORT must be an integer from 1024 to 65535.');
const origin = 'http://127.0.0.1:' + port;
const polish = await readFile(new URL('../app/staging-polish.css', import.meta.url));
const mime = {'.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.webmanifest':'application/manifest+json'};
const accounts = process.argv.includes('--accounts') ? await (await import('./accounts.mjs')).stagingAccounts(port) : null;
const server = http.createServer(async (req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; worker-src 'none'; form-action 'self'");
  if(req.headers.host !== '127.0.0.1:' + port) { res.writeHead(403).end(); return; }
  try {
    const pathname = decodeURIComponent(new URL(req.url,origin).pathname);
    if(accounts && await accounts.handle(req,res,pathname)) return;
    if(pathname.startsWith('/api/')) {
      const preview = pathname === '/api/fitness' && req.method === 'GET';
      res.writeHead(preview ? 200 : 401,{'Content-Type':'application/json'}).end(JSON.stringify(preview ? {configured:false,user:null} : {error:'Account services are disconnected in local visual preview.'}));
      return;
    }
    if(req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    if(pathname === '/preview-polish.css') {res.writeHead(200,{'Content-Type':'text/css; charset=utf-8'}).end(polish);return;}
    if(pathname === '/') {res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(shell);return;}
    const filename = path.resolve(root,'.'+pathname);
    const relative = path.relative(root,filename);
    if(relative.startsWith('..') || path.isAbsolute(relative) || pathname === '/sw.js' || !(await stat(filename)).isFile()) {res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(filename)] || 'application/octet-stream'}).end(await readFile(filename));
  } catch { if(!res.headersSent)res.writeHead(404);res.end(); }
});
server.on('close',()=>{void accounts?.dispose();});
server.on('error',error=>{void accounts?.dispose();console.error(error.code==='EADDRINUSE' ? 'Port '+port+' is already in use. Close the other preview or set ADP_PREVIEW_PORT to a free port.' : error.message);process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>{console.log('Open '+origin+' in your browser. Press Ctrl+C to stop.');if(process.platform==='win32'){const browser=spawn('explorer.exe',[origin],{stdio:'ignore'});browser.on('error',()=>console.log('Open '+origin+' manually in Edge or Chrome.'));browser.unref();}});
