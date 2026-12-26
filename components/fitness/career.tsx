'use client';
import React,{useEffect,useRef,useState} from 'react';
import {CalendarDays,Check,ChevronLeft,ChevronRight,Plus,Search,ArrowUpRight,Repeat2,Flag,ListTodo,Target,SlidersHorizontal,GripVertical,MoveVertical} from 'lucide-react';
import {toast} from 'sonner';
import {useFitness} from './store';
import {getDevicePreference} from './device-preferences';
import {useProfileDay} from './use-profile-day';
import {Button,IconButton} from './common';
import CalendarEventEditor from './calendar-event-editor';
import './calendar-detail.css';
import {calendarBlockGeometry,calendarInitialScroll,calendarTargets} from '@/lib/fitness/calendar-grid';
import {TaskEditor} from './academics';
import {StudyEvent,AcademicTask,SUBJECTS,subjectColor,eventStartsOnDate} from '@/lib/fitness/academics';
import {shiftDay,monday,uid} from '@/lib/fitness/model';
import {minutesOf,timeOf,dayDistance,moveCalendarEvent,layoutDay,calendarDraftError,overlappingEvents,calendarAllDay,calendarClockChanges,nextCalendarStart,eventDaySegment} from '@/lib/fitness/calendar';

const fmt=(date:string,opts:Intl.DateTimeFormatOptions={day:'numeric',month:'short'})=>new Date(date+'T12:00:00Z').toLocaleDateString('en-GB',{...opts,timeZone:'UTC'});
const kindLabels:Partial<Record<StudyEvent['kind'],string>>={Personal:'Life',Lecture:'Class',Library:'Lib',Deadline:'Due'};
const names=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
type View='Week'|'Month'|'Day'|'Agenda';
const eventColour=(e:StudyEvent)=>e.color||subjectColor(e.subject);
export default function CareerView(){
 const {data,save,busy,demo,account,readStatus,online,refresh,openAuth}=useFitness(),today=useProfileDay(data.targets.timezone);
 const [selected,setSelected]=useState(today),[anchor,setAnchor]=useState(today),[view,setView]=useState<View>('Week');
 const [mobile,setMobile]=useState(false),[hourHeight,setHourHeight]=useState(56),[showTools,setShowTools]=useState(false);
 const timeBody=useRef<HTMLDivElement>(null);
 const dayDetails=useRef<HTMLHeadingElement>(null);
 const zone=data.targets.timezone;
 const lastToday=useRef(today);
 // Follow midnight or a profile-zone change only when viewing today.
 useEffect(()=>{
  if(lastToday.current===selected&&selected!==today){setSelected(today);setAnchor(today);}
  lastToday.current=today;
 },[today,selected]);
 const px=hourHeight/60;const [now,setNow]=useState(Date.now);useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),60000);return()=>clearInterval(t);},[]);const currentTime=new Intl.DateTimeFormat('en-GB',{timeZone:data.targets.timezone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(now));
 useEffect(()=>{const media=window.matchMedia('(max-width: 767px)');const update=()=>setMobile(media.matches);update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
 useEffect(()=>{
  const preferred=getDevicePreference('adp-calendar-default',account?.id);
  setView(preferred==='Day'||preferred==='Month'?preferred:'Week');
 },[account?.id]);
 useEffect(()=>{setHourHeight(mobile&&view==='Week'?44:64);},[mobile,view]);
 const [query,setQuery]=useState(''),[subject,setSubject]=useState('All topics'),[eventEdit,setEventEdit]=useState<StudyEvent|null>(null),[taskEdit,setTaskEdit]=useState<AcademicTask|null>(null);
 useEffect(()=>{
  const read=()=>{
   const params=new URLSearchParams(location.hash.split('?')[1]||'');
   const id=params.get('event'),date=params.get('date');
   const event=id?data.studyEvents.find(e=>e.id===id):null;
   if(id&&!event)return;
   const validDate=date&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date+'T12:00:00Z'))&&shiftDay(date,0)===date;
   if(validDate){setSelected(date);setAnchor(date);}
   if(event)setEventEdit(event);
   if(event||validDate)history.replaceState(history.state,'',location.pathname+location.search+location.hash.split('?')[0]);
  };
  const frame=requestAnimationFrame(read);
  window.addEventListener('hashchange',read);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('hashchange',read);};
 },[data.studyEvents]);
 const [touchMove,setTouchMove]=useState<{id:string;start:number}|null>(null);
 const touchDrag=useRef<{event:StudyEvent;date:string;y:number;start:number}|null>(null);
 const [selection,setSelection]=useState<{date:string;start:number;end:number}|null>(null),[resizing,setResizing]=useState<{id:string;end:number}|null>(null);
 const drag=useRef<{event:StudyEvent;date:string}|null>(null),range=useRef<{date:string;start:number;end:number}|null>(null),resize=useRef<{event:StudyEvent;y:number;end:number}|null>(null),ignoreClick=useRef(false),scroller=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const el=scroller.current;
  if(!el||(view!=='Week'&&view!=='Day'))return;
  const allDayHeight=0; // All-day items are outside the scrolling timeline.
  const labelHeight=el.querySelector('.planner-hour-labels > span:nth-child(7)')?.getBoundingClientRect().height??0;
  el.scrollTo({top:mobile?calendarInitialScroll(hourHeight,allDayHeight,labelHeight):7.5*60});
 },[view,mobile,hourHeight]);
 useEffect(()=>{
  const el=scroller.current;
  if(!el||view!=='Week'||!mobile)return;
  const reveal=()=>{
   const date=el.querySelector<HTMLElement>('.planner-time-head > button[aria-pressed=true]');
   const axis=el.querySelector<HTMLElement>('.planner-zone');
   if(!date||!axis)return;
   const rect=date.getBoundingClientRect(), left=axis.getBoundingClientRect().right;
   const right=el.getBoundingClientRect().left+el.clientWidth;
   if(rect.left<left)el.scrollLeft+=rect.left-left;
   else if(rect.right>right)el.scrollLeft+=rect.right-right;
  };
  reveal();
  const observer=new ResizeObserver(reveal);observer.observe(el);
  return ()=>observer.disconnect();
 },[view,mobile,selected]);
 const match=(title:string,topic:string)=>(subject==='All topics'||subject===topic)&&(!query||`${title} ${topic}`.toLowerCase().includes(query.toLowerCase()));
 const events=data.studyEvents.filter(e=>match(e.title,e.subject)),tasks=data.academicTasks.filter(t=>match(t.title,t.subject));
 const topics=Array.from(new Set([...SUBJECTS,...data.studyEvents.map(e=>e.subject),...data.academicTasks.map(t=>t.subject)]));
 const first=anchor.slice(0,7)+'-01',monthDays=Array.from({length:42},(_,i)=>shiftDay(monday(first),i)),weekDays=Array.from({length:7},(_,i)=>shiftDay(monday(anchor),i)),visibleDays=view==='Day'?[anchor]:weekDays;
 const monthKey=first.slice(0,7);
 const dayLayouts=React.useMemo(()=>{
  const days=view==='Month'?monthDays:view==='Agenda'?Array.from({length:30},(_,i)=>shiftDay(anchor,i)):visibleDays;
  return new Map(days.map(date=>[date,layoutDay(events,date,zone)]));
 },[view,anchor,zone,data.studyEvents,subject,query]);
 const onDate=(date:string)=>dayLayouts.get(date)??[];
 const dueOn=(date:string)=>tasks.filter(t=>!t.completed&&t.dueDate===date);
 const clockDays=React.useMemo(()=>new Map(
  (view==='Day'||view==='Week'?visibleDays:[]).map(date=>[date,calendarClockChanges(date,zone)])
 ),[view,anchor,zone]);
 const changes=[...clockDays].flatMap(([date,list])=>list.map(change=>
   `${fmt(date)} · ${timeOf(change.start)}–${timeOf(change.end)} ${change.kind==='skipped'?'skipped':'repeats (first occurrence used)'}`));
 const monthSummary=React.useMemo(()=>{
  if(!mobile||view!=='Month')return null;
  let total=0,training=0,study=0,deadlines=tasks.filter(t=>!t.completed&&t.dueDate.startsWith(monthKey)).length;
  let upcoming:{event:StudyEvent;date:string}|undefined;
  for(const date of monthDays.filter(d=>d.startsWith(monthKey))){
   for(const event of events){
    if(!eventStartsOnDate(event,date)||!eventDaySegment(event,date,data.targets.timezone))continue;
    total++;
    if(event.kind==='Gym')training++;
    if(event.kind==='Study')study++;
    if(event.kind==='Deadline')deadlines++;
    if(date<today||(date===today&&nextCalendarStart(event,today,zone,now)!==date))continue;
    if(!upcoming||date<upcoming.date||(date===upcoming.date&&event.startTime<upcoming.event.startTime))upcoming={event,date};
   }
  }
  return {counts:[['Events',total],['Training',training],['Study',study],['Deadlines',deadlines]] as const,upcoming};
 },[mobile,view,monthKey,data.studyEvents,data.academicTasks,data.targets.timezone,query,subject,today,currentTime]);
 const exams=React.useMemo(()=>data.studyEvents.flatMap(event=>{
  if(event.kind!=='Exam')return [];
  const date=nextCalendarStart(event,today,zone,now);
  return date?[{...event,date}]:[];
 }).sort((a,b)=>a.date.localeCompare(b.date)||a.startTime.localeCompare(b.startTime)),[data.studyEvents,zone,today,now]);
 const examSubjects=Array.from(new Set(exams.map(e=>e.subject))),nextExams=examSubjects.map(s=>exams.find(e=>e.subject===s)!);
 const schedule=onDate(selected);
 const allDayIds=new Set(events.filter(calendarAllDay).map(event=>event.id));
 const original=(event:StudyEvent)=>data.studyEvents.find(item=>item.id===event.id)??event;
 const edit=(event:StudyEvent)=>setEventEdit(original(event));
 const showSchedule=(date:string)=>{
  selectDate(date);
  requestAnimationFrame(()=>{
   dayDetails.current?.focus({preventScroll:true});
   dayDetails.current?.scrollIntoView({block:'start'});
  });
 };
 const pending=tasks.filter(t=>!t.completed&&t.dueDate).sort((a,b)=>a.dueDate.localeCompare(b.dueDate));
 const addEvent=(date=selected,start=9*60,end=start+60)=>setEventEdit({id:uid(),title:'',subject:subject==='All topics'?SUBJECTS[0]:subject,date,startTime:timeOf(Math.min(start,1425)),endTime:timeOf(Math.max(Math.min(start,1425)+15,Math.min(end,1440))),repeat:'none',repeatUntil:'',kind:'Study',notes:'',color:''});
 const addTask=()=>setTaskEdit({id:uid(),title:'',subject:subject==='All topics'?SUBJECTS[0]:subject,dueDate:selected,priority:'Medium',completed:false,createdAt:Date.now()});
 const selectDate=(date:string)=>{setSelected(date);setAnchor(date);};
 const navigate=(n:number)=>{if(view==='Month'){const d=new Date(first+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);selectDate(d.toISOString().slice(0,10));}else selectDate(shiftDay(anchor,n*(view==='Day'?1:view==='Agenda'?30:7)));};
 const saveMove=async(original:StudyEvent,next:StudyEvent)=>{if(busy||JSON.stringify(original)===JSON.stringify(next))return;const error=calendarDraftError(next,data.targets.timezone);if(error){toast.error(error);return;}const collisions=overlappingEvents(next,data.studyEvents,zone);if(collisions.length&&!window.confirm('This overlaps '+collisions.map(x=>x.title).join(', ')+'. Save anyway?'))return;if(original.repeat==='weekly'&&!window.confirm('Apply this time/date change to every event in the weekly series?'))return;if(await save('studyEvents',next))toast.success('Calendar updated',{action:{label:'Undo',onClick:()=>void save('studyEvents',original)}});};
 const drop=(e:React.DragEvent,date:string,start?:number)=>{e.preventDefault();const moving=drag.current;drag.current=null;if(moving)void saveMove(moving.event,moveCalendarEvent(moving.event,moving.date,date,start));};
 const at=(e:{clientY:number;currentTarget:EventTarget & HTMLDivElement})=>Math.max(0,Math.min(1425,Math.floor((e.clientY-e.currentTarget.getBoundingClientRect().top)/px/15)*15));
 const timeGrid=(date:string)=>{
  const items=onDate(date).filter(item=>!allDayIds.has(item.event.id));
  const blocks=items.map(({event,column,columns})=>({
   event,column,columns,
   ...calendarBlockGeometry(minutesOf(event.startTime),minutesOf(event.endTime),hourHeight)
  }));
  return calendarTargets(blocks,hourHeight*24).map(group=>{
   const e=group.items[0].event;
   const single=group.items.length===1;
   const editable=single&&!busy&&!(e.endDate&&e.endDate>e.date);
   const handles=editable&&(!mobile||view==='Day')&&group.items[0].height>=44;
   const preview=single?calendarBlockGeometry(minutesOf(e.startTime),minutesOf(e.endTime),hourHeight,
    touchMove?.id===e.id?touchMove.start:undefined,resizing?.id===e.id?resizing.end:undefined):null;
   const label=single?`${e.title}, ${fmt(date)}, ${e.startTime} to ${e.endTime}. Edit event`:
    `${group.items.length} events, ${fmt(date)} from ${e.startTime}. Open day schedule`;
   return <div key={e.id+':'+e.startTime} className="calendar-target" style={{top:group.top,height:group.height}}>
    <button type="button" className="calendar-hit" title={label} aria-label={label}
     draggable={!mobile&&editable}
     onDragStart={d=>{
      if(resize.current||touchDrag.current){d.preventDefault();return;}
      drag.current={event:e,date};d.dataTransfer.setData('text/plain',e.id);d.dataTransfer.effectAllowed='move';
     }}
     onDragEnd={()=>{drag.current=null;}}
     onClick={d=>{
      d.stopPropagation();
      if(ignoreClick.current){ignoreClick.current=false;return;}
      if(single)edit(e);
      else showSchedule(date);
     }}>
     {group.items.map(({event,column,columns,top,height})=>{
      const compact=height<24;
      const shortKind=kindLabels[event.kind]??event.kind;
      return <span key={event.id+':'+event.startTime}
       className={`planner-event timed-event ${compact?'compact-timed-event':''} ${event.kind==='Exam'?'is-exam':''}`}
       data-event-kind={event.kind} data-event-custom={event.color?'true':undefined}
       style={{'--event-colour':eventColour(event),top:(preview?.top??top)-group.top,height:preview?.height??height,
        left:`calc(${column/columns*100}% + 1px)`,width:`calc(${100/columns}% - 2px)`} as React.CSSProperties}>
       {mobile&&view==='Week'
        ?!compact&&columns===1&&<b>{shortKind}</b>
        :<><span className="event-time">{event.startTime}<span className="event-end"> – {event.endTime}</span></span>
          <b>{event.title}</b>{height>=60&&<small>{event.subject}{event.repeat==='weekly'&&<Repeat2 size={12}/>}</small>}</>}
      </span>;
     })}
    </button>
    {handles&&mobile&&<span role="slider" tabIndex={0} aria-label={`Move ${e.title} start time`} aria-valuemin={0} aria-valuemax={1440-(minutesOf(e.endTime)-minutesOf(e.startTime))} aria-valuenow={touchMove?.id===e.id?touchMove.start:minutesOf(e.startTime)} aria-valuetext={timeOf(touchMove?.id===e.id?touchMove.start:minutesOf(e.startTime))} className="event-touch-move" aria-orientation="vertical" onClick={c=>c.stopPropagation()} onKeyDown={k=>{if(k.key==='ArrowDown'||k.key==='ArrowUp'){k.preventDefault();k.stopPropagation();void saveMove(e,moveCalendarEvent(e,date,date,minutesOf(e.startTime)+(k.key==='ArrowDown'?15:-15)));}}} onPointerDown={p=>{p.preventDefault();p.stopPropagation();if(busy||resize.current)return;ignoreClick.current=true;touchDrag.current={event:e,date,y:p.clientY,start:minutesOf(e.startTime)};p.currentTarget.setPointerCapture(p.pointerId);}} onPointerMove={p=>{const r=touchDrag.current;if(!r)return;const duration=minutesOf(r.event.endTime)-minutesOf(r.event.startTime);r.start=Math.max(0,Math.min(1440-duration,Math.round((minutesOf(r.event.startTime)+(p.clientY-r.y)/px)/15)*15));setTouchMove({id:r.event.id,start:r.start});}} onPointerUp={p=>{p.stopPropagation();const r=touchDrag.current;touchDrag.current=null;setTouchMove(null);setTimeout(()=>{ignoreClick.current=false;},0);if(r)void saveMove(r.event,moveCalendarEvent(r.event,r.date,r.date,r.start));}} onPointerCancel={()=>{touchDrag.current=null;setTouchMove(null);ignoreClick.current=false;}}><GripVertical size={17} aria-hidden="true"/></span>}
    {handles&&<span role="slider" tabIndex={0} aria-label={`Resize ${e.title}`} aria-valuemin={minutesOf(e.startTime)+15} aria-valuemax={1440} aria-valuenow={minutesOf(e.endTime)} aria-valuetext={e.endTime} className="event-resize" aria-orientation="vertical" onKeyDown={k=>{if(k.key==='ArrowDown'||k.key==='ArrowUp'){k.preventDefault();k.stopPropagation();void saveMove(e,{...e,endTime:timeOf(Math.max(minutesOf(e.startTime)+15,Math.min(1440,minutesOf(e.endTime)+(k.key==='ArrowDown'?15:-15))))});}}} onClick={c=>c.stopPropagation()} onPointerDown={p=>{p.preventDefault();p.stopPropagation();if(busy)return;ignoreClick.current=true;resize.current={event:e,y:p.clientY,end:minutesOf(e.endTime)};p.currentTarget.setPointerCapture(p.pointerId);}} onPointerMove={p=>{if(!resize.current)return;const r=resize.current;r.end=Math.max(minutesOf(e.startTime)+15,Math.min(1440,Math.round((minutesOf(e.endTime)+(p.clientY-r.y)/px)/15)*15));setResizing({id:e.id,end:r.end});}} onPointerUp={p=>{p.stopPropagation();const r=resize.current;resize.current=null;setResizing(null);setTimeout(()=>{ignoreClick.current=false;},0);if(r)void saveMove(e,{...e,endTime:timeOf(r.end)});}} onPointerCancel={()=>{resize.current=null;setResizing(null);ignoreClick.current=false;}}><MoveVertical size={17} aria-hidden="true"/></span>}
   </div>;
  });
 };
 const deadlineButton=(t:AcademicTask)=><button key={t.id} className="planner-deadline" title={t.title} onClick={e=>{e.stopPropagation();setTaskEdit(t);}}><Flag size={10}/><span>{t.title}</span></button>;
 const endDate=view==='Week'?weekDays[6]:shiftDay(anchor,29);
 const fromDate=view==='Week'?weekDays[0]:anchor;
 const heading=view==='Day'?fmt(anchor,{weekday:'short',day:'numeric',month:'short'}):
  view==='Month'?fmt(anchor,{month:'long',year:'numeric'}):
  `${fmt(fromDate,fromDate.slice(0,7)===endDate.slice(0,7)?{day:'numeric'}:{day:'numeric',month:'short'})} – ${fmt(endDate,{day:'numeric',month:'short',year:'numeric'})}`;
 const gridTemplateColumns=`${mobile?'max(40px, 2.5rem)':'48px'} repeat(${visibleDays.length},minmax(44px,1fr))`;
 const agendaDays=[...dayLayouts.keys()].filter(date=>onDate(date).length||dueOn(date).length);
 const eventRow=({event,columns}:ReturnType<typeof layoutDay>[number])=>
  <button type="button" className="planner-agenda-event" key={event.id+':'+event.startTime}
    onClick={()=>edit(event)} style={{'--event-colour':eventColour(event)} as React.CSSProperties}>
   <i aria-hidden="true"/>
   <time>{allDayIds.has(event.id)?'All day':`${event.startTime}–${event.endTime}`}</time>
   <span><b>{event.title}</b><small>{event.subject} · {event.kind}{event.location&&` · ${event.location}`}
    {event.repeat==='weekly'&&' · Weekly'}{columns>1&&' · Overlaps'}</small></span><ChevronRight size={15} aria-hidden="true"/>
  </button>;
 if(readStatus==='loading')return <p role="status">Loading calendar…</p>;
 if(demo&&(readStatus==='signed-out'||readStatus==='unavailable'))return <section className="one-panel" aria-label="Calendar">
   <h1>Calendar</h1>
   {readStatus==='signed-out'?<><p>Sign in to see your calendar.</p><Button onClick={openAuth}>Sign in</Button></>
     :<><p role="alert">Calendar records unavailable.</p><Button onClick={()=>void refresh()}>Retry</Button></>}
 </section>;
 return <div className={`career-planner calendar-detail ${mobile?'mobile-planner':''} ${showTools?'show-planner-tools':''} view-${view.toLowerCase()}`}>
  <div className="planner-page-head">
   <div><h1>Calendar</h1><p>{zone.replaceAll('_',' ')}</p></div>
   {mobile?<div className="fm-calendar-actions">
    <button data-pill="teal" onClick={()=>addEvent()}><Plus size={18} aria-hidden="true"/>Event</button>
    <button aria-label="Prefs" title="Search, filter and calendar options" aria-controls="calendar-options"
      onClick={()=>setShowTools(v=>!v)} aria-expanded={showTools}><SlidersHorizontal size={19} aria-hidden="true"/></button>
   </div>:<a href="#my-tasks" className="planner-my-tasks">My Tasks <ArrowUpRight size={16}/></a>}
  </div>
  {!demo&&(!online||readStatus==='unavailable')&&<p className="calendar-warning" role="status">
   Showing the last loaded calendar. <button disabled={!online} onClick={()=>void refresh()}>{online?'Retry':'Offline'}</button>
  </p>}
  <div className="exam-strip" aria-label="Next exams">{nextExams.length?nextExams.map(e=><button key={e.id} style={{'--event-colour':eventColour(e)} as React.CSSProperties} onClick={()=>{selectDate(e.date);setView('Week');}}><i/><span>{e.subject}</span><b>{dayDistance(today,e.date)===0?'Today':`${dayDistance(today,e.date)}d`}</b></button>):<span className="planner-muted">No upcoming exams. Add an event and choose Exam.</span>}</div>
  <div className="planner-layout">
  <section className="planner-calendar" aria-label="Calendar">
   <div className="planner-toolbar">
    <div className="planner-views" aria-label="Calendar view">
     {(['Week','Agenda','Day','Month'] as View[]).map(v=><button type="button" key={v} aria-pressed={view===v} onClick={()=>setView(v)}>{v}</button>)}
    </div>
    <div className="planner-nav">
     <IconButton label="Previous calendar period" onClick={()=>navigate(-1)}><ChevronLeft size={18}/></IconButton>
     <h2 aria-live="polite">{heading}</h2>
     <IconButton label="Next calendar period" onClick={()=>navigate(1)}><ChevronRight size={18}/></IconButton>
     <button className="planner-today" onClick={()=>selectDate(today)}>Today</button>
    </div>
   </div>
   <div className="planner-tools" id="calendar-options">
    {mobile&&<div className="fm-calendar-options">
     <button onClick={()=>{setView('Agenda');setShowTools(false);}}>Agenda</button>
     <a href="#my-tasks"><ListTodo size={16} aria-hidden="true"/>Tasks</a>
     <a href="#settings-targets"><Target size={16} aria-hidden="true"/>Goals</a>
    </div>}
    <label className="planner-search"><Search size={16}/><input aria-label="Search calendar"
     placeholder="Search calendar" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    <select aria-label="Filter by topic" value={subject} onChange={e=>setSubject(e.target.value)}>
     <option>All topics</option>{topics.map(s=><option key={s}>{s}</option>)}
    </select>
    <input aria-label="Jump to date" type="date" value={anchor} onChange={e=>{if(e.target.value)selectDate(e.target.value);}}/>
    {!mobile&&<Button small onClick={()=>addEvent()}><Plus size={16}/>Create</Button>}
   </div>
   {(subject!=='All topics'||query)&&<button className="calendar-clear" onClick={()=>{setQuery('');setSubject('All topics');}}>
    Clear filters · {[subject==='All topics'?'':subject,query].filter(Boolean).join(' · ')}</button>}
   {view==='Month'&&<div className="planner-month tile-month">
    <div className="planner-weekdays">{names.map((n,index)=><span key={n} className={monthDays.some((date,i)=>i%7===index&&onDate(date).length)?'has-plans':''}>{n.slice(0,2)}</span>)}</div>
    <div className="planner-month-grid">{monthDays.map(date=>{
     const dayEvents=onDate(date),dayTasks=dueOn(date);
     return <div key={date} className={`planner-day ${date.slice(0,7)!==anchor.slice(0,7)?'outside':''} ${date===selected?'selected':''} ${date===today?'today':''}`} onDragOver={e=>e.preventDefault()} onDrop={e=>drop(e,date)}>
      <button className="planner-day-select" onClick={()=>mobile?showSchedule(date):selectDate(date)} onDoubleClick={()=>addEvent(date)}
       aria-label={`Select ${fmt(date,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}, ${dayEvents.length} events, ${dayTasks.length} deadlines`}
       aria-pressed={selected===date} aria-current={date===today?'date':undefined}>
       <span>{Number(date.slice(-2))}</span>
       <span className="calendar-markers" aria-hidden="true">
        {dayEvents.slice(0,3).map(({event})=><i key={event.id+':'+event.startTime} style={{background:eventColour(event)}}/>)}
        {!!dayTasks.length&&<i/>}
       </span>
      </button>
      {!mobile&&<button className="day-add" aria-label={`Add event on ${date}`} onClick={()=>addEvent(date)}><Plus size={16}/></button>}
     </div>;
    })}</div>
   </div>}
   {monthSummary&&<section className="fm-month-summary" aria-label="Month summary" data-figma-node="10:1964">
    <dl>{monthSummary.counts.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <div className="fm-month-upcoming"><h3>Upcoming events</h3>{monthSummary.upcoming?<button onClick={()=>setEventEdit(monthSummary.upcoming!.event)}><strong>{monthSummary.upcoming.event.title}</strong><span>{fmt(monthSummary.upcoming.date)} · {monthSummary.upcoming.event.startTime}</span></button>:<p>No more scheduled events this month.</p>}</div>
    <div className="fm-month-links"><a href="#my-tasks">Tasks</a><a href="#settings-targets">Goals</a><button aria-expanded={showTools} onClick={()=>{setShowTools(!showTools);if(!showTools)requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('.view-month .planner-search input')?.focus());}}>Calendar options</button></div>
   </section>}
   {(view==='Week'||view==='Day')&&<>
    {visibleDays.some(date=>onDate(date).some(({event})=>allDayIds.has(event.id))||dueOn(date).length>0)&&
      <div className="calendar-all-day">
       {visibleDays.map(date=>{
        const entries=onDate(date).filter(({event})=>allDayIds.has(event.id));
        const count=entries.length+dueOn(date).length;
        if(!count)return null;
        return <button key={date} onClick={()=>showSchedule(date)}>
         <Flag size={14} aria-hidden="true"/><strong>{fmt(date,{weekday:'short'})}</strong>
         <span>{entries[0]?.event.title??dueOn(date)[0].title}</span>{count>1&&<b>+{count-1}</b>}
        </button>;
       })}
      </div>}
    <div className="planner-time-scroll" ref={scroller} role="region" aria-label={view==='Week'?'Week time grid':'Day time grid'} tabIndex={0}>
     <div className={`planner-time-inner ${view==='Day'?'single-day':''}`}>
      <div className="planner-time-head" style={{gridTemplateColumns}}>
       <span className="planner-zone">Time</span>
       {visibleDays.map(date=><button type="button" key={date} className={date===today?'today':''}
        onClick={()=>{selectDate(date);if(view==='Day')showSchedule(date);else setView('Day');}}
        aria-label={`Open detailed day view for ${date}`} aria-pressed={selected===date} aria-current={date===today?'date':undefined}>
        <span>{fmt(date,{weekday:'short'}).slice(0,mobile&&view==='Week'?2:3)}</span><b>{Number(date.slice(-2))}</b>
       </button>)}
      </div>
      <div className="planner-time-body" ref={timeBody}
       style={{height:hourHeight*24,'--planner-hour':`${hourHeight}px`,gridTemplateColumns} as React.CSSProperties}>
       <div className="planner-hour-labels">
        {Array.from({length:25},(_,h)=><span key={h} style={{top:h*hourHeight,...(h===24?{transform:'translateY(-100%)'}:{})}}>{String(h).padStart(2,'0')}:00</span>)}
       </div>
       {visibleDays.map(date=><div key={date} className={`planner-time-column ${date===today?'today':''}`}
         onDragOver={e=>e.preventDefault()} onDrop={e=>drop(e,date,at(e))} onPointerDown={e=>{if(e.target!==e.currentTarget||e.button!==0||e.pointerType==='touch'||busy)return;const start=at(e);range.current={date,start,end:start+15};setSelection(range.current);e.currentTarget.setPointerCapture(e.pointerId);}} onPointerMove={e=>{if(!range.current||range.current.date!==date)return;range.current.end=at(e)+15;setSelection({...range.current});}} onPointerUp={()=>{if(!range.current)return;const r=range.current;range.current=null;setSelection(null);ignoreClick.current=true;setTimeout(()=>{ignoreClick.current=false;},0);addEvent(date,Math.min(r.start,r.end-15),Math.max(r.start+15,r.end));}} onPointerCancel={()=>{range.current=null;setSelection(null);}} onClick={e=>{if(ignoreClick.current){ignoreClick.current=false;return;}if(e.target===e.currentTarget)addEvent(date,at(e));}}>
        {date===today&&<div className="v2-now-line" style={{top:minutesOf(currentTime)*px}} aria-label={`Current time ${currentTime}`}><span>{currentTime}</span></div>}
        {clockDays.get(date)?.map(change=><div key={change.start} className="calendar-clock-change" aria-hidden="true"
         style={{top:change.start*px,height:(change.end-change.start)*px}}/>)}
        {timeGrid(date)}
        {selection?.date===date&&<div className="planner-selection" style={{top:Math.min(selection.start,selection.end-15)*px,height:Math.max(15,Math.abs(selection.end-15-selection.start)+15)*px}}>New event</div>}
       </div>)}
      </div>
     </div>
    </div>
    {changes.length>0&&<p className="calendar-warning">{changes.join(' · ')}</p>}
   </>}
   {view==='Agenda'&&<div className="planner-agenda-view">
    {agendaDays.map(date=><div className="planner-agenda-day" key={date}>
     <button className="agenda-date-label" onClick={()=>{selectDate(date);setView('Day');}}>
      <b>{fmt(date,{day:'numeric'})}</b><span>{fmt(date,{weekday:'short',month:'short'})}</span>
     </button>
     <div>{onDate(date).map(eventRow)}{dueOn(date).map(deadlineButton)}</div>
    </div>)}
    {!agendaDays.length&&<div className="planner-empty"><CalendarDays size={30}/><h3>No matching plans</h3>
     <p>No events or deadlines in these 30 days.</p><Button secondary onClick={()=>addEvent()}>Plan a time slot</Button>
    </div>}
   </div>}
   {!mobile&&<div className="planner-footer"><p>{view==='Week'||view==='Day'?'Drag across a time range to create an event. Drag a single event to move it.':'Select a day to see its schedule.'}</p></div>}
  </section>
  <aside className="planner-sidebar">
   {view!=='Agenda'&&<section className="planner-side-card selected-day-card" aria-label="Selected day events">
    <div className="planner-side-heading">
     <h2 ref={dayDetails} tabIndex={-1}>{fmt(selected,{weekday:'short',day:'numeric',month:'short'})}</h2>
     <button className="calendar-slot" onClick={()=>addEvent()}><Plus size={16}/>Add time slot</button>
    </div>
    <div className="calendar-schedule">
     {schedule.map(eventRow)}{dueOn(selected).map(deadlineButton)}
     {!schedule.length&&!dueOn(selected).length&&<p className="planner-empty-inline">
       {subject!=='All topics'||query?'No matching events or deadlines.':'No events or deadlines for this day.'}
     </p>}
    </div>
   </section>}
   <section className="planner-side-card"><div className="planner-side-heading"><h2>Upcoming exams</h2><span>{exams.length} {exams.length===1?'sitting':'sittings'}</span></div>{nextExams.map(e=><div className="planner-exam" key={e.id} style={{'--event-colour':eventColour(e)} as React.CSSProperties}><button onClick={()=>setEventEdit(data.studyEvents.find(x=>x.id===e.id)||e)}><b>{e.subject}</b><span>{fmt(e.date)} · {e.startTime}–{e.endTime}</span><strong>{dayDistance(today,e.date)}<small>days</small></strong></button>
    <button className="exam-week-link" aria-label={'Show '+e.subject+' exam week'} onClick={()=>{selectDate(e.date);setView('Week');window.scrollTo({top:0});}}>Show exam week <ChevronRight size={14}/></button>
    {exams.filter(x=>x.subject===e.subject&&x.id!==e.id).map(x=><button className="exam-alternate" key={x.id} onClick={()=>edit(x)}>Next sitting · {fmt(x.date)} <ChevronRight size={12}/></button>)}</div>)}{!nextExams.length&&<p className="planner-empty-inline">Choose Exam when creating a calendar event.</p>}<p className="planner-side-foot">Keep both sittings until you choose your exam date.</p></section>
   <section className="planner-side-card"><div className="planner-side-heading"><h2>Tasks & deadlines</h2><IconButton label="New academic task" onClick={addTask}><Plus size={16}/></IconButton></div>{pending.slice(0,5).map(t=><div className="planner-task" key={t.id}><button className="task-check" role="checkbox" aria-checked={t.completed} aria-label={`Complete ${t.title}`} disabled={busy} onClick={()=>void save('academicTasks',{...t,completed:true})}><Check size={12}/></button><button onClick={()=>setTaskEdit(t)}><b>{t.title}</b><span className={t.dueDate<today?'overdue':''}>{t.dueDate===today?'Today':fmt(t.dueDate)} · {t.subject}</span></button></div>)}{!pending.length&&<p className="planner-empty-inline">No deadlines. Add your next task.</p>}<a className="planner-all-tasks" href="#my-tasks">All tasks <ArrowUpRight size={14}/></a></section>
  </aside></div><div className="planner-bottom"><span>{demo?'Sample workspace · changes stay in this browser tab':'Your calendar saves to your ADP account'}</span><span>ADP calendar · {data.targets.timezone}</span></div>
  {eventEdit&&<CalendarEventEditor event={eventEdit} close={()=>setEventEdit(null)}/>} {taskEdit&&<TaskEditor task={taskEdit} close={()=>setTaskEdit(null)}/>}
 </div>;
}
