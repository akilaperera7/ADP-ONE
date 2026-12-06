'use client';
import {PulseDial} from './pulse-dial';
import {FocusMinuteWheel} from './focus-minute-wheel';
import {useStagingAccess,useStagingFocusContinuity} from './staging-access-gate';
import React,{createContext,useContext,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Play,Pause,RotateCcw,Maximize2,Minimize2,PictureInPicture2,Check,Timer,ArrowUpRight,X} from 'lucide-react';
import {toast} from 'sonner';
import {useFitness} from './store';
import {Button,IconButton} from './common';
import {FocusDraft,newFocus,elapsedFocus,focusSession,SUBJECTS} from '@/lib/fitness/academics';

type FocusSetup=Pick<FocusDraft,'subject'|'topic'|'duration'>&{mode?:FocusDraft['mode']};
type FocusContextValue={draft:FocusDraft;remaining:number;change:(p:Partial<FocusDraft>)=>void;start:(setup:FocusSetup)=>void;toggle:()=>void;reset:()=>void;finish:()=>void;retry:()=>void;pending:boolean;full:boolean;setFull:(v:boolean)=>void;popout:()=>void;supported:boolean;alertState:string};
const FocusContext=createContext<FocusContextValue>(null!);
const SAMPLE_DRAFT_KEY='adp-preview-focus-v1';
function validDraft(d:any):d is FocusDraft {
 return !!d&&typeof d.id==='string'&&!!d.id&&typeof d.subject==='string'&&typeof d.topic==='string'&&Number.isFinite(d.duration)&&d.duration>=60&&d.duration<=7200&&Number.isFinite(d.elapsed)&&d.elapsed>=0&&d.elapsed<=d.duration&&Number.isFinite(d.startedAt)&&['idle','running','paused','complete'].includes(d.status)&&['focus','break'].includes(d.mode)&&(d.anchor===null||Number.isFinite(d.anchor))&&(d.endedAt===undefined||Number.isFinite(d.endedAt));
}
function draftStorage(key:string){return key==='sample'?sessionStorage:localStorage;}
function draftStorageKey(key:string){return key==='sample'?SAMPLE_DRAFT_KEY:key;}
export const useFocus=()=>useContext(FocusContext);
export function FocusProvider({children}:{children:React.ReactNode}){
 const staging=useStagingAccess(),continuity=useStagingFocusContinuity();
 const {save,data,demo,account,ready,busy,online}=useFitness();
 const [draft,setDraft]=useState<FocusDraft>(()=>newFocus());const [now,setNow]=useState(Date.now());const [hydrated,setHydrated]=useState('');const [full,setFull]=useState(false);const [pip,setPip]=useState<Window|null>(null);const [supported,setSupported]=useState(false);const [retryCount,setRetryCount]=useState(0);const saving=useRef(false);const attempted=useRef('');const storageWarned=useRef(false);
 const key=demo?'sample':staging?`focus:${account?.id||'anonymous'}`:`adp-focus-v1:${account?.email||'anonymous'}`;
 const currentKey=useRef(key);currentKey.current=key;
 const signaled=useRef('');
 const revision=useRef(0);
 const resumed=useRef('');
 const [alertState,setAlertState]=useState('');
 const usable=ready&&hydrated===key;
 const readStorage=()=>staging?continuity:draftStorage(key);
 const storageKey=draftStorageKey(key);
 useEffect(()=>{if(!ready)return;let next=newFocus();try{
  const stored=JSON.parse(readStorage()?.getItem(storageKey)||'null');
  const at=stored?.endedAt??stored?.anchor??stored?.startedAt??0;
  if(validDraft(stored)&&(!staging||stored.status==='idle'||at>=Date.now()-12*60*60*1000))next=stored;
  if(staging&&continuity){revision.current=Number(continuity.getItem(storageKey+':revision'))||0;const armed=continuity.getItem(storageKey+':armed')===next.id;if(armed&&next.status==='running')setAlertState('Lock-screen alert set for this timer.');else if(next.status==='running')resumed.current=next.id;}
 }catch{}signaled.current='';setNow(Date.now());setDraft(next);attempted.current='';setHydrated(key);},[key,ready,continuity]);
 useLayoutEffect(()=>{if(!usable)return;try{readStorage()?.setItem(storageKey,JSON.stringify(draft));}catch{if(!storageWarned.current){toast.warning('This browser cannot retain the timer after a refresh. Keep this tab open.');storageWarned.current=true;}}},[draft,usable,storageKey,continuity]);
 useEffect(()=>{setSupported(!staging&&'documentPictureInPicture' in window);const tick=()=>setNow(Date.now());const timer=setInterval(tick,500);document.addEventListener('visibilitychange',tick);window.addEventListener('focus',tick);window.addEventListener('pageshow',tick);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);window.removeEventListener('focus',tick);window.removeEventListener('pageshow',tick);};},[]);
 useEffect(()=>{if(!ready||hydrated!==key)return;if(draft.status==='running'&&elapsedFocus(draft,now)>=draft.duration){const end=(draft.anchor||now)+(draft.duration-draft.elapsed)*1000;setDraft(d=>d.id===draft.id&&d.status==='running'&&d.anchor===draft.anchor&&d.elapsed===draft.elapsed?{...d,status:'complete',elapsed:d.duration,anchor:null,endedAt:Math.round(end)}:d);}},[now,draft,hydrated,key,ready]);
 // The separate completion banner is for a countdown reaching zero, not
 // a manual Finish or a retry of the session save.
 useEffect(()=>{
  if(!usable||draft.status!=='complete'||draft.elapsed<draft.duration||signaled.current===draft.id)return;
  const marker=storageKey+':finish-notice';
  try{const store=readStorage();if(store?.getItem(marker)===draft.id){signaled.current=draft.id;return;}store?.setItem(marker,draft.id);}catch{}
  signaled.current=draft.id;
  toast.info(draft.mode==='break'?'Break timer finished':'Focus timer finished',{id:'focus-finished-'+draft.id,duration:9000});
 },[usable,draft.status,draft.id,draft.elapsed,draft.duration,storageKey]);
 const sendDeadline=async(action:'schedule'|'cancel',d:FocusDraft,deadline?:number)=>{
  if(demo||!account||!online||typeof Notification==='undefined'||Notification.permission!=='granted'||!('serviceWorker' in navigator)){
   if(action==='schedule')setAlertState('Lock-screen alert not set. Enable installed-app alerts in Settings → Notifications.');
   return;
  }
  const owner=account.id;
  const seq=Math.max(Date.now(),revision.current+1);revision.current=seq;
  try{continuity?.setItem(storageKey+':revision',String(seq));}catch{}
  if(action==='schedule')setAlertState('Setting lock-screen alert…');
  try{
   const registration=await navigator.serviceWorker.getRegistration();
   const sub=await registration?.pushManager.getSubscription();
   if(!sub)throw Error('No push subscription');
   const res=await fetch('/api/focus-alert',{method:'POST',headers:{'Content-Type':'application/json','X-ADP-Expected-Account':owner},body:JSON.stringify({action,sessionId:d.id,revision:seq,endpoint:sub.endpoint,...(action==='schedule'?{deadline}:{})})});
   if(!res.ok)throw Error('Alert not confirmed');
   const ack=await res.json() as {armed?:boolean};
   if(ack.armed!==(action==='schedule'))throw Error('Alert state did not match');
   if(currentKey.current===key&&revision.current===seq){
    try{if(action==='schedule')continuity?.setItem(storageKey+':armed',d.id);else continuity?.removeItem(storageKey+':armed');}catch{}
    setAlertState(action==='schedule'?'Lock-screen alert set for this timer.':'');
   }
  }catch{
   if(currentKey.current===key&&revision.current===seq)setAlertState(action==='schedule'?'Lock-screen alert not confirmed. The timer still works in ADP One.':'Could not confirm cancellation of the lock-screen alert.');
  }
 };
 useEffect(()=>{
  if(!online||!usable||resumed.current!==draft.id||draft.status!=='running'||draft.anchor===null)return;
  resumed.current='';
  const deadline=Math.round(draft.anchor+(draft.duration-draft.elapsed)*1000);
  if(deadline>Date.now())void sendDeadline('schedule',draft,deadline);
 },[online,usable,draft]);
 useEffect(()=>{if(!ready||draft.status!=='complete'||hydrated!==key||busy||saving.current||attempted.current===draft.id)return;attempted.current=draft.id;const session=focusSession(draft,now,data.targets.timezone);if(!session){if(draft.elapsed<draft.duration)toast.info(draft.mode==='break'?'Break ended early.':'No study time to record.');setDraft(d=>d.id===draft.id?{...newFocus(),subject:draft.subject}:d);return;}
  if(data.studySessions.some(s=>s.id===session.id)){setDraft(d=>d.id===session.id?{...newFocus(draft.duration/60),subject:draft.subject}:d);return;}
  saving.current=true;const savingKey=key;void save('studySessions',session).then(ok=>{if(currentKey.current!==savingKey)return;if(ok){toast.success(demo?'Sample session recorded':'Focus session saved');setDraft(d=>d.id===session.id?{...newFocus(draft.duration/60),subject:draft.subject}:d);}else toast.error(staging?'Your session is temporary. Retry before leaving this workspace.':'Your session is retained on this device. Use Retry save when connected.');}).finally(()=>{saving.current=false;});
 },[draft,hydrated,key,busy,retryCount,now,save,data.targets.timezone,data.studySessions,demo,ready]);
 useEffect(()=>{const previous=document.title;if(draft.status==='running')document.title=`${clock(Math.ceil(draft.duration-elapsedFocus(draft,now)))} · ${draft.subject} · ADP`;return()=>{document.title=previous;};},[draft,now]);
 useEffect(()=>{if(!full)return;const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')setFull(false);};document.addEventListener('keydown',escape);const old=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.removeEventListener('keydown',escape);document.body.style.overflow=old;};},[full]);
 useEffect(()=>()=>{pip?.close();},[pip]);
 useEffect(()=>{if(staging||key==='sample'||!ready||hydrated!==key)return;const sync=(e:StorageEvent)=>{if(e.key!==key||!e.newValue)return;try{const d=JSON.parse(e.newValue);if(validDraft(d))setDraft(d);}catch{}};window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync);},[key,ready,hydrated]);
 const change=(p:Partial<FocusDraft>)=>{if(usable)setDraft(d=>d.status==='idle'?{...d,...p}:d);};
 const startRunning=(source:FocusDraft,at:number)=>{
  const running:FocusDraft={...source,status:'running',anchor:at,startedAt:source.startedAt||at};
  setDraft(running);
  void sendDeadline('schedule',running,Math.round(at+(running.duration-running.elapsed)*1000));
 };
 const start=(setup:FocusSetup)=>{
  if(!usable||draft.status!=='idle')return;
  const at=Date.now();setNow(at);
  startRunning({...draft,...setup,mode:setup.mode??'focus'},at);
 };
 const toggle=()=>{
  if(!usable)return;
  const at=Date.now();setNow(at);
  if(draft.status==='running'){
   setDraft({...draft,elapsed:elapsedFocus(draft,at),anchor:null,status:'paused'});void sendDeadline('cancel',draft);
  }else if(draft.status==='idle'||draft.status==='paused'){
   startRunning(draft,at);
  }
 };
 const reset=()=>{if(!usable||saving.current)return;if(draft.status!=='idle'&&!window.confirm('Discard this unsaved session and reset the timer?'))return;if(draft.status==='running'||draft.status==='paused')void sendDeadline('cancel',draft);setDraft(d=>d.id===draft.id?{...newFocus(d.mode==='break'?25:d.duration/60),subject:d.subject}:d);};
 const finish=()=>{if(!usable||saving.current)return;const at=Date.now();if(draft.status==='running'||draft.status==='paused'){void sendDeadline('cancel',draft);setDraft(d=>d.id===draft.id?{...d,elapsed:elapsedFocus(d,at),anchor:null,status:'complete',endedAt:at}:d);}};
 const popout=async()=>{if(staging||!('documentPictureInPicture' in window)){setFull(true);toast.info('Floating windows are unavailable here. Focus view is ready.');return;}try{const w=await (window as any).documentPictureInPicture.requestWindow({width:340,height:450});w.document.title='ADP · Focus';document.querySelectorAll('link[rel="stylesheet"],style').forEach(s=>w.document.head.append(s.cloneNode(true)));w.document.documentElement.className='dark pip-document';w.document.body.className='pip-body';w.addEventListener('pagehide',()=>setPip(null),{once:true});setPip(w);}catch{toast.info('The browser could not open a floating window. Try Focus view.');}};
 const value={draft,remaining:Math.max(0,Math.ceil(draft.duration-elapsedFocus(draft,now))),change,start,toggle,reset,finish,retry:()=>{if(usable&&!saving.current){attempted.current='';setRetryCount(v=>v+1);}},pending:draft.status==='complete',full,setFull,popout,supported,alertState};
 return <FocusContext.Provider value={value}><div inert={full?true:undefined}>{children}</div>{full&&createPortal(<div className="focus-overlay" role="dialog" aria-modal="true" aria-label="Distraction-free focus view"><div className="focus-overlay-top"><span className="focus-wordmark"><img src="/favicon.svg" width="30" height="30" alt=""/>ADP <span>FOCUS SPACE</span></span><span className="mobile-focus-brand"><img src="/assets/brand/l-prism-dark.svg" width="36" height="36" alt=""/>ADP One</span><Button secondary onClick={()=>setFull(false)} autoFocus><Minimize2 size={16}/>Exit focus view</Button></div><div className="focus-overlay-center"><p className="eyebrow">ONE THING AT A TIME</p><h1>A little focus. A little further.</h1><FocusCard expanded/><p className="focus-help">The countdown catches up when you return to ADP One. {alertState}</p></div><MobileFocusView/></div>,document.body)}{pip&&createPortal(<FocusCard compact/>,pip.document.body)}</FocusContext.Provider>;
}
export function clock(seconds:number){return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;}
/** Phone layout for the same provider state; no second timer or persistence path. */
function MobileFocusView(){
 const f=useFocus();const listId=React.useId();const active=f.draft.status!=='idle';
 const [wheel,setWheel]=React.useState(false);
 const ratio=Math.max(0,Math.min(1,f.remaining/Math.max(1,f.draft.duration)));
 return <div className="mobile-focus-view" data-figma-node={f.draft.status==='running'?'29:2792':'16:1552'}>
  <header><h1>Focus timer</h1><p>Study in focused blocks</p></header>
  <section className="mobile-focus-panel" aria-label="Current focus">
   <h2>Current focus</h2>
   <label>Course<input aria-label="Focus subject" list={listId} value={f.draft.subject} disabled={active} maxLength={120} onChange={e=>f.change({subject:e.target.value})}/></label>
   <datalist id={listId}>{SUBJECTS.map(s=><option key={s} value={s}/>)}</datalist>
   <label>Topic<input aria-label="Study topic" placeholder="What are you working on?" value={f.draft.topic} disabled={active} maxLength={2000} onChange={e=>f.change({topic:e.target.value})}/></label>
  </section>
  <section className="mobile-focus-panel mobile-focus-clock" aria-label="Timer">
   <div className="mobile-focus-dial"><PulseDial ratio={ratio} paused={f.draft.status==='paused'}/><strong aria-label={String(f.remaining)+' seconds remaining'}>{clock(f.remaining)}</strong></div>
   <p>{f.pending?'Waiting for save confirmation':f.draft.status==='paused'?'Paused':f.draft.mode==='break'?'Break session':'Focus session'}</p>
   <div className="mobile-focus-actions">{f.pending?<Button onClick={f.retry}>Retry save</Button>:<Button onClick={f.toggle} disabled={!f.draft.subject.trim()}>{f.draft.status==='running'?'Pause':f.draft.status==='paused'?'Resume':'Start'}</Button>}<Button secondary onClick={f.reset}>Reset</Button></div>
  </section>
  <section className="mobile-focus-panel mobile-focus-options" aria-label="Session options">
   <label>Session length<span><input type="number" aria-label="Session length in minutes" min="1" max="120" value={Math.round(f.draft.duration/60)} disabled={active} onChange={e=>{const m=Number(e.target.value);if(m>=1&&m<=120)f.change({duration:Math.round(m)*60});}}/> min</span></label>
   <button type="button" className="mobile-focus-wheel-toggle" disabled={active} aria-expanded={wheel&&!active} onClick={()=>setWheel(v=>!v)}>{wheel&&!active?'Hide minute wheel':'Scroll to choose minutes'}</button>
   {wheel&&!active&&<FocusMinuteWheel minutes={Math.round(f.draft.duration/60)} onChange={minutes=>f.change({duration:minutes*60})}/>}
   <div className="mobile-focus-modes" aria-label="Timer mode">{[{label:'Focus',min:25,mode:'focus'},{label:'Deep work',min:50,mode:'focus'},{label:'Break',min:5,mode:'break'}].map(v=><button type="button" key={v.label} disabled={active} aria-pressed={f.draft.duration===v.min*60&&f.draft.mode===v.mode} onClick={()=>f.change({duration:v.min*60,mode:v.mode as 'focus'|'break'})}>{v.label}</button>)}</div>
   <p>{f.draft.mode==='break'?'Breaks are not counted as study time.':'Completed focus time is added to your study log.'}</p>
  </section>
  <Button className="mobile-focus-finish" disabled={!active||f.pending} onClick={f.finish}>{f.draft.mode==='break'?'Finish break':'Finish & log session'}</Button>
  <p className="mobile-focus-help" role="status">{f.alertState||'The timer catches up when you return to ADP One.'}</p>
 </div>;
}
export function FocusCard({expanded=false,compact=false}:{expanded?:boolean;compact?:boolean}){
 const f=useFocus();const subjectListId=React.useId();const active=f.draft.status!=='idle';const r=90,c=2*Math.PI*r,progress=(f.draft.duration-f.remaining)/f.draft.duration;
 return <section className={`panel focus-card ${expanded?'expanded':''} ${compact?'compact':''}`} aria-label="Focus timer"><div className="panel-head"><h2><Timer size={17}/>Focus timer</h2>{!compact&&!expanded&&<div className="row-actions"><IconButton label="Open focus view" onClick={()=>f.setFull(true)}><Maximize2 size={15}/></IconButton><IconButton label={f.supported?'Open floating timer':'Floating timer unavailable; open focus view'} onClick={f.popout}><PictureInPicture2 size={16}/></IconButton></div>}</div><div className="focus-modes" aria-label="Timer mode">{[{label:'Focus',min:25,mode:'focus'},{label:'Deep work',min:50,mode:'focus'},{label:'Break',min:5,mode:'break'}].map(v=><button key={v.label} disabled={active} className={f.draft.duration===v.min*60&&f.draft.mode===v.mode?'selected':''} onClick={()=>f.change({duration:v.min*60,mode:v.mode as 'focus'|'break'})}>{v.label}</button>)}</div><div className={`focus-ring ${f.draft.status==='running'?'is-running':''}`}><svg viewBox="0 0 210 210" aria-hidden="true"><defs><linearGradient id={compact?'focus-pip-gradient':expanded?'focus-full-gradient':'focus-gradient'} x1="0" y1="1" x2="1" y2="0"><stop stopColor="#FDCF00"/><stop offset="1" stopColor="#FF7A47"/></linearGradient></defs><circle cx="105" cy="105" r={r} className="focus-track"/><circle cx="105" cy="105" r={r} stroke={`url(#${compact?'focus-pip-gradient':expanded?'focus-full-gradient':'focus-gradient'})`} strokeDasharray={c} strokeDashoffset={c*Math.max(.015,progress)} className="focus-progress" transform="rotate(-90 105 105)"/></svg><div><strong aria-label={`${f.remaining} seconds remaining`}>{clock(f.remaining)}</strong><span>{f.pending?'Ready to save':f.draft.status==='paused'?'PAUSED':f.draft.mode==='break'?'BREATHE & RESET':f.draft.status==='running'?'IN YOUR FLOW':'TIME TO FOCUS'}</span></div></div><div className="focus-fields"><label><span>Subject</span><input aria-label="Focus subject" list={subjectListId} value={f.draft.subject} disabled={active} maxLength={120} onChange={e=>f.change({subject:e.target.value})}/></label><datalist id={subjectListId}>{SUBJECTS.map(s=><option key={s} value={s}/>)}</datalist><label><span>What are you working on?</span><input aria-label="Study topic" placeholder="e.g. State-feedback exercises" value={f.draft.topic} disabled={active} maxLength={2000} onChange={e=>f.change({topic:e.target.value})}/></label>{!compact&&<label className="duration-field"><span>Session length</span><input type="number" aria-label="Session length in minutes" min="1" max="120" value={Math.round(f.draft.duration/60)} disabled={active} onChange={e=>{const m=Number(e.target.value);if(m>=1&&m<=120)f.change({duration:Math.round(m)*60});}}/><small>min</small></label>}</div><div className="focus-controls"><IconButton label="Reset timer" onClick={f.reset}><RotateCcw size={17}/></IconButton>{f.pending?<Button onClick={f.retry}>Retry save</Button>:<Button onClick={f.toggle} disabled={!f.draft.subject.trim()}>{f.draft.status==='running'?<Pause size={17}/>:<Play size={17} fill="currentColor"/>}{f.draft.status==='running'?'Pause':f.draft.status==='paused'?'Resume':'Start focus'}</Button>}<IconButton label="Finish and save session" disabled={!active||f.pending} onClick={f.finish}><Check size={18}/></IconButton></div>{!compact&&<p className="focus-caption">{f.draft.mode==='break'?'Breaks are not included in study totals.':'Completed focus time is added to your study log.'}</p>}</section>;
}
export function FocusDock(){
 const f=useFocus();
 if(f.draft.status==='idle'||f.full)return null;
 return <aside className="one-focus-dock" aria-label="Active focus timer">
  <button type="button" className="one-focus-open" onClick={()=>f.setFull(true)} aria-label={`Open focus timer, ${clock(f.remaining)}`}>
   <Timer size={17} aria-hidden="true"/><b>{clock(f.remaining)}</b><span>{f.pending?'Session ready to save':f.draft.status==='paused'?'Paused':f.draft.mode==='break'?'Break timer':'Focus timer'}</span><ArrowUpRight size={14} aria-hidden="true"/>
  </button>
  {!f.pending&&<button type="button" className="one-focus-toggle" onClick={f.toggle} aria-label={f.draft.status==='running'?'Pause focus':'Resume focus'}>{f.draft.status==='running'?<Pause size={17}/>:<Play size={17}/>}</button>}
 </aside>;
}

