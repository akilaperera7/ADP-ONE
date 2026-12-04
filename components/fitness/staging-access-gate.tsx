'use client';
import React,{createContext,useContext,useEffect,useRef,useState} from 'react';
import {clearStagingJournals,createStagingAccess,createMemoryPreviewStorage} from '@/lib/fitness/staging-access-client.mjs';

const StagingContext=createContext(false);
export const useStagingAccess=()=>useContext(StagingContext);
type PreviewStorage=ReturnType<typeof createMemoryPreviewStorage>;
const PreviewContext=createContext<PreviewStorage|null>(null);
// RAM only. Keep the timer across a normal visibility revalidation without
// preserving any workspace, credentials, or account records in browser storage.
const FocusContinuityContext=createContext<PreviewStorage|null>(null);
export const useStagingFocusContinuity=()=>useContext(FocusContinuityContext);

export function usePreviewDocumentStorage(){
  const staging=useStagingAccess(),memory=useContext(PreviewContext);
  if(staging)return memory??undefined;
  try{return typeof window==='undefined'?undefined:window.sessionStorage;}catch{return undefined;}
}

function purge(){
  try{clearStagingJournals(window.localStorage);}catch{}
  try{clearStagingJournals(window.sessionStorage);}catch{}
  // Old shell caches from earlier staging visits are not authoritative.
  if ('caches' in window) void caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('adp-shell-')).map(k=>caches.delete(k)))).catch(()=>{});
}
function Locked({retry,reason}:{retry:()=>void;reason:string}){
  return <main data-adp-staging-lock="true" role="status" style={{minHeight:'100dvh',display:'grid',placeContent:'center',padding:24,textAlign:'center'}}>
    <h1>Private staging locked</h1>
    <p>{reason==='offline'?'Reconnect to verify access.':'Connect and verify staging access before viewing records.'}</p>
    <button type="button" onClick={retry}>Verify access</button>
    <p>Use disposable accounts and synthetic records only.</p>
  </main>;
}
function StagingGate({children}:{children:React.ReactNode}){
  const [state,setState]=useState<{allowed:boolean;epoch:number;reason:string;preview:PreviewStorage|null}>({allowed:false,epoch:0,reason:'locked',preview:null});
  const preview=useRef<PreviewStorage|null>(null);
  const focusContinuity=useRef<PreviewStorage|null>(null);
  if(!focusContinuity.current)focusContinuity.current=createMemoryPreviewStorage();
  const access=useRef<ReturnType<typeof createStagingAccess>|null>(null);
  useEffect(()=>{
    const root=document.documentElement;
    const original=window.fetch;
    const gate=createStagingAccess({
      transport:original.bind(window),origin:location.origin,
      online:()=>navigator.onLine&&document.visibilityState==='visible',
      onLock:(reason:string,epoch:number)=>{
        // Hide portals and the old tree synchronously before React commits.
        root.dataset.adpStagingLocked='1';
        for(const el of document.querySelectorAll<HTMLElement>('[data-adp-staging-workspace],[role="dialog"],.focus-overlay')){
          el.inert=true;
          el.style.setProperty('visibility','hidden','important');
          el.style.setProperty('display','none','important');
        }
        preview.current?.close();preview.current=null;
        if(reason==='denied'||reason==='session')focusContinuity.current?.clear();
        purge();
        setState({allowed:false,epoch,reason,preview:null});
        if(reason==='denied')try{localStorage.setItem('adp-staging-lock',String(Date.now()));}catch{}
      },
      onOpen:(epoch:number)=>{const memory=createMemoryPreviewStorage();preview.current=memory;setState({allowed:true,epoch,reason:'',preview:memory});},
      onSessionChange:()=>{
        try{localStorage.setItem('adp-auth-change',crypto.randomUUID());}catch{}
        validate();
      }
    });
    access.current=gate;
    window.fetch=gate.request;
    const validate=()=>{if(document.visibilityState==='visible')void gate.revalidate();};
    const resume=()=>{gate.lock('locked');validate();};
    const visibility=()=>{if(document.visibilityState==='visible')resume();else gate.lock('locked');};
    const offline=()=>gate.lock('offline');
    const pagehide=()=>gate.lock('locked');
    const pageshow=(event:PageTransitionEvent)=>{if(event.persisted)resume();};
    const storage=(event:StorageEvent)=>{if(event.key==='adp-auth-change')resume();else if(event.key==='adp-staging-lock')gate.lock('locked');};
    gate.lock('locked');
    validate();
    const timer=window.setInterval(()=>{if(gate.isOpen())validate();},30000);
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',pagehide);
    window.addEventListener('pageshow',pageshow);
    window.addEventListener('offline',offline);
    window.addEventListener('online',resume);
    window.addEventListener('storage',storage);
    return ()=>{
      gate.lock('locked');access.current=null;
      if(window.fetch===gate.request)window.fetch=original;
      delete root.dataset.adpStagingLocked;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('pagehide',pagehide);
      window.removeEventListener('pageshow',pageshow);
      window.removeEventListener('offline',offline);
      window.removeEventListener('online',resume);
      window.removeEventListener('storage',storage);
    };
  },[]);
  useEffect(()=>{
    if(state.allowed&&access.current?.isOpen()&&access.current.epoch()===state.epoch)delete document.documentElement.dataset.adpStagingLocked;
  },[state]);
  return <StagingContext.Provider value={true}>
    <style>{'html[data-adp-staging-locked="1"] body *{visibility:hidden!important}html[data-adp-staging-locked="1"] [data-adp-staging-lock],html[data-adp-staging-locked="1"] [data-adp-staging-lock] *{visibility:visible!important}'}</style>
    {state.allowed?<React.Fragment key={state.epoch}><PreviewContext.Provider value={state.preview}><FocusContinuityContext.Provider value={focusContinuity.current}><div data-adp-staging-workspace={state.epoch} style={{display:'contents'}}>{children}</div></FocusContinuityContext.Provider></PreviewContext.Provider></React.Fragment>:<Locked reason={state.reason} retry={()=>void access.current?.revalidate()}/>}
  </StagingContext.Provider>;
}
export function StagingAccessGate({enabled,children}:{enabled:boolean;children:React.ReactNode}){
  return enabled?<StagingGate>{children}</StagingGate>:<>{children}</>;
}
