'use client';
import React,{createContext,useContext,useEffect,useRef,useState} from 'react';
import {useFitness} from './store';
import {useStagingAccess} from './staging-access-gate';
import {recoverableWorkout,createWorkoutDraft,workoutJournalKey} from '@/lib/fitness/workout-journey';
import type {Routine} from '@/lib/fitness/model';
import {toast} from 'sonner';
import {WorkoutSession,readJournal} from '@/lib/fitness/workout-session';

const Context=createContext<{session:WorkoutSession;tick:number;loaded:boolean}|null>(null);
export const useWorkoutSession=()=>useContext(Context)?.session??null;
export function WorkoutProvider({children}:{children:React.ReactNode}){
 const fitness=useFitness();
 const key=workoutJournalKey(fitness.ready,fitness.demo,fitness.account?.id);
 return key?<SessionScope key={key} storageKey={key}>{children}</SessionScope>:<>{children}</>;
}
function SessionScope({storageKey,children}:{storageKey:string;children:React.ReactNode}){
 const fitness=useFitness(),latest=useRef(fitness);latest.current=fitness;
 const staging=useStagingAccess();
 const [tick,render]=useState(0);
 const alive=useRef(true);
 const [session]=useState(()=>new WorkoutSession(v=>{
   if(!alive.current||staging)return;
   const storage=storageKey.endsWith(':preview')?sessionStorage:localStorage;
   if(v)storage.setItem(storageKey,JSON.stringify(v));else storage.removeItem(storageKey);
 },w=>alive.current?latest.current.persistWorkout(w):Promise.resolve({error:'Account changed. Sign in again to continue.'}),()=>{if(alive.current)render(v=>v+1);}));
 const [loaded,setLoaded]=useState(false);
 useEffect(()=>{
   alive.current=true;
   if(!staging)try{const storage=storageKey.endsWith(':preview')?sessionStorage:localStorage;const saved=readJournal(storage.getItem(storageKey));if(saved)session.restore(saved);}catch{session.storageError=true;}
   setLoaded(true);
   return()=>{alive.current=false;};
 },[session,storageKey,staging]);
 useEffect(()=>{
   if(!loaded)return;
   const active=fitness.data.workouts.find(w=>w.status==='active');
   if(!session.value||(session.value.workout.status==='completed'&&!session.value.dirty&&!session.value.pending&&active&&active.id!==session.value.workout.id)){if(active)session.open(active);}
   else if(session.value.workout.revision===0&&active&&active.id!==session.value.workout.id)session.markConflict('Another workout is active in your account. Review the saved session before continuing.');
   else session.reconcile(fitness.data.workouts.find(w=>w.id===session.value?.workout.id));
 },[loaded,fitness.data.workouts,session]);
 useEffect(()=>{
   if(!loaded||!fitness.online||fitness.busy||session.conflict||!session.value?.dirty&& !session.value?.pending)return;
   const timer=setTimeout(()=>{
     if(document.visibilityState==='visible')void session.flush();
   },session.error?10000:650);
   return()=>clearTimeout(timer);
 },[tick,loaded,fitness.online,fitness.busy,session]);
 useEffect(()=>{
   // Edits are journaled synchronously. Starting a fresh request on pagehide
   // races document teardown and can send an old account’s pending write.
   const flush=()=>{
     if(!staging&&loaded&&document.visibilityState==='visible'&&navigator.onLine)void session.flush();
   };
   const storage=(event:StorageEvent)=>{if(!staging&&event.key===storageKey&&session.value&&event.newValue!==JSON.stringify(session.value))session.markConflict('This workout is open in another tab. Your current copy is kept. Reload the saved version to continue in this tab.');};
   const before=(e:BeforeUnloadEvent)=>{if(session.storageError&&(session.value?.dirty||session.value?.pending)){e.preventDefault();e.returnValue='';}};
   window.addEventListener('online',flush);window.addEventListener('beforeunload',before);window.addEventListener('storage',storage);document.addEventListener('visibilitychange',flush);
   return()=>{window.removeEventListener('online',flush);window.removeEventListener('beforeunload',before);window.removeEventListener('storage',storage);document.removeEventListener('visibilitychange',flush);};
 },[session,storageKey,staging,loaded]);
 return <Context.Provider value={{session,tick,loaded}}>{children}</Context.Provider>;
}

/** All Training entry points use the same owner-scoped journal, including initial save retries. */
export function useTrainingJourney(){
 const fitness=useFitness(),scope=useContext(Context);
 const session=scope?.session;
 const active=recoverableWorkout(session?.value,fitness.data.workouts);
 const start=(routine:Routine)=>{
  if(!scope?.loaded||!session||fitness.busy)return null;
  const existing=recoverableWorkout(session.value,fitness.data.workouts);
  if(existing)return existing;
  if(!fitness.online&&!fitness.demo){toast.error('Reconnect before starting a new workout.');return null;}
  if(!routine.exercises.length||routine.exercises.some(e=>!fitness.data.exercises.some(x=>x.id===e.exerciseId))){toast.error('Add or replace unavailable exercises before starting.');return null;}
  const workout=session.begin(createWorkoutDraft(fitness.data,routine));
  // A failed initial save leaves the same ID in the journal, not a second session.
  if(fitness.online)void session.flush();
  return workout;
 };
 return {active,start,loaded:scope?.loaded??false};
}
