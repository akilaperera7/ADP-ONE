import {localWorker} from '../scripts/qa/local-worker.mjs';

// Two short-lived identities for the loopback acceptance environment.
const identities = ['fixture-a', 'fixture-b'];
const chooser = '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ADP One local staging</title><main><h1>Local staging accounts</h1><p>These disposable accounts use a local database. Closing the server clears both accounts.</p><form method="post" action="/staging-accounts"><button name="owner" value="fixture-a">Open account A</button> <button name="owner" value="fixture-b">Open account B</button></form></main></html>';

export async function stagingAccounts(port) {
  const worker = await localWorker({accounts:true});
  const origin = 'http://127.0.0.1:' + port;
  async function handle(req, res, path) {
    if (path === '/staging-accounts') {
      if (req.method === 'GET') res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(chooser);
      else if (req.method === 'POST' && req.headers.origin === origin) {
        const owner = new URLSearchParams((await limitedBody(req,256)).toString()).get('owner');
        if (!identities.includes(owner)) res.writeHead(400).end();
        else res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Set-Cookie':'adp_access='+owner+'; HttpOnly; SameSite=Strict; Path=/'}).end('<script>localStorage.setItem("adp-auth-change",crypto.randomUUID());location.replace("/#home")</script><a href="/">Open ADP One</a>');
      } else res.writeHead(403).end();
      return true;
    }
    if (path === '/' && !identities.some(id=>(req.headers.cookie||'').split(';').some(c=>c.trim()==='adp_access='+id))) {
      res.writeHead(302,{Location:'/staging-accounts'}).end();
      return true;
    }
    if (!path.startsWith('/api/')) return false;
    const method=req.method||'GET';
    const body=['GET','HEAD'].includes(method)?undefined:await limitedBody(req,220000);
    const response=await worker.dispatchFetch(origin+req.url,{method,headers:req.headers,body});
    res.writeHead(response.status,{'Content-Type':response.headers.get('content-type')||'application/json','Set-Cookie':response.headers.getSetCookie()});
    res.end(Buffer.from(await response.arrayBuffer()));
    return true;
  }
  return {handle,dispose:()=>worker.dispose()};
}

async function limitedBody(request,limit) {
  const chunks=[];
  let count=0;
  for await(const chunk of request) {
    count+=chunk.length;
    if(count>limit) throw Error('Request too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
