import {StudyEvent,eventOnDate,eventStartsOnDate} from './academics';
import {shiftDay} from './model';
import {zonedTimestamp,occurrenceBounds} from './reminders';
export const minutesOf=(time:string)=>{const [h,m]=time.split(':').map(Number);return h*60+m;};
export const timeOf=(minutes:number)=>{const n=Math.max(0,Math.min(1440,Math.round(minutes)));return `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;};
export const dayDistance=(a:string,b:string)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000);
export function moveCalendarEvent(event:StudyEvent,occurrence:string,date:string,start?:number):StudyEvent{
 const delta=dayDistance(occurrence,date),duration=minutesOf(event.endTime)-minutesOf(event.startTime);
 const nextStart=Math.max(0,Math.min(1440-duration,start??minutesOf(event.startTime)));
 return {...event,date:shiftDay(event.date,delta),...(event.endDate?{endDate:shiftDay(event.endDate,delta)}:{}),repeatUntil:event.repeatUntil?shiftDay(event.repeatUntil,delta):'',startTime:timeOf(nextStart),endTime:timeOf(nextStart+duration)};
}
/** A skipped DST occurrence has no day segments, including across midnight. */
export function eventDaySegment(event:StudyEvent,date:string,zone?:string):StudyEvent|null{
 if(!eventOnDate(event,date))return null;
 const span=event.endDate?dayDistance(event.date,event.endDate):0;
 if(!Number.isInteger(span)||span<0||span>31)return null;
 for(let i=0;i<=span;i++){
  const occurrence=shiftDay(date,-i);
  if(!eventStartsOnDate(event,occurrence)||(zone&&!occurrenceBounds(event,occurrence,zone)))continue;
  const startTime=i===0?event.startTime:'00:00',endTime=i===span?event.endTime:'24:00';
  if(startTime<endTime)return {...event,startTime,endTime};
 }
 return null;
}
export const calendarEventOnDate=(event:StudyEvent,date:string,zone:string)=>!!eventDaySegment(event,date,zone);
export function layoutDay(events:StudyEvent[],date:string,zone?:string){
 const sorted=events.flatMap(e=>{const segment=eventDaySegment(e,date,zone);return segment?[segment]:[];}).sort((a,b)=>a.startTime.localeCompare(b.startTime)||b.endTime.localeCompare(a.endTime));
 const result:{event:StudyEvent;column:number;columns:number}[]=[];
 let group:typeof result=[],ends:number[]=[],groupEnd=-1;
 const finish=()=>{for(const item of group)item.columns=ends.length;result.push(...group);group=[];ends=[];};
 for(const event of sorted){const start=minutesOf(event.startTime),end=minutesOf(event.endTime);if(start>=groupEnd){finish();groupEnd=-1;}let column=ends.findIndex(n=>n<=start);if(column<0)column=ends.length;ends[column]=end;group.push({event,column,columns:1});groupEnd=Math.max(groupEnd,end);}
 finish();return result;
}

/** Compare day segments and weekly series without expanding an unbounded calendar. */
type EventSegment={date:string;until:string|null;weekly:boolean;start:number;end:number};
function eventSegments(e:StudyEvent):EventSegment[]{
 const span=e.endDate?dayDistance(e.date,e.endDate):0;
 if(!Number.isInteger(span)||span<0||span>31)return [];
 return Array.from({length:span+1},(_,i)=>({date:shiftDay(e.date,i),until:e.repeat==='weekly'?(e.repeatUntil?shiftDay(e.repeatUntil,i):null):shiftDay(e.date,i),weekly:e.repeat==='weekly',start:i===0?minutesOf(e.startTime):0,end:i===span?minutesOf(e.endTime):1440})).filter(s=>s.start<s.end);
}
function segmentsOverlap(a:EventSegment,b:EventSegment){
 if(a.start>=b.end||b.start>=a.end)return false;
 const occurs=(s:EventSegment,date:string)=>date>=s.date&&(!s.until||date<=s.until)&&(s.weekly?dayDistance(s.date,date)%7===0:date===s.date);
 if(!a.weekly)return occurs(b,a.date);
 if(!b.weekly)return occurs(a,b.date);
 if(dayDistance(a.date,b.date)%7!==0)return false;
 const first=a.date>b.date?a.date:b.date;
 return (!a.until||first<=a.until)&&(!b.until||first<=b.until);
}
export function overlappingEvents(draft:StudyEvent,events:StudyEvent[]){
 const segments=eventSegments(draft);
 return events.filter(e=>e.id!==draft.id&&eventSegments(e).some(a=>segments.some(b=>segmentsOverlap(a,b))));
}
export function changeEventDate(event:StudyEvent,date:string):StudyEvent{
 if(!date)return event;
 const span=event.endDate?Math.max(0,dayDistance(event.date,event.endDate)):0;
 const endDate=shiftDay(date,span);
 return {...event,date,endDate,repeatUntil:event.repeatUntil?shiftDay(event.repeatUntil,dayDistance(event.date,date)):event.repeatUntil};
}

/** Validate editor and direct manipulation using the same wall-time rules. */
export function calendarDraftError(e:StudyEvent,zone:string):string|null{
 const validDate=(d:string)=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
 const validTime=(t:string)=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t);
 const end=e.endDate||e.date;
 if(!e.title.trim()||!e.subject.trim())return 'Enter a title and topic.';
 if(!validDate(e.date)||!validDate(end)||!validTime(e.startTime)||!(validTime(e.endTime)||e.endTime==='24:00'))return 'Enter valid dates and times.';
 const span=dayDistance(e.date,end);
 if(span<0||span>31||(span===0&&e.endTime<=e.startTime))return 'The event must end after it starts and span at most 31 days.';
 if(e.repeat==='weekly'&&e.repeatUntil&&(!validDate(e.repeatUntil)||e.repeatUntil<e.date))return 'Repeat until must be on or after the start date.';
 if(e.repeat==='weekly'&&span*1440+minutesOf(e.endTime)-minutesOf(e.startTime)>7*1440)return 'Weekly events cannot overlap their own next occurrence.';
 const start=zonedTimestamp(e.date,e.startTime,zone),finish=zonedTimestamp(e.endTime==='24:00'?shiftDay(end,1):end,e.endTime==='24:00'?'00:00':e.endTime,zone);
 if(start===null||finish===null)return 'That local time does not exist in the selected timezone.';
 if(finish<=start)return 'The event must end after it starts.';
 return null;
}
