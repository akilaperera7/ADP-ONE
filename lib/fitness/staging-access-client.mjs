// Staging-only, dependency-injected access lifecycle. No credentials in JS storage.
const marker = 'X-ADP-Staging-Ingress';
const lockedError = () => new DOMException('Staging access must be revalidated.', 'AbortError');

export function clearStagingJournals(storage) {
  try {
    for (let i=storage.length-1;i>=0;i--) {
      const key=storage.key(i);
      if (key?.startsWith('adp-workout-v2:')) storage.removeItem(key);
    }
  } catch { /* Storage may be disabled; no staging journal is ever read or written. */ }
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
          !(result.user===null || (typeof result.user?.email==='string' && result.user.email.length>0))) {
        lock('unavailable'); return false;
      }
      const next=result.user?.email??null;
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
  /** @type {typeof fetch} */
  async function request(input,init) {
    const url=new URL(input instanceof Request?input.url:String(input),origin);
    if (url.origin!==origin || !(url.pathname==='/api'||url.pathname.startsWith('/api/'))) return transport(input,init);
    if (!allowed || !online()) {
      if (allowed) lock('offline');
      throw lockedError();
    }
    const token=epoch;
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
      const response=await transport(input,{...init,signal,cache:'no-store',redirect:'error'});
      if (token!==epoch || !allowed || signal.aborted) throw lockedError();
      const ingress=response.headers.get(marker);
      if (ingress!=='accepted') {
        lock(ingress==='denied'?'denied':'unavailable');
        throw lockedError();
      }
      // Ordinary application 403/401 responses are not ingress challenges.
      // Loss of an established app session is a separate reason to lock.
      if (response.status===401 && identity!==null && url.pathname!=='/api/auth') {
        lock('session'); throw lockedError();
      }
      const method=(init?.method??(input instanceof Request?input.method:'GET')).toUpperCase();
      if (url.pathname==='/api/auth' && method==='POST' && response.ok) {
        lock('session');
        onSessionChange();
        throw lockedError();
      }
      return response;
    } catch (error) {
      if (token===epoch && !signal.aborted) lock('unavailable');
      throw error;
    }
  }
  return {lock,revalidate,request,isOpen:()=>allowed,epoch:()=>epoch};
}
