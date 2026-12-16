import {StudyEvent,eventStartsOnDate} from './academics';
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
/** Both endpoints must exist in the account's zone. Never advance an old
 * series by iterating from its first week. A week in a DST gap is skipped. */
export function nextCalendarStart(event:StudyEvent,today:string,zone:string,at?:number):string|null {
 const elapsedDays=dayDistance(event.date,today);
 if(!Number.isFinite(elapsedDays))return null;
 const weekly=event.repeat==='weekly';
 if(!weekly&&elapsedDays>0)return null;
 const weeks=weekly?Math.max(0,Math.ceil(elapsedDays/7)):0;
 // At most: a past start today, a missing local endpoint, the next week.
 for(let i=0;i<(weekly?3:1);i++){
  const date=shiftDay(event.date,(weeks+i)*7);
  if(!eventStartsOnDate(event,date))return null;
  const bounds=occurrenceBounds(event,date,zone);
  if(bounds&&(at===undefined||bounds.start>=at))return date;
 }
 return null;
}

/** A weekly series may finish in the morning and start again the same
 * evening. Keep both clipped spans and retain the series ID for editing. */
function eventDaySegments(event:StudyEvent,date:string,zone?:string):StudyEvent[]{
 if(date<event.date)return [];
 const span=event.endDate?dayDistance(event.date,event.endDate):0;
 if(!Number.isInteger(span)||span<0||span>31)return [];
 const offset=dayDistance(event.date,date);
 const segments:StudyEvent[]=[];
 for(let i=event.repeat==='weekly'?offset%7:offset;i<=span;i+=7){
  if(i>offset)break;
  const occurrence=i?shiftDay(date,-i):date;
  const startTime=i===0?event.startTime:'00:00',endTime=i===span?event.endTime:'24:00';
  if(startTime>=endTime||!eventStartsOnDate(event,occurrence))continue;
  if(zone&&!occurrenceBounds(event,occurrence,zone))continue;
  segments.push({...event,startTime,endTime});
 }
 return segments;
}
export function eventDaySegment(event:StudyEvent,date:string,zone?:string):StudyEvent|null{
 return eventDaySegments(event,date,zone)[0]??null;
}
export const calendarEventOnDate=(event:StudyEvent,date:string,zone:string)=>!!eventDaySegment(event,date,zone);
export function layoutDay(events:StudyEvent[],date:string,zone?:string){
 const sorted=events.flatMap(e=>eventDaySegments(e,date,zone)).sort((a,b)=>a.startTime.localeCompare(b.startTime)||b.endTime.localeCompare(a.endTime));
 const result:{event:StudyEvent;column:number;columns:number}[]=[];
 let group:typeof result=[],ends:number[]=[],groupEnd=-1;
 const finish=()=>{for(const item of group)item.columns=ends.length;result.push(...group);group=[];ends=[];};
 for(const event of sorted){const start=minutesOf(event.startTime),end=minutesOf(event.endTime);if(start>=groupEnd){finish();groupEnd=-1;}let column=ends.findIndex(n=>n<=start);if(column<0)column=ends.length;ends[column]=end;group.push({event,column,columns:1});groupEnd=Math.max(groupEnd,end);}
 finish();return result;
}

/** Compare day segments and weekly series without expanding an unbounded calendar. */
type EventSegment={event:StudyEvent;offset:number;date:string;until:string|null;weekly:boolean;start:number;end:number};
function eventSegments(e:StudyEvent):EventSegment[]{
 const span=e.endDate?dayDistance(e.date,e.endDate):0;
 if(!Number.isInteger(span)||span<0||span>31)return [];
 return Array.from({length:span+1},(_,i)=>({event:e,offset:i,date:shiftDay(e.date,i),until:e.repeat==='weekly'?(e.repeatUntil?shiftDay(e.repeatUntil,i):null):shiftDay(e.date,i),weekly:e.repeat==='weekly',start:i===0?minutesOf(e.startTime):0,end:i===span?minutesOf(e.endTime):1440})).filter(s=>s.start<s.end);
}
function segmentsOverlap(a:EventSegment,b:EventSegment,zone?:string){
 if(a.start>=b.end||b.start>=a.end)return false;
 const first=a.date>b.date?a.date:b.date;
 if(dayDistance(a.date,b.date)%7!==0)return false;
 const occurs=(segment:EventSegment,date:string)=>
  (!segment.until||date<=segment.until)&&(!zone||!!occurrenceBounds(segment.event,shiftDay(date,-segment.offset),zone));
 // Check the next weeks too when one side's first overlap is skipped by DST.
 for(let i=0;i<(zone&&a.weekly&&b.weekly?3:1);i++){
  const date=i?shiftDay(first,i*7):first;
  if(occurs(a,date)&&occurs(b,date))return true;
 }
 return false;
}
export function overlappingEvents(draft:StudyEvent,events:StudyEvent[],zone?:string){
 const segments=eventSegments(draft);
 return events.filter(e=>e.id!==draft.id&&eventSegments(e).some(a=>segments.some(b=>segmentsOverlap(a,b,zone))));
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

/** An explicitly all-day record keeps its civil date span; a timed overnight
 * continuation stays on the clock, even when a middle segment fills a day. */
export const calendarAllDay=(event:StudyEvent)=>event.startTime==='00:00'&&event.endTime==='24:00';

export function calendarClockChanges(date:string,zone:string){
 const tomorrow=shiftDay(date,1),start=zonedTimestamp(date,'00:00',zone),end=zonedTimestamp(tomorrow,'00:00',zone);
 const minute=60000;
 if(start!==null&&end!==null&&end-start===1440*minute)return [];
 const formatter=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',
   hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 // Bracket the civil day even in zones whose clocks change at midnight.
 // When midnight repeats, include both instances at the start of this day.
 const from=start??Date.parse(date+'T00:00:00Z')-36*60*minute;
 const until=end??Date.parse(tomorrow+'T00:00:00Z')+36*60*minute;
 const counts=new Uint8Array(1440);
 for(let instant=from;instant<until;instant+=minute){
  const parts=Object.fromEntries(formatter.formatToParts(instant).map(part=>[part.type,part.value]));
  if(`${parts.year}-${parts.month}-${parts.day}`===date)counts[Number(parts.hour)*60+Number(parts.minute)]++;
 }
 const changes:{start:number;end:number;kind:'skipped'|'repeated'}[]=[];
 for(let m=0;m<counts.length;m++){
  const kind=counts[m]===0?'skipped':counts[m]>1?'repeated':null;
  if(!kind)continue;
  const last=changes.at(-1);
  if(last?.kind===kind&&last.end===m)last.end++;
  else changes.push({start:m,end:m+1,kind});
 }
 return changes;
}
