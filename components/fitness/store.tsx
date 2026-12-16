'use client';
import type {Account} from '@/lib/fitness/profile-imports';
import React,{createContext,useContext,useEffect,useRef,useState,useCallback} from 'react';
import {FitnessState,Workout,Routine,uid,dayKey,previousExercise} from '@/lib/fitness/model';
import {sampleState} from '@/lib/fitness/sample';
import {toast} from 'sonner';
import type {SaveWorkoutResult} from '@/lib/fitness/workout-session';
import {useStagingAccess} from './staging-access-gate';
import {customHabitSchema,cardioSchema,exerciseSchema,routineSchema,workoutSchema,sameWorkout,measurementSchema,foodSchema,recipeSchema,entryInputSchema,targetsSchema,habitLogSchema,todoSchema,academicTaskSchema,studyEventSchema,studySessionSchema} from '@/lib/fitness/validation';
const schemas={customHabits:customHabitSchema,cardioSessions:cardioSchema,exercises:exerciseSchema,routines:routineSchema,workouts:workoutSchema,measurements:measurementSchema,foods:foodSchema,recipes:recipeSchema,entries:entryInputSchema,targets:targetsSchema,habitLogs:habitLogSchema,todos:todoSchema,academicTasks:academicTaskSchema,studyEvents:studyEventSchema,studySessions:studySessionSchema};
// Only sample-mode state is saved here, never authenticated account records.
const PREVIEW_KEY='adp-preview-fitness-v3';
function previewState(staging:boolean){
 const state=sampleState();
 if(staging)return state;
 try{
  const saved=JSON.parse(sessionStorage.getItem(PREVIEW_KEY)||'null');
  if(saved&&typeof saved==='object'&&saved.version===1&&saved.data){
   const value=saved.data;
   for(const key of Object.keys(schemas) as (keyof typeof schemas)[]){
    if(key==='targets'){const parsed=targetsSchema.safeParse(value.targets);if(parsed.success)state.targets=parsed.data;continue;}
    if(!Array.isArray(value[key])||value[key].length>20000)continue;
    if(key==='entries'){
     // The input schema omits the nutrition snapshot, so validate it separately.
     if(value.entries.every((e:any)=>entryInputSchema.safeParse(e).success&&typeof e.name==='string'&&typeof e.brand==='string'&&typeof e.source==='string'&&['g','ml','portion'].includes(e.unit)&&['Verified','Estimated','User defined'].includes(e.confidence)&&['calories','protein','carbs','fat','fiber'].every(k=>Number.isFinite(e[k])&&e[k]>=0)&&['sugar','sodium'].every(k=>e[k]===null||Number.isFinite(e[k])&&e[k]>=0)&&(!e.micronutrients||typeof e.micronutrients==='object'&&Object.values(e.micronutrients).every(v=>v===null||typeof v==='number'&&Number.isFinite(v)&&v>=0))))state.entries=value.entries;
    }else if(value[key].every((v:unknown)=>schemas[key].safeParse(v).success))Object.assign(state,{[key]:value[key]});
   }
   return state;
  }
  const old=JSON.parse(sessionStorage.getItem('adp-preview-workouts-v2')||'null');
  if(Array.isArray(old)&&old.every(w=>workoutSchema.safeParse(w).success))state.workouts=old;
 }catch{}
 return state;
}
export type Collection='customHabits'|'cardioSessions'|'exercises'|'routines'|'workouts'|'measurements'|'foods'|'entries'|'recipes'|'targets'|'habitLogs'|'todos'|'academicTasks'|'studyEvents'|'studySessions';
type ReadStatus='loading'|'loaded'|'signed-out'|'unavailable';
type Store={readStatus:ReadStatus;data:FitnessState;demo:boolean;ready:boolean;busy:boolean;online:boolean;account:Account|null;persistWorkout:(value:Workout)=>Promise<SaveWorkoutResult>;authConfigured:boolean;save:(collection:Collection,value:any)=>Promise<boolean>;remove:(collection:Collection,id:string)=>Promise<boolean>;refresh:()=>Promise<void>;start:(routine:Routine)=>Promise<Workout|null>;setDemo:(b:boolean)=>void;openAuth:()=>void;setAuthOpen:(b:boolean)=>void;authOpen:boolean;lastSync:number|null;error:string|null};
const Context=createContext<Store>(null!);
export function FitnessProvider({children,signInOnLoad=false}:{children:React.ReactNode;signInOnLoad?:boolean}) {
 const staging=useStagingAccess();
 const initialSession=useRef(true);
 const mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;generation.current++;refreshSequence.current++;};},[]);
 const [readStatus,setReadStatus]=useState<ReadStatus>('loading');
 const [data,setData]=useState<FitnessState>(()=>sampleState('2026-10-07'));const [demo,setDemo]=useState(true);const [ready,setReady]=useState(false);const [busy,setBusy]=useState(false);const [account,setAccount]=useState<Account|null>(null);const [authConfigured,setConfigured]=useState(false);const [authOpen,setAuthOpen]=useState(false);const [online,setOnline]=useState(true);const [lastSync,setLastSync]=useState<number|null>(null);const [error,setError]=useState<string|null>(null);const writeLock=useRef(false);const generation=useRef(0);const refreshSequence=useRef(0);
 useEffect(()=>{if(staging)return;const changed=(e:StorageEvent)=>{if(e.key==='adp-auth-change'){generation.current++;window.location.reload();}};window.addEventListener('storage',changed);return()=>window.removeEventListener('storage',changed);},[staging]);
 useEffect(()=>{
   const owner=account?.id;if(!owner||demo)return;
   const controller=new AbortController();
   const daily=()=>{if(document.visibilityState==='visible')void fetch('/api/recovery',{method:'POST',headers:{'Content-Type':'application/json','X-ADP-Expected-Account':owner},body:JSON.stringify({action:'daily'}),signal:controller.signal}).catch(()=>{});};
   daily();const timer=setInterval(daily,3600000);document.addEventListener('visibilitychange',daily);
   return()=>{controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',daily);};
 },[account?.id,demo]);
 const refresh=useCallback(async()=>{if(writeLock.current)return;const started=generation.current,sequence=++refreshSequence.current;const current=()=>mounted.current&&started===generation.current&&sequence===refreshSequence.current&&!writeLock.current;try{const r=await fetch('/api/fitness',{cache:'no-store'});if(staging&&r.headers.get('X-ADP-Staging-Ingress')!=='accepted')return;const body:any=await r.json();if(!current())return;if(initialSession.current&&(r.ok||r.status===401)){initialSession.current=false;if(signInOnLoad&&r.status===401&&body.configured===true)setAuthOpen(true);}if(typeof body.configured==='boolean')setConfigured(body.configured);if(r.ok&&body.user&&body.data){setReadStatus('loaded');setData({...body.data,habitLogs:body.data.habitLogs??[],todos:body.data.todos??[],academicTasks:body.data.academicTasks??[],studyEvents:body.data.studyEvents??[],studySessions:body.data.studySessions??[]});setAccount(body.user);setDemo(false);setLastSync(Date.now());setError(null);}else if(!r.ok&&r.status!==401){setReadStatus('unavailable');setError(body.error||'Could not load your records.');}else if(!body.user){setReadStatus(r.status===401?'signed-out':'loaded');setAccount(null);setDemo(true);setData(previewState(staging));setError(r.status===401?'Please sign in to access your saved records.':null);}}catch{if(current()){setReadStatus('unavailable');setError('Cloud connection unavailable.');}}finally{if(current())setReady(true);}},[staging,signInOnLoad]);
 useEffect(()=>{setData(previewState(staging));void refresh();const onOnline=()=>setOnline(navigator.onLine);window.addEventListener('online',onOnline);window.addEventListener('offline',onOnline);onOnline();return()=>{window.removeEventListener('online',onOnline);window.removeEventListener('offline',onOnline);};},[refresh]);
 useEffect(()=>{if(demo)return;const sync=()=>{if(!writeLock.current&&!location.hash.includes('workout')&&!document.querySelector('[role="dialog"]'))void refresh();};window.addEventListener('focus',sync);const timer=setInterval(sync,45000);return()=>{window.removeEventListener('focus',sync);clearInterval(timer);};},[demo,refresh]);
 async function commit(collection:Collection,value:any,silent=false):Promise<{value?:any;error?:string;status?:number;busy?:boolean}> {if(!ready||writeLock.current){if(!silent)toast.info('Please wait for the current update, then try again.');return {busy:true};}writeLock.current=true;generation.current++;setBusy(true);try{const parsed=schemas[collection].safeParse(value);if(!parsed.success)throw Error('Check these fields: '+parsed.error.issues.map(i=>i.path.join('.')||i.message).slice(0,4).join(', '));let record:any=collection==='workouts'&&demo?{...parsed.data,revision:value.revision+1}:collection==='entries'?value:parsed.data;if(!demo){if(!online)throw Error('You are offline. Keep this form open and reconnect to save.');const r=await fetch('/api/fitness',{method:'POST',signal:AbortSignal.timeout(20000),headers:{'Content-Type':'application/json','X-ADP-Expected-Account':account!.id},body:JSON.stringify({action:'save',collection,value:parsed.data})});const body:any=await r.json();if(!r.ok)throw Object.assign(Error(body.error||'Save failed. Please retry.'),{status:r.status});record=body.value;
    if((collection==='entries'||collection==='measurements'||collection==='workouts') && record?.id!==value.id)throw Error('The update was not confirmed. Please retry.');
    if(collection==='workouts'){
     const ack=workoutSchema.safeParse(record);
     if(!ack.success || ack.data.revision<=value.revision || !sameWorkout(ack.data,value))throw Error('Workout update not confirmed. Please retry.');
    }
    setLastSync(Date.now());}setData(prev=>collection==='targets'?{...prev,targets:record}:{...prev,[collection]:[...(prev[collection] as any[]).filter(x=>x.id!==record.id),record]});setError(null);return {value:record};}catch(e){const msg=(e as Error).message;if(!silent){setError(msg);toast.error(msg);}return {error:msg,status:(e as any).status};}finally{writeLock.current=false;setBusy(false);}}
 async function save(collection:Collection,value:any){return !!(await commit(collection,value)).value;}
 async function persistWorkout(value:Workout):Promise<SaveWorkoutResult>{return commit('workouts',value,true);}
 useEffect(()=>{if(!staging&&ready&&demo&&!account){try{sessionStorage.setItem(PREVIEW_KEY,JSON.stringify({version:1,data}));}catch{}}},[ready,demo,account,data,staging]);
 async function remove(collection:Collection,id:string) {if(!ready||writeLock.current){toast.info('Please wait for the current update, then try again.');return false;}if(collection==='targets'){toast.error('Targets must be edited, not deleted.');return false;}writeLock.current=true;generation.current++;setBusy(true);try{if(!demo){if(!online)throw Error('You are offline. Reconnect to delete this record.');const r=await fetch('/api/fitness',{method:'POST',signal:AbortSignal.timeout(20000),headers:{'Content-Type':'application/json','X-ADP-Expected-Account':account!.id},body:JSON.stringify({action:'delete',collection,id})});const b:any=await r.json();if(!r.ok)throw Error(b.error||'Could not delete record.');setLastSync(Date.now());}setData(prev=>({...prev,[collection]:(prev[collection] as any[]).filter(x=>x.id!==id)}));return true;}catch(e){toast.error((e as Error).message);return false;}finally{writeLock.current=false;setBusy(false);}}
 async function start(routine:Routine) {const current=data.workouts.find(w=>w.status==='active');if(current)return current;const w:Workout={id:uid(),templateId:routine.id,name:routine.name,date:dayKey(new Date(),data.targets.timezone),startedAt:Date.now(),finishedAt:null,status:'active',revision:0,cardioMinutes:routine.cardioMinutes??30,cardioCompleted:false,exercises:routine.exercises.map(e=>{const prev=previousExercise(data,e.exerciseId);return {id:uid(),exerciseId:e.exerciseId,rest:e.rest,notes:e.notes,sets:Array.from({length:e.sets},(_,i)=>({id:uid(),weight:prev?.sets[i]?.weight??e.weight,reps:prev?.sets[i]?.reps??e.reps,rpe:null,rir:null,completed:false}))};})};return await save('workouts',w)?w:null;}
 return <Context.Provider value={{readStatus,data,demo,ready,busy,online,account,authConfigured,save,persistWorkout,remove,refresh,start,setDemo:(b)=>{if(writeLock.current||account||!b)return;generation.current++;setDemo(true);setData(previewState(staging));},openAuth:()=>setAuthOpen(true),setAuthOpen,authOpen,lastSync,error}}>{children}</Context.Provider>;
}
export const useFitness=()=>useContext(Context);
