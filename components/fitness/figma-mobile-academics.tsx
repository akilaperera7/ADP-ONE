'use client';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Activity,BarChart3,BookOpen,CalendarDays,ChevronRight,CirclePlus,Crosshair,Layers,Maximize2,Pause,Play,Square,Target,Timer,CalendarCheck} from 'lucide-react';
import {useFitness} from './store';
import {useFocus,clock} from './focus';
import {dayKey,monday,shiftDay,uid} from '@/lib/fitness/model';
import {durationLabel,type AcademicTask} from '@/lib/fitness/academics';
import {eventDaySegment} from '@/lib/fitness/calendar';
import {zonedTimestamp} from '@/lib/fitness/reminders';
import {courseProgress} from '@/lib/fitness/preview-documents';
import {weeklyCourseGoals} from '@/lib/fitness/weekly-course-goals';
import {academicPerformance,diffAcademicDays,type StudyPeriod} from '@/lib/fitness/academic-dashboard';
import {projectSchema,type Project} from '@/lib/fitness/project-document';
import {useCourseIndex,type CourseIndex} from './use-course-index';
import {ManualSession,TaskEditor} from './academics';

type Go=(id:string)=>void;
const shortDate=(d:string)=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
const hours=(seconds:number)=>(seconds/3600).toFixed(1).replace(/\.0$/,'');
const fmt=(seconds:number)=>seconds?durationLabel(seconds):'0 min';

function useAcademicProjects(owner:string|undefined){
 const [result,setResult]=useState<{owner:string;projects:Project[];failed:boolean}|null>(null);
 useEffect(()=>{
  if(!owner)return;
  const controller=new AbortController();
  fetch('/api/projects',{headers:{'X-ADP-Expected-Account':owner},signal:controller.signal,cache:'no-store'}).then(async response=>{
   if(!response.ok)throw Error('Project data unavailable');
   const payload=await response.json() as {projects:unknown};
   const projects=projectSchema.array().parse(payload.projects);
   if(!controller.signal.aborted)setResult({owner,projects,failed:false});
  }).catch(()=>{if(!controller.signal.aborted)setResult({owner,projects:[],failed:true});});
  return ()=>controller.abort();
 },[owner]);
 return result?.owner===owner?result:null;
}

function FocusHero(){
 const focus=useFocus();
 const {draft,remaining,pending}=focus;
 const elapsed=Math.round(100*(1-remaining/draft.duration));
 const hero=useRef<HTMLElement>(null),[inView,setInView]=useState(false);
 useEffect(()=>{
  if(!hero.current||!('IntersectionObserver' in window))return;
  const observer=new IntersectionObserver(([entry])=>setInView(entry.intersectionRatio>=0.9),{threshold:[0,0.9]});
  observer.observe(hero.current);return ()=>observer.disconnect();
 },[]);
 const active=draft.status==='running'||draft.status==='paused';
 const toggle=()=>pending?focus.retry:!active?focus.setFull(true):focus.toggle();
 return <section ref={hero} data-in-view={inView} className="ac-pane ac-focus" aria-labelledby="ac-focus-title">
  <h2 id="ac-focus-title"><Target aria-hidden="true"/>{draft.status==='paused'?'Focus paused':draft.status==='running'?(draft.mode==='break'?'Active break':'Active focus'):'Study timer'}</h2>
  <div className="ac-focus-body">
   <div className="ac-gauge" role="progressbar" aria-label="Session progress" aria-valuenow={elapsed} style={{'--sweep':`${elapsed}%`} as React.CSSProperties}><strong>{elapsed}%</strong></div>
   <div className="ac-focus-text"><strong className="ac-clock">{clock(remaining)}</strong><b>{draft.mode==='break'?'Break':draft.subject||'Choose your subject'}</b>{draft.topic&&draft.mode!=='break'&&<small>{draft.topic}</small>}</div>
  </div>
  <div className="ac-focus-controls">
   <button className="ac-primary" onClick={toggle}>{pending?'Retry save':draft.status==='running'?<><Pause size={15}/>Pause</>:<><Play size={15}/>{active?'Resume':'Start focus'}</>}</button>
   {active&&<button onClick={focus.finish} aria-label="End timer and save elapsed session"><Square size={13}/>End</button>}
   <button className="ac-focus-open" onClick={()=>focus.setFull(true)} aria-label="Study timer"><Maximize2 size={16}/></button>
  </div>
 </section>;
}

function StudyPanel({sessions,today,goal,go}:{sessions:Parameters<typeof academicPerformance>[0];today:string;goal:number;go:Go}){
 const [period,setPeriod]=useState<StudyPeriod>('Week');
 const stats=useMemo(()=>academicPerformance(sessions,today,period),[sessions,today,period]);
 const max=Math.max(3600,...stats.bars.flatMap(b=>[b.current,b.previous])),ceiling=Math.ceil(max/3600)*3600;
 const delta=stats.previous?Math.round((stats.total/stats.previous-1)*100):null;
 const compare=period==='Today'?'vs yesterday':period==='Week'?'vs last week to date':'vs last month to date';
 return <section className="ac-pane ac-study" aria-labelledby="ac-study-title">
  <div className="ac-heading"><h2 id="ac-study-title"><BarChart3 aria-hidden="true"/>Study performance</h2><button className="ac-link" onClick={()=>go('academic-study')}>Log <ChevronRight size={14}/></button></div>
  <div className="ac-period" aria-label="Study comparison period">{(['Today','Week','Month'] as const).map(p=><button key={p} aria-pressed={p===period} onClick={()=>setPeriod(p)}>{p}</button>)}</div>
  <div className="ac-study-stats"><div><strong>{hours(stats.total)} h</strong>{period==='Week'&&goal>0&&<small> / {hours(goal)} h goal</small>}<span>{delta===null?'No comparison logged':`${delta>0?'+':''}${delta}% ${compare}`}</span></div><div><small>Today</small><b>{fmt(stats.today)}</b></div><div><small>Yesterday</small><b>{fmt(stats.yesterday)}</b></div></div>
  <div className="ac-chart" role="img" aria-label={stats.bars.map(b=>`${b.label}: ${b.future?'upcoming':fmt(b.current)}${period==='Today'?'':`, previous ${fmt(b.previous)}`}`).join('; ')} style={{'--cols':stats.bars.length} as React.CSSProperties}>
   <small className="ac-chart-axis">{hours(ceiling)} h</small>
   {stats.bars.map(b=><div key={b.key} className={b.key===today?'ac-current-day':''}><div className="ac-bars">{period!=='Today'&&b.previous>0&&<i className="ac-previous" style={{height:`${b.previous/ceiling*100}%`}}/>}{b.current>0&&<i style={{height:`${b.current/ceiling*100}%`}}/>}</div><small>{b.label}</small></div>)}
  </div>
  {period!=='Today'&&<div className="ac-key"><span>{period==='Week'?'This week':'This month'}</span><span>{period==='Week'?'Last week':'Last month'}</span></div>}
 </section>;
}

export default function FigmaMobileAcademics({go}:{go:Go}){
 const index=useCourseIndex();
 return <FigmaMobileAcademicsView go={go} index={index}/>;
}
export function FigmaMobileAcademicsView({go,index}:{go:Go;index:CourseIndex}){
 const {data,demo,openAuth,account}=useFitness();
 const [manual,setManual]=useState(false),[task,setTask]=useState<AcademicTask|null>(null);
 const [picked,setPicked]=useState('');
 const [now,setNow]=useState(()=>Date.now());
 useEffect(()=>{const refresh=()=>setNow(Date.now());const timer=setInterval(refresh,30_000);document.addEventListener('visibilitychange',refresh);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};},[]);
 const projectResult=useAcademicProjects(account?.id);
 const projects=projectResult?.projects.filter(p=>p.status==='active'||p.status==='planned')??[];
 const zone=data.targets.timezone,today=dayKey(new Date(now),zone),week=monday(today);
 const {subjects,docs,ready,error}=index;
 const weekly=useMemo(()=>weeklyCourseGoals(Object.values(docs),data.studySessions,week,today),[docs,data.studySessions,week,today]);
 const agenda=useMemo(()=>{
  const blocks=data.studyEvents.filter(e=>['Study','Lecture','Lab','Exam','Library'].includes(e.kind));
  return Array.from({length:7},(_,i)=>{
   const date=shiftDay(today,i);
   return blocks.flatMap(e=>{const entry=eventDaySegment(e,date,zone);return entry?[{...entry,date}]:[];}).sort((a,b)=>a.startTime.localeCompare(b.startTime));
  });
 },[data.studyEvents,today,zone]);
 const selected=picked||today;
 const plan=selected===today?agenda[0]:data.studyEvents.filter(e=>['Study','Lecture','Lab','Exam','Library'].includes(e.kind)).flatMap(e=>{
  const entry=eventDaySegment(e,selected,zone);return entry?[{...entry,date:selected}]:[];
 }).sort((a,b)=>a.startTime.localeCompare(b.startTime));
 const next=agenda.flat().find(e=>e.kind==='Study'&&(zonedTimestamp(e.date,e.startTime,zone)??0)>now);
 const exams=data.studyEvents.filter(e=>e.kind==='Exam'&&(zonedTimestamp(e.date,e.startTime,zone)??0)>now).sort((a,b)=>(a.date+a.startTime).localeCompare(b.date+b.startTime));
 const courseLink=(s:string)=>go('course?subject='+encodeURIComponent(s));
 const eventLink=(e:{id:string;date:string})=>go(`career?event=${encodeURIComponent(e.id)}&date=${e.date}`);
 const startTask=()=>setTask({id:uid(),title:'',subject:subjects[0]||'Other',dueDate:today,priority:'Medium',completed:false,createdAt:Date.now()});
 const pct=(s:string)=>docs[s]?.topics?.length?Math.round(courseProgress(docs[s].topics)):null;
 return <div className="fm-academics ac-dashboard" data-academic-dashboard>
  <header className="ac-title"><div><h1>Academics</h1><p>{new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:zone}).format(new Date(now))}</p></div>{demo&&<button className="ac-sample" onClick={openAuth}>Demo · Sign in</button>}</header>
  <div className="ac-overview ac-pane">
   <button onClick={()=>go('academic-courses')}><BookOpen aria-hidden="true"/><b>{ready?subjects.length:'–'}</b><span>Subjects</span></button>
   <button onClick={()=>go('academic-exams')}><CalendarDays aria-hidden="true"/><b>{exams.length}</b><span>Exams</span></button>
   <button onClick={()=>go('projects')}><Layers aria-hidden="true"/><b>{projectResult&&!projectResult.failed?projects.length:'–'}</b><span>Projects</span></button>
  </div>
  <FocusHero/>
  <button className="ac-pane ac-next" onClick={()=>next?eventLink(next):go('calendar')}>
   <Layers size={20} aria-hidden="true"/><span><b>Next study block</b><small>{next?`${next.title}${next.subject&&next.title!==next.subject?' · '+next.subject:''}`:'No study block in the next 7 days'}</small></span><strong>{next?`${next.date===today?'':shortDate(next.date)+' · '}${next.startTime}–${next.endTime}`:'Calendar'}</strong>
  </button>
  <StudyPanel sessions={data.studySessions} today={today} goal={weekly.targetSeconds} go={go}/>
  <section className="ac-pane"><div className="ac-heading"><h2><Crosshair aria-hidden="true"/>Exam radar</h2><button className="ac-link" onClick={()=>go('academic-exams')}>All <ChevronRight size={14}/></button></div>
   {exams.length?exams.slice(0,4).map((exam,i)=>{
    const remaining=diffAcademicDays(exam.date,today),progress=pct(exam.subject);
    return <button className={`ac-row ${i===0?'ac-urgent':''}`} key={exam.id} onClick={()=>eventLink(exam)}><CalendarDays aria-hidden="true" size={17}/><span><b>{exam.title}</b><small>{shortDate(exam.date)}{progress!==null?` · ${progress}% of topics`:''}</small></span><strong>{remaining===0?'Today':`${remaining}d`}</strong></button>;
   }):<p className="ac-empty">No upcoming exams. Add an exam to see the countdown.</p>}
  </section>
  <section className="ac-pane"><div className="ac-heading"><h2><Layers aria-hidden="true"/>Subject progress</h2><button className="ac-link" onClick={()=>go('academic-courses')}>All <ChevronRight size={14}/></button></div>
   {!ready&&!error&&<p className="ac-empty">Loading subjects…</p>}{error&&<p className="ac-empty" role="alert">{error}</p>}
   {ready&&!subjects.length&&<p className="ac-empty">Add a course to track topics and study goals.</p>}
   {subjects.map(s=>{
    const goal=docs[s]?.weeklyGoalMinutes,progress=pct(s),seconds=data.studySessions.reduce((n,r)=>n+(r.subject===s&&r.date>=week&&r.date<=today?r.seconds:0),0);
    return <button className="ac-row ac-course" key={s} onClick={()=>courseLink(s)}><BookOpen size={17} aria-hidden="true"/><span><b>{s}</b>{progress===null?<small>No tracked topics</small>:<i className="ac-track" aria-label={`${progress}% of topics completed`}><i style={{width:`${progress}%`}}/></i>}</span><strong>{progress===null?'—':`${progress}%`}<small>{hours(seconds)}{goal?` / ${hours(goal*60)}`:''} h</small></strong></button>;
   })}
  </section>
  <section className="ac-pane"><div className="ac-heading"><h2><CalendarCheck aria-hidden="true"/>{selected===today?'Today’s study plan':'Study plan · '+shortDate(selected)}</h2><button className="ac-link" onClick={()=>go('calendar')}>Calendar <ChevronRight size={14}/></button></div>
   <div className="ac-plan-date"><label>Plan date <input type="date" aria-label="Plan date" value={selected} onChange={event=>setPicked(event.target.value)}/></label>{picked&&picked!==today&&<button onClick={()=>setPicked('')}>Today</button>}</div>
   {plan.length?plan.map(e=>{
    const begin=zonedTimestamp(selected,e.startTime,zone),end=e.endTime==='24:00'?zonedTimestamp(shiftDay(selected,1),'00:00',zone):zonedTimestamp(selected,e.endTime,zone);
    const status=begin===null||end===null?'Scheduled':now<begin?'Upcoming':now<end?'Scheduled now':'Past';
    return <button className="ac-row ac-plan" key={e.id} onClick={()=>eventLink(e)}><time>{e.startTime}</time><span><b>{e.title}</b><small>{e.kind} · until {e.endTime}</small></span><small>{status}</small></button>;
   }):<p className="ac-empty">Nothing academic scheduled for this day.</p>}
  </section>
  <section className="ac-pane"><div className="ac-heading"><h2><Layers aria-hidden="true"/>Project tracker</h2><button className="ac-link" onClick={()=>go('projects')}>All <ChevronRight size={14}/></button></div>
   {projects.length?projects.map(p=>{
    const cards=p.cards,done=cards.filter(c=>c.status==='done').length,count=cards.length+p.milestones.length,completed=done+p.milestones.filter(m=>m.done).length;
    const percent=count?Math.round(completed/count*100):null;
    const nextMilestone=p.milestones.filter(m=>!m.done).sort((a,b)=>a.position-b.position)[0]?.title;
    return <button className="ac-row ac-course" key={p.id} onClick={()=>go('projects?project='+encodeURIComponent(p.id))}><Layers size={17} aria-hidden="true"/><span><b>{p.title}</b>{percent!==null&&<i className="ac-track"><i style={{width:`${percent}%`}}/></i>}<small>{nextMilestone?`Next: ${nextMilestone}`:cards.length?`${done} / ${cards.length} tasks`:p.status}</small></span><strong>{percent===null?'—':`${percent}%`}</strong></button>;
   }):<p className="ac-empty">{!account?'Sign in to see your projects.':!projectResult?'Loading projects…':projectResult.failed?'Projects could not be loaded.':'No active or planned projects.'}</p>}
  </section>
  <section className="ac-pane ac-actions"><div className="ac-heading"><h2><Activity aria-hidden="true"/>Academic actions</h2><button className="ac-link" onClick={()=>go('academic-tasks')}>Tasks <ChevronRight size={14}/></button></div>
    <div><FocusAction/><button onClick={()=>demo?openAuth():setManual(true)}><BarChart3 size={21}/>Log study</button><button onClick={()=>demo?openAuth():startTask()}><CirclePlus size={21}/>Add task</button><button onClick={()=>go('academic-courses')}><BookOpen size={21}/>Materials</button></div>
  </section>
  {manual&&<ManualSession close={()=>setManual(false)} initialSubject={subjects[0]}/>}
  {task&&<TaskEditor task={task} close={()=>setTask(null)}/>}
 </div>;
}
function FocusAction(){
 const focus=useFocus();
 return <button onClick={()=>focus.setFull(true)}><Timer size={21}/>Focus</button>;
}
