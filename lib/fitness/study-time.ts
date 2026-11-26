import {zonedTimestamp} from './reminders';

/** Format an instant in the workspace timezone for a datetime-local input. */
export function studyWallTime(timestamp:number,timezone:string):string {
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(timestamp));
 const part=(name:string)=>parts.find(p=>p.type===name)?.value??'';
 return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;
}
export function resolveStudySession(start:string,minutes:number,timezone:string,now=Date.now()) {
 if(!Number.isInteger(minutes)||minutes<1||minutes>720)return {ok:false as const,error:'Enter 1 to 720 whole minutes.'};
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(start))return {ok:false as const,error:'Choose a valid start date and time.'};
 const startedAt=zonedTimestamp(start.slice(0,10),start.slice(11),timezone);
 if(startedAt===null)return {ok:false as const,error:'That local time is invalid or does not exist in the workspace timezone.'};
 const finishedAt=startedAt+minutes*60000;
 if(finishedAt>now)return {ok:false as const,error:'Choose a session that has already finished.'};
 return {ok:true as const,startedAt,finishedAt,seconds:minutes*60,date:start.slice(0,10)};
}
