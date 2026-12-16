import type {StudyEvent} from './academics';
import {layoutDay,nextCalendarStart} from './calendar';
import {shiftDay} from './model';

const scheduledKinds = new Set(['Study','Lecture','Lab','Exam','Library','Deadline']);

/** Keep the original record separate from the clipped wall times used for display. */
export function academicAgenda(events:StudyEvent[],today:string,zone:string){
  const academic=events.filter(e=>scheduledKinds.has(e.kind));
  const originals=new Map(academic.map(e=>[e.id,e]));
  return Array.from({length:7},(_,i)=>{
    const date=shiftDay(today,i);
    const entries=layoutDay(academic,date,zone).map(({event})=>({
      source:originals.get(event.id)!,
      startTime:event.startTime,
      endTime:event.endTime,
    }));
    return {date,entries};
  });
}

export function upcomingExams(events:StudyEvent[],today:string,zone:string,at:number){
  return events.flatMap(event=>{
    if(event.kind!=='Exam')return [];
    const date=nextCalendarStart(event,today,zone,at);
    return date?[{event,date}]:[];
  }).sort((a,b)=>a.date.localeCompare(b.date)||a.event.startTime.localeCompare(b.event.startTime));
}
