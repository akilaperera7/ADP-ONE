// Staging-only, dependency-injected access lifecycle. No credentials in JS storage.
const marker = 'X-ADP-Staging-Ingress';
const accountHeader = 'X-ADP-Staging-Account';
const accountTag = id => id===null?'signed-out':'account:'+encodeURIComponent(id);
const lockedError = () => new DOMException('Staging access must be revalidated.', 'AbortError');

export function clearStagingJournals(storage) {
  try {
    const keys=[];
    for (let i=storage.length-1;i>=0;i--) {
      const key=storage.key(i);
      if (key && (key.startsWith('adp-workout-v2:') || key.startsWith('adp-preview-') ||
          key.startsWith('adp-focus-v1:') || key.startsWith('adp-hydration-pending-v1:'))){
        keys.push(key);
      }
    }
    // Removing a key can reorder the remaining Storage indices.
    for(const key of keys){
      try{storage.removeItem(key);}catch{/* Continue best-effort purge of other keys. */}
    }
  } catch { /* Storage may be disabled; no staging journal is ever read or written. */ }
}

// A revocable, generation-local document store. Never touches browser storage.
export function createMemoryPreviewStorage() {
  const values=new Map();
  let active=true;
  return {
    get length(){return values.size;},
    key: i=>Array.from(values.keys())[i]??null,
    getItem: key=>values.get(key)??null,
    setItem: (key,value)=>{if(!active)throw lockedError();values.set(key,value);},
    removeItem: key=>{values.delete(key);},
    clear: ()=>values.clear(),
    close: ()=>{active=false;values.clear();}
  };
}

export function createStagingAccess({transport, origin, online, onLock, onOpen, onSessionChange, probeTimeoutMs=10000}) {
  let epoch=0, allowed=false, identity=null, session=new AbortController(), probe=null;
  function lock(reason='locked') {
    epoch++;
    allowed=false;
    identity=null;
    session.abort();
    session=new AbortController();
    probe?.abort();
    probe=null;
    onLock(reason,epoch);
  }
  async function revalidate() {
    if (!online()) { lock('offline'); return false; }
    if (probe) return false;
    const token=epoch, pending=new AbortController();
    probe=pending;
    const timer=setTimeout(()=>{if(epoch===token && probe===pending)lock('unavailable');},probeTimeoutMs);
    try {
      const response=await transport(origin+'/api/auth',{cache:'no-store',credentials:'same-origin',signal:pending.signal,redirect:'error'});
      if (epoch!==token || pending.signal.aborted) {
        if (epoch===token) lock('unavailable');
        return false;
      }
      // Never parse a challenge/error page as JSON, even if a proxy changed it.
      if (response.status!==200 || response.headers.get(marker)!=='accepted') {
        lock(response.headers.get(marker)==='denied'?'denied':'unavailable'); return false;
      }
      const result=await response.json();
      if (epoch!==token) return false;
      if (pending.signal.aborted || !online() || result?.configured!==true ||
          !(result.user===null || (typeof result.user?.id==='string' && result.user.id.length>0 &&
            typeof result.user.email==='string' && result.user.email.length>0)) ||
          response.headers.get(accountHeader)!==accountTag(result.user?.id??null)) {
        lock('unavailable'); return false;
      }
      const next=result.user?.id??null;
      if (allowed && identity!==next) lock('session');
      if (!allowed) {
        identity=next;
        allowed=true;
        onOpen(epoch);
      }
      return true;
    } catch {
      if (epoch===token) lock('unavailable');
      return false;
    } finally {
      clearTimeout(timer);
      if (probe===pending) probe=null;
    }
  }
  function sessionChanged() {
    lock('session');
    const lockedEpoch=epoch;
    queueMicrotask(()=>{if(epoch===lockedEpoch&&!allowed&&online())void revalidate();});
  }
  function guardedResponse(response,token,signal) {
    const current=()=>{if(token!==epoch||!allowed||signal.aborted)throw lockedError();};
    const wrap=value=>new Proxy(value,{
      get(target,key){
        if(key==='clone')return ()=>{current();return wrap(target.clone());};
        if(['json','text','arrayBuffer','blob','formData','bytes'].includes(key)&&typeof target[key]==='function')
          return async (...args)=>{current();const result=await target[key](...args);current();return result;};
        const member=Reflect.get(target,key,target);
        return typeof member==='function'?member.bind(target):member;
      }
    });
    return wrap(response);
  }
  /** @type {typeof fetch} */
  async function request(input,init) {
    const url=new URL(input instanceof Request?input.url:String(input),origin);
    if (url.origin!==origin || !(url.pathname==='/api'||url.pathname.startsWith('/api/'))) return transport(input,init);
    if (!allowed || !online()) {
      if (allowed) lock('offline');
      throw lockedError();
    }
    const token=epoch, expected=accountTag(identity);
    const headers=new Headers(init?.headers??(input instanceof Request?input.headers:undefined));
    // Never replace an old form's explicit owner assertion with a new owner.
    if(headers.has('X-ADP-Expected-Account')&&headers.get('X-ADP-Expected-Account')!==identity){
      sessionChanged();throw lockedError();
    }
    headers.set(accountHeader,expected);
    const caller=init?.signal??(input instanceof Request?input.signal:undefined);
    // Keep the generation signal attached through response-body consumption.
    // AbortSignal.any is available in supported modern Safari; older browsers
    // use a per-request controller and fail closed on generation withdrawal.
    let signal=session.signal;
    if (caller) {
      if (typeof AbortSignal.any==='function') signal=AbortSignal.any([signal,caller]);
      else {
        const merged=new AbortController();
        const abort=()=>merged.abort();
        if (signal.aborted||caller.aborted) abort();
        else {
          signal.addEventListener('abort',abort,{once:true});
          caller.addEventListener('abort',abort,{once:true});
        }
        signal=merged.signal;
      }
    }
    try {
      const response=await transport(input,{...init,headers,signal,cache:'no-store',credentials:'same-origin',redirect:'error'});
      if (token!==epoch || !allowed || signal.aborted) {void response.body?.cancel().catch(()=>{});throw lockedError();}
      const ingress=response.headers.get(marker);
      if (ingress!=='accepted') {
        lock(ingress==='denied'?'denied':'unavailable');
        throw lockedError();
      }
      const method=(init?.method??(input instanceof Request?input.method:'GET')).toUpperCase();
      const authMutation=url.pathname==='/api/auth'&&method==='POST';
      const actual=response.headers.get(accountHeader);
      // The response proof comes from the same server authentication that
      // selected the owner, not from an echo of the client assertion.
      if(actual!==expected||
          (response.status===401&&!authMutation&&(identity!==null||url.pathname!=='/api/fitness'))){
        void response.body?.cancel().catch(()=>{});
        if(actual===null)lock('unavailable');else sessionChanged();throw lockedError();
      }
      // A signed-out fitness 401 with signed-out proof is normal preview.
      // Auth mutations are explicit transitions; failed login/signup stays
      // an ordinary app error (no private response and no account adoption).
      if(authMutation&&response.ok){
        lock('session');
        onSessionChange();
        throw lockedError();
      }
      return guardedResponse(response,token,signal);
    } catch (error) {
      if (token===epoch && !signal.aborted) lock('unavailable');
      throw error;
    }
  }
  return {lock,revalidate,request,isOpen:()=>allowed,epoch:()=>epoch};
}
