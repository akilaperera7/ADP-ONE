'use client';
import React from 'react';
import {CalendarDays, Check, ChevronRight, ListChecks} from 'lucide-react';
import {eventDaySegment, minutesOf} from '@/lib/fitness/calendar';
import {subjectColor} from '@/lib/fitness/academics';
import {dayKey, HABITS, habitLogId, habitProgress, monday, shiftDay, type HabitId} from '@/lib/fitness/model';
import {useFitness} from './store';

const fmt=(date:string,options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat('en-GB',{...options,timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
const duration=(m:number)=>m<60?`${m}m`:m%60===0?`${m/60}h`:`${(m/60).toFixed(1)}h`;
const fullDuration=(m:number)=>`${Math.floor(m/60)} hr ${m%60} min`;
type Go=(id:string)=>void;

export function HomeAgenda({today,go}:{today:string;go:Go}){
 const {data}=useFitness();
 const [chosen,setChosen]=React.useState(today),[expanded,setExpanded]=React.useState(false);
 const week=monday(today);
 const days=React.useMemo(()=>Array.from({length:7},(_,i)=>{
  const date=shiftDay(week,i);
  const events=data.studyEvents.flatMap(event=>eventDaySegment(event,date,data.targets.timezone)??[])
   .sort((a,b)=>a.startTime.localeCompare(b.startTime)||a.endTime.localeCompare(b.endTime)||a.id.localeCompare(b.id));
  // Concurrent events occupy the same wall-clock minutes, not twice the time.
  let occupied=0,lastEnd=0;
  for(const event of events){
   const start=minutesOf(event.startTime),end=minutesOf(event.endTime);
   occupied+=Math.max(0,end-Math.max(lastEnd,start));
   lastEnd=Math.max(lastEnd,end);
  }
  return {date,events,occupied};
 }),[week,data.studyEvents,data.targets.timezone]);
 const {date,events}=days.find(item=>item.date===chosen)??days.find(item=>item.date===today)!;
 const max=Math.max(1,...days.map(d=>d.occupied)),visible=expanded?events:events.slice(0,4);
 return <section className="fm-card fm-agenda fm-day-plan" aria-labelledby="fm-day-plan-title">
  <header className="fm-plan-heading">
   <h2 id="fm-day-plan-title" className="fm-home-icon-label"><CalendarDays size={16} aria-hidden="true"/>Agenda</h2>
   <button type="button" className="fm-section-link" onClick={()=>go('calendar')}>Calendar <ChevronRight size={14} aria-hidden="true"/></button>
  </header>
  <div className="fm-week-label"><span>This week</span><small>Scheduled time</small></div>
  <div className="fm-week-plan" role="group" aria-label="Scheduled time this week">
   {days.map(item=><button type="button" key={item.date} aria-label={`${fmt(item.date,{weekday:'long',day:'numeric',month:'long'})}, ${item.occupied?fullDuration(item.occupied)+' scheduled':'nothing scheduled'}`} aria-pressed={item.date===date} aria-current={item.date===today?'date':undefined} onClick={()=>{setChosen(item.date);setExpanded(false);}}>
    <span className="fm-week-day">{fmt(item.date,{weekday:'short'})}</span>
    <strong>{Number(item.date.slice(-2))}</strong>
    <span className="fm-week-bar" aria-hidden="true">{item.occupied>0&&<i style={{height:`${item.occupied/max*100}%`}}/>}</span>
    <small>{item.occupied?duration(item.occupied):'—'}</small>
   </button>)}
  </div>
  <h3 className="fm-plan-day">{date===today?'Today':fmt(date,{weekday:'long',day:'numeric',month:'short'})}<small>{events.length} {events.length===1?'event':'events'}</small></h3>
  {events.length>0?<ul className="fm-plan-list">{visible.map(event=><li key={event.id}>
    <button type="button" className="fm-plan-event" onClick={()=>go(`calendar?event=${encodeURIComponent(event.id)}&date=${date}`)}>
     <span className="fm-plan-time"><b>{event.startTime}</b><small>{event.endTime}</small></span>
     <span className="fm-plan-mark" style={{background:event.color||subjectColor(event.subject)}} aria-hidden="true"/>
     <span className="fm-plan-event-copy"><b>{event.title}</b><small>{event.kind}{event.location?` · ${event.location}`:event.subject!==event.title?` · ${event.subject}`:''}</small></span>
     <ChevronRight size={14} aria-hidden="true"/>
    </button>
   </li>)}</ul>:<p className="fm-plan-empty">Nothing scheduled {date===today?'today':'for this day'}.</p>}
  {events.length>4&&<button type="button" className="fm-plan-more" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?'Show fewer events':`Show ${events.length-4} more ${events.length===5?'event':'events'}`}</button>}
 </section>;
}

export function HomeHabits({today,go}:{today:string;go:Go}){
 const {data,demo,busy,online,save,openAuth}=useFitness();
 const [expanded,setExpanded]=React.useState(false);
 const [editor,setEditor]=React.useState<HabitId|null>(null);
 const [draft,setDraft]=React.useState(''),[feedback,setFeedback]=React.useState('');
 const pending=React.useRef(false);
 const [saving,setSaving]=React.useState(false);
 const disabled=!demo&&(busy||!online||saving);
 const definitions=HABITS.concat(data.customHabits.filter(h=>!h.startDate||h.startDate<=today));
 const logs=new Map(data.habitLogs.filter(log=>log.date===today).map(log=>[log.habitId,log.value]));
 const stats=habitProgress(data.habitLogs,today,data.customHabits);
 const visible=expanded?definitions:definitions.slice(0,3);
 const valid=/^\d+$/.test(draft)&&Number(draft)<=100000;
 async function record(id:HabitId,value:number){
  if(demo){openAuth();return;}
  if(disabled||pending.current||today!==dayKey(new Date(),data.targets.timezone))return;
  pending.current=true;setSaving(true);setFeedback('');
  try{
   const ok=await save('habitLogs',{id:habitLogId(today,id),date:today,habitId:id,value});
   if(ok){setEditor(null);setFeedback('Habit saved.');}
   else setFeedback('Could not save your habit. Try again.');
  }finally{pending.current=false;setSaving(false);}
 }
 return <section className="fm-card fm-home-habits" aria-labelledby="fm-home-habits-title">
  <header className="fm-plan-heading">
   <h2 id="fm-home-habits-title" tabIndex={-1} className="fm-home-icon-label"><ListChecks size={16} aria-hidden="true"/>Today’s habits <small>{stats.completed}/{stats.total}</small></h2>
   <button type="button" className="fm-section-link" onClick={()=>go('my-tasks-habits')}>Details <ChevronRight size={14} aria-hidden="true"/></button>
  </header>
  <ul className="fm-plan-list">{visible.map(habit=>{
   const value=logs.get(habit.id),done=(value??0)>=habit.target;
   const numeric=habit.id==='steps'||(habit.id.startsWith('custom-')&&habit.target>1);
   return <li key={habit.id}>
    {numeric?<button type="button" className="fm-habit-line" aria-expanded={editor===habit.id} onClick={()=>{if(demo){openAuth();return;}setEditor(editor===habit.id?null:habit.id);setDraft(value==null?'':String(value));setFeedback('');}}><span>{habit.label}</span><small>{value==null?'Log':`${value.toLocaleString()} / ${habit.target.toLocaleString()}`}</small><ChevronRight size={14} aria-hidden="true"/></button>:
     <button type="button" className="fm-habit-line" aria-pressed={done} aria-label={habit.label} disabled={disabled} onClick={()=>void record(habit.id,done?0:habit.target)}><span className="fm-habit-tick" aria-hidden="true">{done&&<Check size={14}/>}</span><span>{habit.label}</span>{done&&<small>Done</small>}</button>}
    {editor===habit.id&&<form className="fm-habit-value" onSubmit={event=>{event.preventDefault();if(valid)void record(habit.id,Number(draft));}}>
     <input type="text" inputMode="numeric" pattern="[0-9]+" maxLength={6} required aria-label={`Daily ${habit.label} value`} autoComplete="off" placeholder={habit.unit} value={draft} onChange={event=>setDraft(event.target.value)}/>
     <button type="submit" disabled={!valid||disabled}>Save</button>
    </form>}
   </li>;
  })}</ul>
  <button type="button" className="fm-plan-more" aria-expanded={expanded} onClick={()=>{if(expanded)setEditor(null);setExpanded(!expanded);}}>{expanded?'Show fewer habits':`Show all ${stats.total} habits`}</button>
  <p className={feedback?'fm-habit-feedback':'sr-only'} role="status">{feedback}</p>
 </section>;
}
