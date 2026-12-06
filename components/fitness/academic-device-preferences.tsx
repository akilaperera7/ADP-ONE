'use client';
import {useEffect,useState} from 'react';
import {z} from 'zod';

const taskSchema=z.object({id:z.string().uuid(),title:z.string().trim().min(1).max(200),done:z.boolean()});
const planSchema=z.object({copiedAt:z.number().int().positive(),tasks:z.array(taskSchema).max(50)});
const prefsSchema=z.object({activePlanSubject:z.string().min(1).max(150).optional(),goals:z.record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/),z.number().int().min(0).max(1440)),plans:z.record(z.string().min(1).max(150),planSchema),hidden:z.array(z.string().min(1).max(150)).max(100)});
export type AcademicDevicePreferences=z.infer<typeof prefsSchema>;
export const PLAN_STALE_MS=7*24*60*60*1000;
const blank:AcademicDevicePreferences={goals:{},plans:{},hidden:[]};
export function useAcademicDevicePreferences(owner?:string){
 const key=owner?'adp-academics-device-v1:'+owner:'';
 const [state,setState]=useState<{key:string;value:AcademicDevicePreferences;error:string}>({key:'',value:blank,error:''});
 useEffect(()=>{if(!key)return;const reload=()=>{try{const raw=localStorage.getItem(key);setState({key,value:raw?prefsSchema.parse(JSON.parse(raw)):blank,error:''});}catch{setState({key,value:blank,error:'Could not read settings on this device.'});}};reload();window.addEventListener('storage',reload);return()=>window.removeEventListener('storage',reload);},[key]);
 const ready=!!key&&state.key===key;
 const value=ready?state.value:blank,error=ready?state.error:'';
 const update=(change:(p:AcademicDevicePreferences)=>AcademicDevicePreferences)=>{if(!ready||error)return false;try{const raw=localStorage.getItem(key);const current=raw?prefsSchema.parse(JSON.parse(raw)):blank;const next=prefsSchema.parse(change(current));localStorage.setItem(key,JSON.stringify(next));setState({key,value:next,error:''});return true;}catch{return false;}};
 return {ready,value,error,update};
}
export function localGoalMinutes(input:string){const value=input.trim().replace(',','.');if(!value)return 0;if(!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value))return null;const hours=Number(value);return Number.isFinite(hours)&&hours>=0&&hours<=24?Math.round(hours*60):null;}
export function shortAcademicDate(date:string){return new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));}
