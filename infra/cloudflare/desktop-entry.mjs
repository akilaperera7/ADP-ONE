// Alternate entry for the existing private Worker. Reuse its access gate,
// application and ASSETS binding. Only the desktop shell and its files differ.
import current from './adp-staging-worker.mjs';
import {assets,revision} from './adp-desktop-assets.mjs';
export {FocusTimerAlarm} from './adp-staging-worker.mjs';

export default {
  ...current,
  fetch(request,env,ctx){
    if(request.method!=='GET'&&request.method!=='HEAD')return current.fetch(request,env,ctx);
    const url=new URL(request.url);
    const desktop=url.pathname==='/'&&url.searchParams.get('desktop')==='1';
    const item=assets.get(desktop?'desktop':url.pathname);
    if(!item)return current.fetch(request,env,ctx);
    const [mime,body]=item;
    // The existing application-only gate must accept the request before
    // ASSETS.fetch is called. No alternate handling for API or auth URLs.
    const scoped=Object.create(env);
    Object.defineProperty(scoped,'ASSETS',{value:{
      fetch:async()=>new Response(request.method==='HEAD'?null:body,{
        headers:{'Content-Type':mime,'X-Content-Type-Options':'nosniff',
                 'Cache-Control':'private, no-store','X-ADP-Desktop':revision}
      })
    }});
    return current.fetch(request,scoped,ctx);
  }
};
