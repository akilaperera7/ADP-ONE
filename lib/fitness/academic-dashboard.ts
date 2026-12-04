import {monday,shiftDay} from './model';
import type {StudySession} from './academics';

export type StudyPeriod='Today'|'Week'|'Month';
const dayMs=86_400_000;
export const diffAcademicDays=(a:string,b:string)=>Math.round((Date.parse(a+'T00:00:00Z')-Date.parse(b+'T00:00:00Z'))/dayMs);
const dayName=(d:string)=>new Intl.DateTimeFormat('en',{weekday:'short',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
export function academicPerformance(sessions:readonly StudySession[],today:string,period:StudyPeriod){
 const totals=new Map<string,number>();
 for(const s of sessions){if(s.seconds>0&&Number.isFinite(s.seconds)&&s.date<=today)totals.set(s.date,(totals.get(s.date)??0)+s.seconds);}
 const sum=(start:string,end:string)=>{let n=0;for(let d=start;d<=end;d=shiftDay(d,1))n+=totals.get(d)??0;return n;};
 const month=today.slice(0,7)+'-01';
 const prevMonth=shiftDay(month,-1).slice(0,7)+'-01';
 const monthEnd=shiftDay(new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),1)).toISOString().slice(0,10),-1);
 const start=period==='Today'?today:period==='Week'?monday(today):month;
 const lastStart=period==='Today'?shiftDay(today,-1):period==='Week'?shiftDay(start,-7):prevMonth;
 const lastLimit=period==='Month'?shiftDay(month,-1):shiftDay(lastStart,period==='Week'?6:0);
 const max=(a:string,b:string)=>a>b?a:b,min=(a:string,b:string)=>a<b?a:b;
 const comparableEnd=min(lastLimit,shiftDay(lastStart,diffAcademicDays(today,start)));
 const total=sum(start,today),previous=sum(lastStart,comparableEnd);
 const bars=period==='Today'?[{label:'Yesterday',current:sum(lastStart,lastStart),previous:0,future:false,key:lastStart},{label:'Today',current:total,previous:0,future:false,key:today}]:
  Array.from({length:period==='Week'?7:Math.ceil(Number(monthEnd.slice(-2))/7)},(_,i)=>{
   const step=period==='Week'?1:7,d=shiftDay(start,i*step),end=min(period==='Week'?shiftDay(start,6):monthEnd,shiftDay(d,step-1)),p=shiftDay(lastStart,i*step);
   return {label:period==='Week'?dayName(d):String(Number(d.slice(-2)))+'–'+String(Number(end.slice(-2))),current:sum(d,max(shiftDay(d,-1),min(end,today))),previous:sum(p,min(lastLimit,shiftDay(p,step-1))),future:d>today,key:d};
  });
 return {total,previous,bars,today:totals.get(today)??0,yesterday:totals.get(shiftDay(today,-1))??0};
}
