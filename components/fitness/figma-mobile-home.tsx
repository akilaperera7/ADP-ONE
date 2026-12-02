'use client';
import React from 'react';
import {CalendarDays,ChevronRight,Droplets,Dumbbell,ListChecks,Scale,Utensils} from 'lucide-react';
import Hydration from './hydration';
import {WeightDialog} from './settings';
import {useTrainingJourney} from './workout-state';
import type {CourseOverview} from './use-course-overview';
import {useFitness} from './store';
import {useProfileDay} from './use-profile-day';
import {DEFAULT_QUOTE,monday,habitProgress,sumNutrients} from '@/lib/fitness/model';
import {eventDaySegment} from '@/lib/fitness/calendar';
import {studyStats} from '@/lib/fitness/academics';
import {financeTotals,type FinanceState} from '@/lib/fitness/finance';
import {recordedNutrient} from '@/lib/fitness/nutrition-period';

const mint='#65dedc', lavender='#b89af7', amber='#e9a56b';
const clamp=(value:number)=>Math.max(0,Math.min(1,Number.isFinite(value)?value:0));
function Arc({size,radius,ratio,color}:{size:number;radius:number;ratio:number;color:string}){
 return <g fill="none" strokeWidth="5" transform={`rotate(-90 ${size/2} ${size/2})`}><circle cx={size/2} cy={size/2} r={radius} stroke="#303c48"/>{ratio>0&&<circle cx={size/2} cy={size/2} r={radius} stroke={color} strokeLinecap="round" pathLength="100" strokeDasharray={`${clamp(ratio)*100} 100`}/>}</g>;
}
function Metric({label,value,ratio,color,onClick}:{label:string;value:string;ratio:number;color:string;onClick:()=>void}){
 return <button className="fm-metric" onClick={onClick} aria-label={`${label}: ${value}`}><small>{label}</small><b>{value}</b>{ratio>0&&<span className="fm-track" aria-hidden="true"><i style={{width:clamp(ratio)*100+'%',background:color}}/></span>}</button>;
}
export default function FigmaMobileHome({go,finance,overview}:{overview:CourseOverview;go:(id:string)=>void;finance:FinanceState|null}){
 const {data,demo,busy,openAuth}=useFitness();
 const {active,start}=useTrainingJourney();
 const [showWeight,setShowWeight]=React.useState(false);
 const weightTrigger=React.useRef<HTMLButtonElement>(null);
 const today=useProfileDay(data.targets.timezone),week=monday(today),stats=studyStats(data.studySessions,today),habits=habitProgress(data.habitLogs,today,data.customHabits);
 const sessions=data.workouts.filter(w=>w.status==='completed'&&w.date>=week&&w.date<=today).length;
 const balance=finance&&finance.budget?financeTotals(finance,today):null;
 const events=data.studyEvents.flatMap(e=>{const segment=eventDaySegment(e,today,data.targets.timezone);return segment?[segment]:[];}).sort((a,b)=>a.startTime.localeCompare(b.startTime));
 const entries=data.entries.filter(e=>e.date===today),total=sumNutrients(entries);
 const macros=[{key:'protein',label:'Protein',color:'#65dfdb'},{key:'carbs',label:'Carbs',color:'#b19af5'},{key:'fat',label:'Fat',color:amber}] as const;
 const weights=data.measurements.filter(m=>m.weight!==null&&m.date<=today).sort((a,b)=>a.date.localeCompare(b.date)).slice(-14);
 const values=weights.map(w=>w.weight!),min=Math.min(...values),max=Math.max(...values);
 const points=values.map((v,i)=>`${i*130/Math.max(1,values.length-1)},${max===min?18:32-(v-min)/(max-min)*28}`).join(' ');
 const dayIndex=new Date(today+'T12:00:00Z').getUTCDay();
 const todayRoutine=data.routines.find(r=>r.days.includes(dayIndex));
 const dueTasks=data.academicTasks.filter(t=>!t.completed&&t.dueDate&&t.dueDate<=today).sort((a,b)=>a.dueDate.localeCompare(b.dueDate));
 const openTodos=data.todos.filter(t=>!t.completed).length;
 const todayMeasurement=data.measurements.find(m=>m.date===today);
 function openWorkout(){if(active){go('workout');return;}if(!todayRoutine){go('training');return;}if(start(todayRoutine))go('workout');}
 const widgets=(data.targets.homeWidgets??'nutrition,weight,habits').split(',');
 const micro=(key:'fiber'|'sodium'|'potassium'|'iron',unit:string)=>{const {value,partial}=key==='fiber'?{value:entries.length&&entries.some(e=>!e.fiberUnknown)?entries.filter(e=>!e.fiberUnknown).reduce((n,e)=>n+e.fiber,0):null,partial:entries.some(e=>e.fiberUnknown)&&entries.some(e=>!e.fiberUnknown)}:recordedNutrient(entries,key);return value===null?'—':`${Number(value.toFixed(1))}${unit}${partial?'*':''}`;};
 return <div className="fm-home fm-home-daily" data-figma-node="10:664">
  <header className="fm-title"><h1>Today</h1></header>
  {demo?<div className="fm-context"><span>DEMO · sample workspace</span><button onClick={openAuth}>Sign in ›</button></div>:<p className="fm-context">{new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(today+'T12:00:00Z'))}</p>}
  <button className="fm-card fm-agenda" onClick={()=>go('calendar')}><span className="fm-card-heading"><b className="fm-home-icon-label"><CalendarDays size={16} aria-hidden="true"/>Today’s agenda</b><small>{events.length>2?`Calendar +${events.length-2} ›`:'Calendar ›'}</small></span>{events.length?events.slice(0,2).map(e=><span className="fm-agenda-row" key={e.id}><strong>{e.startTime}–{e.endTime} · {e.title}</strong><small className={e.kind==='Gym'?'fm-violet':''}>{e.kind==='Gym'?'Training':e.kind}</small></span>):<span className="fm-agenda-row">No events scheduled today.</span>}</button>
  <section aria-label="Tasks" className="fm-card fm-home-tasks">
   <button type="button" className="fm-home-task-link" onClick={()=>go('my-tasks')}><span className="fm-home-icon-label"><ListChecks size={16} aria-hidden="true"/><b>Tasks &amp; habits</b></span><span>{openTodos>0?`${openTodos} open`:'View all'} <ChevronRight size={14} aria-hidden="true"/></span></button>
   {dueTasks.length>0&&<button type="button" className="fm-home-task-link" onClick={()=>go('academic-tasks')}><span>{dueTasks[0].title}</span><span>{dueTasks.length} due or overdue <ChevronRight size={14} aria-hidden="true"/></span></button>}
  </section>
  <div className="fm-metrics">
   <Metric label="Study" value={`${(stats.week/3600).toFixed(1)}h`} ratio={overview.ratio} color={mint} onClick={()=>go('academics')}/>
   <Metric label="Budget" value={balance&&finance?`${Math.round(balance.safe/100)}€`:'—'} ratio={balance&&finance?balance.spent/finance.budget:0} color={lavender} onClick={()=>go('financials')}/>
   <Metric label="Workout" value={`${sessions}/${data.targets.weeklyWorkouts}`} ratio={sessions/data.targets.weeklyWorkouts} color={mint} onClick={()=>go('training')}/>
   {widgets.includes('habits')&&<Metric label="Habits" value={`${habits.completed}/${habits.total}`} ratio={habits.percent/100} color={lavender} onClick={()=>go('my-tasks-habits')}/>}
  </div>
  {overview.goal>0&&<p>Weekly course goals: {Math.floor(overview.credited)} / {overview.goal} minutes</p>}

  {widgets.includes('nutrition')&&<button className="fm-card fm-nutrition" onClick={()=>go('nutrition')}><span className="fm-card-heading"><b>Nutrition</b><small>Details ›</small></span>{entries.length===0?<span className="fm-home-nutrition-empty">No food logged today.</span>:<><span className="fm-macro-body">{entries.length>0&&<svg width="91" height="91" viewBox="0 0 91 91" aria-label="Macro goal progress" role="img">{macros.map((m,i)=><Arc key={m.key} size={91} radius={40.5-i*7} ratio={total[m.key]/Math.max(1,data.targets[m.key])} color={m.color}/>)}</svg>}<span className="fm-macros"><strong>{Math.round(total.calories).toLocaleString()} / {data.targets.calories.toLocaleString()} kcal</strong>{macros.map(m=><span key={m.key} className="fm-macro-row"><small>{m.label}</small><span className="fm-track" title={`${Math.round(total[m.key])} / ${data.targets[m.key]} g`}><i style={{width:`${clamp(total[m.key]/Math.max(1,data.targets[m.key]))*100}%`,background:m.color}}/></span></span>)}</span></span><span className="fm-micros">{([['Fiber','fiber','g'],['Sodium','sodium','mg'],['Potassium','potassium','mg'],['Iron','iron','mg']] as const).map(([label,key,unit])=><span key={key}><small>{label}</small><b>{micro(key,unit)}</b></span>)}</span>{(entries.some(e=>e.fiberUnknown)&&entries.some(e=>!e.fiberUnknown)||(['sodium','potassium','iron'] as const).some(k=>recordedNutrient(entries,k).partial))&&<span className="fm-more">* Partial nutrient records</span>}</>}</button>}
  {widgets.includes('weight')&&<button className="fm-card fm-weight" onClick={()=>go('body-weight')}><span><small>Body weight</small><b>{values.length?`${values.at(-1)} kg`:'— kg'}</b></span>{values.length>1?<svg width="130" height="36" viewBox="0 0 130 36" role="img" aria-label="Recent weight trend"><defs><linearGradient id="fm-weight-fill" x1="0" y1="0" x2="0" y2="1"><stop stopColor={mint} stopOpacity=".28"/><stop offset="1" stopColor={mint} stopOpacity="0"/></linearGradient></defs><polygon points={`0,36 ${points} 130,36`} fill="url(#fm-weight-fill)"/><polyline points={points} fill="none" stroke={mint} strokeWidth="2" strokeLinejoin="round"/></svg>:<small>No trend yet</small>}</button>}
  {data.targets.quote&&data.targets.quote!==DEFAULT_QUOTE&&<p className="fm-home-custom-quote">{data.targets.quote}</p>}
  <section className="fm-home-quick" aria-label="Quick actions">
   <button type="button" aria-label="Log food" onClick={()=>go('nutrition-log')}><Utensils size={18} aria-hidden="true"/><span>Food</span></button>
   <Hydration date={today} quickTrigger={<button type="button" aria-label="Add water"><Droplets size={18} aria-hidden="true"/><span>Water</span></button>}/>
   <button type="button" aria-label={active?'Resume workout':todayRoutine?'Start today’s workout':'Open workout overview'} disabled={busy&&!active&&!!todayRoutine} onClick={openWorkout}><Dumbbell size={18} aria-hidden="true"/><span>{active?'Resume workout':'Workout'}</span></button>
   <button type="button" aria-label="Log weight" ref={weightTrigger} onClick={()=>setShowWeight(true)}><Scale size={18} aria-hidden="true"/><span>Weight</span></button>
  </section>
  {showWeight&&<WeightDialog open record={todayMeasurement} parentLabel="Home" onClose={()=>{setShowWeight(false);requestAnimationFrame(()=>weightTrigger.current?.focus({preventScroll:true}));}}/>}
 </div>;
}
