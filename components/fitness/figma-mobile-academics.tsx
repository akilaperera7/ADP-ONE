'use client';
import React,{useEffect,useId,useMemo,useRef,useState} from 'react';
import {useFitness} from './store';
import {useFocus,clock} from './focus';
import {Dialog,DialogContent,DialogTitle,DialogDescription,DialogClose} from '@/components/ui/dialog';
import {TaskEditor} from './academics';
import CalendarEventEditor from './calendar-event-editor';
import {dayKey,monday,shiftDay,uid} from '@/lib/fitness/model';
import {durationLabel,studyStats,type AcademicTask,type StudyEvent} from '@/lib/fitness/academics';
import {projectSchema,type Project} from '@/lib/fitness/project-document';
import {toast} from 'sonner';
import {PLAN_STALE_MS,shortAcademicDate,useAcademicDevicePreferences} from './academic-device-preferences';
import {useCourseIndex,type CourseIndex} from './use-course-index';
import './academic-console.css';

import {ChevronRight,ListChecks,Timer} from 'lucide-react';
import {FINALS_AT,timerWeek} from '@/lib/fitness/study-overview';
import {academicAgenda,upcomingExams} from '@/lib/fitness/academic-agenda';
import {layoutDay} from '@/lib/fitness/calendar';
import {weeklyCourseGoals} from '@/lib/fitness/weekly-course-goals';
import {useProfileDay} from './use-profile-day';
const shownSubject=(s:string)=>/^(m&s|modeling and simulation)$/i.test(s)?'Modeling and Simulations':s;
const subjectKind=(s:string)=>/mod[eé]l|^m&s$/i.test(s)?'ms':/machine/i.test(s)?'md':/electronic/i.test(s)?'el':/control/i.test(s)?'ac':'other';
const cut=(label:string)=>label.length>65?label.slice(0,62)+'…':label;
const targetSeconds=(n:number)=>Math.max(1,n);
const dayName=(d:string)=>new Intl.DateTimeFormat('en-GB',{weekday:'short',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));

function FinalsCountdown(){
 const [now,setNow]=useState<number|null>(null);
 useEffect(()=>{const update=()=>setNow(Date.now());update();const id=window.setInterval(update,1000);return()=>window.clearInterval(id);},[]);
 const total=now===null?null:Math.max(0,Math.ceil((FINALS_AT-now)/1000));
 const parts=total===null?null:[Math.floor(total/86400),Math.floor(total/3600)%24,Math.floor(total/60)%60,total%60];
 return <section className="finals-bar" aria-label="Finals"><div className="finals-label"><h3>Finals</h3><span className="cutoff-date"><time dateTime="2027-01-11T00:00:00+01:00">11 Jan 2027</time></span></div><div className="countdown" role="timer" aria-live="off" aria-label={parts?parts[0]+' days '+parts[1]+' hours '+parts[2]+' minutes '+parts[3]+' seconds until Finals':'Loading Finals countdown'}>{['d','h','m','s'].map((u,i)=><span key={u}><b>{parts?String(parts[i]).padStart(2,'0'):'–'}</b><small>{u}</small></span>)}</div></section>;
}
const gears=Array.from({length:8},(_,i)=>[[-.5,12],[-.32,12],[-.24,15.4],[.24,15.4],[.32,12]].map(([delta,r])=>{const a=(i+delta)*Math.PI/4-Math.PI/2;return (24+r*Math.cos(a)).toFixed(2)+','+(20+r*Math.sin(a)).toFixed(2);}).join(' ')).join(' ');
function SubjectGlyph({subject}:{subject:string}){
 const kind=subjectKind(subject);
 return <span className={'glyph '+kind} aria-hidden="true"><svg viewBox="0 0 48 40" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{kind==='ms'?<><path className="faint" d="M7 6v27h34M7 21h34" strokeDasharray="2 2"/><path d="M7 21c3-16 7-16 10 0s7 12 10 0 7-6 10 0c1 2 2.5 2 4 0"/><circle className="glyph-pin" cx="12" cy="9" r="1.7"/><circle className="glyph-pin" cx="22" cy="31" r="1.7"/><circle className="glyph-pin" cx="32" cy="15.5" r="1.7"/></>:kind==='md'?<><polygon className="glyph-body" points={gears}/><circle cx="24" cy="20" r="6.1"/><circle className="glyph-pin" cx="24" cy="20" r="1.4"/></>:kind==='el'?<><rect className="glyph-body" x="13" y="9" width="22" height="22" rx="3"/><path d="M18 5v4m6-4v4m6-4v4M18 31v4m6-4v4m6-4v4M9 14h4m-4 6h4m-4 6h4m22-12h4m-4 6h4m-4 6h4M17 22h4l2-5 3 6 2-3h3"/></>:kind==='ac'?<><rect className="glyph-body" x="22" y="8" width="13" height="12" rx="2"/><circle className="glyph-body" cx="13" cy="14" r="4.3"/><path d="M4 14h4m9.3 0H22m13 0h8M39 14v15H13V18.5m7 10.5h-3m2-2-2 2 2 2m17-19 2 2-2 2M11.5 14h3m-1.5-1.5v3"/><circle className="glyph-pin" cx="39" cy="14" r="1.4"/></>:<path d="M7 9h34v22H7zM12 16h24m-24 8h16"/>}</svg></span>;
}
const pulsePoint=(a:number)=>[72+54*Math.cos(a*Math.PI/180),72+54*Math.sin(a*Math.PI/180)].map(n=>n.toFixed(3)).join(' ');
const pulsePaths=Array.from({length:20},(_,i)=>'M'+pulsePoint(-90+i*18)+'A54 54 0 0 1 '+pulsePoint(-76+i*18));
function PulseFace({seconds,fraction,label}:{seconds:number;fraction:number;label:string}){
 const n=Math.ceil(Math.max(0,Math.min(1,fraction))*20),digits=seconds<3600?clock(seconds):Math.floor(seconds/3600)+':'+clock(seconds%3600);
 return <div className="focus-dial pulse-dial" role="timer" aria-live="off" aria-label={label+': '+digits}><svg viewBox="0 0 144 144" aria-hidden="true"><circle className="dial-face" cx="72" cy="72" r="68"/>{pulsePaths.map((d,i)=><path key={d} className={'pulse-segment'+(i<n?' lit':'')} d={d}/>)}</svg><div className="dial-readout"><strong className={seconds>=3600?'clock long-clock':'clock'}>{digits}</strong><small>{label}</small></div></div>;
}
function StudyPlot({series}:{series:ReturnType<typeof timerWeek>['series']}){
 const max=Math.max(60,Math.ceil(Math.max(...series.map(s=>Math.max(s.minutes,s.goalMinutes)))/60)*60);
 const tick=(n:number)=>n/60+'h';
 return <svg className="plot" viewBox="0 0 220 77" role="img" aria-label={series.map(s=>s.date+' '+durationLabel(s.seconds)+' logged, '+(s.goalMinutes?durationLabel(s.goalMinutes*60)+' planned':'no study goal')).join('. ')}>
   <path className="plot-grid" d="M31 9h187M31 33h187"/>
   <path className="plot-axis" d="M31 57h187"/>
   <text x="26" y="12" textAnchor="end">{tick(max)}</text>
   <text x="26" y="36" textAnchor="end">{tick(max/2)}</text>
   <text x="26" y="60" textAnchor="end">0</text>
   {series.map((s,i)=>{
     const x=34+i*26.5,logged=s.minutes/max*48,planned=s.goalMinutes/max*48;
     return <g key={s.date}>
       {planned>0&&<rect className="plot-goal" x={x} y={57-planned} width="21" height={planned} rx="3"/>}
       {logged>0&&<rect className="plot-bar" x={x+3} y={57-logged} width="15" height={logged} rx="2"/>}
       <text className={i===6?'plot-today-label':undefined} x={x+10.5} y="72" textAnchor="middle">{dayName(s.date).slice(0,2)}</text>
     </g>;
   })}
 </svg>;
}
function SideProjects({owner,go}:{owner?:string;go:(id:string)=>void}){
 const [attempt,retry]=useState(0),[projects,setProjects]=useState<Project[]|null>(null),[error,setError]=useState(false);
 useEffect(()=>{if(!owner)return;setError(false);const abort=new AbortController();void fetch('/api/projects',{headers:{'X-ADP-Expected-Account':owner},signal:abort.signal,cache:'no-store'}).then(async r=>{if(!r.ok)throw Error('Projects unavailable');const body=await r.json() as {projects?:unknown};if(!abort.signal.aborted)setProjects(projectSchema.array().parse(body.projects));}).catch(()=>{if(!abort.signal.aborted)setError(true);});return()=>abort.abort();},[owner,attempt]);
 const live=projects?.filter(p=>p.status!=='archived')??[];
 return <section className="side-projects" aria-label="Side projects"><div className="section-title"><h3>Side projects</h3><button className="link" type="button" onClick={()=>go('projects')}>Open projects</button></div><div className="card side-list">{!owner?<p className="no-rows">Sign in to see your projects.</p>:error?<p role="alert" className="no-rows">Project status unavailable. <button className="link" type="button" onClick={()=>retry(n=>n+1)}>Retry</button></p>:projects===null?<p role="status" className="no-rows">Loading projects…</p>:live.length?live.map(p=><button type="button" className="side-row row-button" key={p.id} onClick={()=>go('projects')}><span><strong>{p.title}</strong>{p.dueDate&&<small>Due {shortAcademicDate(p.dueDate)}</small>}</span><span className="side-stage">{p.status==='active'?'In progress':p.status==='completed'?'Completed':'Planned'}</span></button>):<p className="no-rows">No side projects yet.</p>}</div></section>;
}
export default function FigmaMobileAcademics({go}:{go:(id:string)=>void}){const index=useCourseIndex();return <FigmaMobileAcademicsView go={go} index={index}/>;}
const WHEEL_HEIGHT=44;
function DurationWheel({label,value,max,onChange}:{label:string;value:number;max:number;onChange:(n:number)=>void}){
 const ref=useRef<HTMLDivElement>(null),timer=useRef<number|undefined>(undefined),initial=useRef(value),id=useId();
 const commit=(next:number)=>{const n=Math.max(0,Math.min(max,next));if(ref.current)ref.current.scrollTop=n*WHEEL_HEIGHT;onChange(n);};
 useEffect(()=>{if(ref.current)ref.current.scrollTop=initial.current*WHEEL_HEIGHT;return()=>window.clearTimeout(timer.current);},[]);
 useEffect(()=>{if(ref.current&&Math.abs(ref.current.scrollTop-value*WHEEL_HEIGHT)>WHEEL_HEIGHT/2)ref.current.scrollTop=value*WHEEL_HEIGHT;},[value]);
 return <div className="ac-wheel-unit"><span>{label}</span><div ref={ref} className="ac-duration-wheel" tabIndex={0} role="listbox" aria-label={label} aria-activedescendant={id+'-'+value} onKeyDown={e=>{const n=e.key==='ArrowDown'?value+1:e.key==='ArrowUp'?value-1:e.key==='Home'?0:e.key==='End'?max:null;if(n!==null){e.preventDefault();commit(n);}}} onScroll={()=>{const n=Math.max(0,Math.min(max,Math.round((ref.current?.scrollTop??0)/WHEEL_HEIGHT)));window.clearTimeout(timer.current);timer.current=window.setTimeout(()=>onChange(n),100);}}>{Array.from({length:max+1},(_,n)=><span role="option" key={n} id={id+'-'+n} aria-selected={value===n} onClick={()=>commit(n)}>{String(n).padStart(2,'0')}</span>)}</div></div>;
}
function CountdownSetup({subjects,onStart,advanced}:{subjects:string[];advanced:()=>void;onStart:(minutes:number,subject:string)=>void}){
 const [preset,setPreset]=useState('25'),[hours,setHours]=useState(0),[minutes,setMinutes]=useState(25),[subject,setSubject]=useState('');
 const count=preset==='custom'?hours*60+minutes:Number(preset),valid=count>=1&&count<=120;
 return <div className="ac-timer-setup"><div className="academic-console ac-sheet-console"><PulseFace seconds={count*60} fraction={1} label="Ready"/></div><div className="ac-timer-presets" aria-label="Duration presets">{['25','50','custom'].map(v=><button type="button" className="btn secondary" key={v} aria-pressed={preset===v} onClick={()=>setPreset(v)}>{v==='custom'?'Custom':v+' min'}</button>)}</div>{preset==='custom'&&<div className="ac-duration-wheels"><DurationWheel label="Hours" value={hours} max={2} onChange={setHours}/><DurationWheel label="Minutes" value={minutes} max={59} onChange={setMinutes}/></div>}{!valid&&<p role="status">Choose between 1 and 120 minutes.</p>}<label className="field"><span>Log study time to</span><select value={subject} onChange={e=>setSubject(e.target.value)}><option value="">Timer only</option>{subjects.map(s=><option key={s} value={s}>{shownSubject(s)}</option>)}</select></label><p>{subject?'Running time is logged to this subject.':'This countdown does not log study time.'}</p><button className="btn primary" type="button" disabled={!valid} onClick={()=>onStart(count,subject)}>Start countdown</button><button type="button" className="btn secondary" onClick={advanced}>Open full study timer</button></div>;
}
function AcademicSheet({title,onClose,children}:{title:string;onClose:()=>void;children:React.ReactNode}){
 const trigger=useRef<HTMLElement|null>(typeof document==='undefined'?null:document.activeElement instanceof HTMLElement?document.activeElement:null);
 return <Dialog open onOpenChange={open=>{if(!open)onClose();}}><DialogContent placement="responsive-sheet" showCloseButton={false} className="academic-fidelity-sheet" onCloseAutoFocus={e=>{if(trigger.current?.isConnected){e.preventDefault();trigger.current.focus({preventScroll:true});}}}><div className="ac-sheet-grab" aria-hidden="true"><i/></div><div className="ac-sheet-heading"><DialogTitle>{title}</DialogTitle><DialogClose className="ac-sheet-close">Close</DialogClose></div><DialogDescription className="sr-only">ADP One Academics</DialogDescription><div className="ac-sheet-body">{children}</div></DialogContent></Dialog>;
}
type Sheet='exams'|'agenda'|'complete'|'review'|'countdown'|'study'|null;
export function FigmaMobileAcademicsView({go,index,dayStrip,selectedDay}:{go:(id:string)=>void;index:CourseIndex;dayStrip?:React.ReactNode;selectedDay?:string}){
 const {data,demo,openAuth,account,busy,save}=useFitness(),focus=useFocus(),prefs=useAcademicDevicePreferences(account?.id);
 const [sheet,setSheet]=useState<Sheet>(null),[subjectSheet,setSubjectSheet]=useState<string|null>(null),[taskEdit,setTaskEdit]=useState<AcademicTask|null>(null),[eventEdit,setEventEdit]=useState<StudyEvent|null>(null);
 const deadlinesId=useId(),zone=data.targets.timezone,today=useProfileDay(zone),end=shiftDay(today,6);
 const {series,seconds:sevenDaySeconds,goalMinutes,bySubject}=useMemo(
   ()=>timerWeek(data.studySessions,today,prefs.value.goals),[data.studySessions,today,prefs.value.goals]);
 const {streak,week,weeklyGoals}=useMemo(()=>{
   const sessions=data.studySessions.filter(s=>s.source==='timer');
   const weeklyGoals=weeklyCourseGoals(Object.values(index.docs),sessions,monday(today),today);
   return {...studyStats(sessions,today),weeklyGoals};
 },[index.docs,data.studySessions,today]);
 const subjects=index.subjects.filter(s=>!prefs.value.hidden.includes(s));
 const planFor=(s:string)=>Object.hasOwn(prefs.value.plans,s)?prefs.value.plans[s]:null;
 const selected=prefs.value.activePlanSubject;
 const plan=selected&&subjects.includes(selected)?planFor(selected):null,next=plan?.tasks.find(t=>!t.done);
 const oldPlan=!!plan&&Date.now()-plan.copiedAt>PLAN_STALE_MS;
 const active=focus.pending||focus.draft.status==='running'||focus.draft.status==='paused';
 const agenda=useMemo(()=>sheet==='agenda'?academicAgenda(data.studyEvents,today,zone):[],[sheet,data.studyEvents,today,zone]);
 const timetable=useMemo(()=>selectedDay?layoutDay(data.studyEvents,selectedDay,zone):[],[selectedDay,data.studyEvents,zone]);
 const open=data.academicTasks.filter(t=>!t.completed).sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));
 const completed=data.academicTasks.filter(t=>t.completed),due=open.filter(t=>t.dueDate&&t.dueDate<=end);
 const late=due.filter(t=>t.dueDate<today).length;
 const minute=Math.floor(Date.now()/60000);
 const exams=useMemo(()=>upcomingExams(data.studyEvents,today,zone,minute*60000),[data.studyEvents,today,zone,minute]);
 const examBySubject=new Map<string,string>();
 for(const {event,date} of exams)if(!examBySubject.has(event.subject))examBySubject.set(event.subject,date);
 const examSubjects=subjects.slice().sort((a,b)=>(examBySubject.get(a)??'9999').localeCompare(examBySubject.get(b)??'9999'));
 const start=()=>{if(selected&&next){focus.start({subject:selected,topic:next.title,duration:25*60});setSheet(null);}};
 const editTask=()=>setTaskEdit({id:uid(),title:'',subject:subjects[0]||'Other',dueDate:today,priority:'Medium',completed:false,createdAt:Date.now()});
 const addBlock=()=>{setSheet(null);setEventEdit({id:uid(),title:'',subject:subjects[0]||'Other',date:today,startTime:'10:00',endTime:'11:00',kind:'Study',repeat:'none',repeatUntil:'',notes:''});};
 const completedAction=async(t:AcademicTask)=>{if(await save('academicTasks',{...t,completed:true,inProgress:false}))toast.success('Deadline complete',{action:{label:'Undo',onClick:()=>void save('academicTasks',t)}});};
 const examRows=(subjectsToShow:string[])=>subjectsToShow.map(s=>{const exam=examBySubject.get(s);return <div key={s} className="exam"><b>{shownSubject(s)}</b>{exam?<time className="exam-date" dateTime={exam}>{shortAcademicDate(exam)} {exam.slice(0,4)}</time>:<span className="meta exam-date-missing">Date not confirmed</span>}</div>;});
 const plansButton=<button className="link plans-link" type="button" onClick={()=>go('academic-courses?plans=1')}><ListChecks size={16} aria-hidden="true"/>Study plans</button>;
 const label=selected&&plan?shownSubject(selected):'Study plan';
 const hint=prefs.error||(!index.ready&&!index.error?'Loading study plans…':plan?'Active plan complete':Object.keys(prefs.value.plans).length?'Choose your active study plan':'No study plan connected');
 return <div className="fm-home fm-academics academic-console" data-figma-node="7:345">
   <header className="dashboard-title"><div className="dashboard-name"><h1>Academics</h1>{demo&&<button className="demo-label" type="button" onClick={openAuth}>Illustrative data</button>}</div><FinalsCountdown/></header>
   <div className="ac-columns">
   <div className="ac-primary-column">
   {active?<section className={'card hero focus-instrument timer-active'+(focus.draft.status==='paused'?' dial-paused':'')}><div className="ac-hero-top"><h3><span className="instrument-dot"/> Focus countdown</h3>{plansButton}</div><div className="focus-layout"><PulseFace seconds={focus.remaining} fraction={focus.remaining/targetSeconds(focus.draft.duration)} label="Remaining"/><div className="focus-details"><span className="focus-state">{focus.pending?'Save pending':focus.draft.status==='paused'?'Paused':'Running'}</span><strong>{focus.draft.mode==='break'?'Timer only':shownSubject(focus.draft.subject)}</strong><span className="focus-task">{focus.draft.topic||(focus.draft.mode==='break'?'Does not log study time':'Logs study time')}</span><div className="focus-actions">{focus.pending?<button className="primary" type="button" onClick={focus.retry}>Retry save</button>:<><button className="secondary" type="button" onClick={focus.toggle}>{focus.draft.status==='paused'?'Resume':'Pause'}</button><button className="primary" type="button" onClick={focus.finish}>Stop</button></>}</div><button className="link" type="button" onClick={()=>focus.setFull(true)}>Timer details</button></div></div></section>:<section className="card hero">
     <div className="ac-hero-top">
       <h3><span className="instrument-dot"/>Next to study</h3>
       {plan&&<span className={'copy-date'+(oldPlan?' warn':'')}>Copied {shortAcademicDate(dayKey(new Date(plan.copiedAt),zone))}</span>}
     </div>
     <div className="hero-row">
       <div className="hero-task"><strong>{label}</strong><span>{next?(oldPlan?'Last known · ':'')+next.title:hint}</span></div>
       {next&&!oldPlan?<button data-pill="teal" className="primary plan-start" aria-label="Start" aria-description="25 minutes logged to the selected subject" type="button" onClick={start}>
           <span><i className="play" aria-hidden="true"/>Start</span><small>25 min</small>
         </button>:next?<button className="link sync-review" type="button" onClick={()=>setSheet('review')} aria-label="Review last copied task"><span>↻ Review</span></button>:
         <button className="secondary" type="button" onClick={()=>focus.setFull(true)}>Study timer</button>}
     </div>
     <div className="hero-footer">
       {plansButton}
       <button className="link countdown-launch" type="button" onClick={()=>setSheet('countdown')}><Timer aria-hidden="true" size={16}/>Countdown</button>
     </div>
   </section>}
   {due.length>0&&<button className="shortcut" type="button" onClick={()=>{const el=document.getElementById(deadlinesId);el?.scrollIntoView({block:'start'});el?.focus({preventScroll:true});}}><i aria-hidden="true" className="alert-icon">!</i><b>{late?late+' overdue · '+(due.length-late)+' due soon':due.length+' due in 7 days'}</b><span className="due-detail">{due[0].title} · {shortAcademicDate(due[0].dueDate)}</span><i className="strip-chevron" aria-hidden="true">›</i></button>}
   <section className="card tile study-tile study-wide">
     <div className="study-summary"><h3>Study time</h3>
       <strong>{sevenDaySeconds?durationLabel(sevenDaySeconds):'0h 00m'}</strong>
       <div className="meta">Last 7 days</div>
       {goalMinutes>0&&<div className="meta">Goal {durationLabel(goalMinutes*60)}</div>}
     </div>
     <div className="study-plot">
       <div className="plot-key"><span><i className="key-actual"/>Timer</span><span><i className="key-goal"/>Goal</span></div>
       <StudyPlot series={series}/>
     </div>
     <button type="button" className="link tile-action" onClick={()=>setSheet('study')}><span>See breakdown <i aria-hidden="true">›</i></span></button>
   </section>
   {weeklyGoals.targetSeconds>0&&<button type="button" className="link ac-course-goal" onClick={()=>go('academic-courses')}>Weekly course goals: {Math.floor(weeklyGoals.creditedSeconds/60)} / {weeklyGoals.targetSeconds/60} minutes <ChevronRight size={14} aria-hidden="true"/></button>}
   <section className="subjects" aria-label="Subjects"><div className="section-title"><h3>Subjects</h3><span className="readiness-key">Readiness <small>by plan</small></span></div><div className="card">{subjects.length?subjects.map(s=>{const p=planFor(s),done=p?.tasks.filter(t=>t.done).length??0,total=p?.tasks.length??0,up=p?.tasks.find(t=>!t.done),stale=!!p&&Date.now()-p.copiedAt>PLAN_STALE_MS;return <button className={'row-button subject-'+subjectKind(s)+(total?'':' no-plan-row')} type="button" key={s} onClick={()=>setSubjectSheet(s)}><SubjectGlyph subject={s}/><span className="subject-text"><span className="row-title">{shownSubject(s)}</span><span className="sub-progress">{!index.ready&&!index.error?'Loading plan…':total?done+' / '+total+' tasks done':'No plan connected'}</span><span className="sub-time">{durationLabel(bySubject.get(s)??0)} · 7 days</span>{up&&(s!==selected||active)&&<span className={'sub-next'+(stale?' warn':'')}>{stale?'Last known':'Next'}: {cut(up.title)}</span>}</span><span className={'readiness'+(stale?' readiness-cached':'')+(total?'':' readiness-unknown')}><span className="sr-only">Readiness: </span>{total?<><span className="ready-value">{Math.round(done/total*100)}%</span>{stale&&<small>Last copied</small>}</>:<><span aria-hidden="true">—</span><span className="sr-only">Not available</span></>}</span><span aria-hidden="true" className="chevron">›</span>{total>0&&<span aria-hidden="true" className="track"><i style={{width:100*done/total+'%'}}/></span>}</button>; }):<p className="no-rows">{index.error?'Subjects unavailable.':index.ready?'No subjects yet. Add one in Settings.':'Loading subjects…'}</p>}</div></section>
   </div>
   <div className="ac-secondary-column">
   {dayStrip&&selectedDay&&<section className="ac-timetable card">
     <div className="section-title"><h3>Timetable</h3><button className="link" type="button" onClick={()=>go('calendar')}>Calendar <ChevronRight size={15}/></button></div>
     {dayStrip}
     {timetable.length?timetable.map(({event})=><button type="button" className="row-button ac-time-row" key={event.id+event.startTime} onClick={()=>go('career?event='+encodeURIComponent(event.id)+'&date='+selectedDay)}>
       <time>{event.startTime}–{event.endTime}</time><span>{event.title}{event.location&&<small>{event.location}</small>}</span><ChevronRight size={14}/>
     </button>):<p className="no-rows">No sessions on {shortAcademicDate(selectedDay)}.</p>}
     <div className="ac-week-info"><span>{subjects.length} {subjects.length===1?'course':'courses'}</span><span>{durationLabel(week)} this week</span><span>{streak} day streak</span></div>
   </section>}
   <section className="exams card mini-exams"><div className="section-title exam-header"><div className="exam-heading"><h3>Exams</h3></div><button className="link all-exams" type="button" onClick={()=>setSheet('exams')} aria-label="All exam dates"><span>See all</span></button></div>{subjects.length?examRows(examSubjects.slice(0,3)):<p className="no-rows">No exams to show.</p>}</section>
   <section className="deadlines" id={deadlinesId} tabIndex={-1} aria-label="Academic deadlines"><div className="section-title"><h3>Academic deadlines</h3><div className="deadline-actions"><button type="button" className="link" onClick={()=>setSheet('agenda')}>7-day agenda</button><button type="button" className="link" onClick={editTask} aria-label="Add academic deadline">+ Add</button></div></div><div className="card">{open.length?<ul className="compact-deadlines" role="list">{open.map(t=><li className="deadline" key={t.id}><button className="deadline-check" type="button" aria-label={'Complete '+t.title} disabled={busy} onClick={()=>void completedAction(t)}><span aria-hidden="true"/></button><button className="row-button deadline-title" type="button" onClick={()=>setTaskEdit(t)}><span className="row-title">{t.title}</span><span className="deadline-date">{t.dueDate&&t.dueDate<today&&<span className="deadline-late">Overdue</span>}{t.dueDate?<time dateTime={t.dueDate}>{shortAcademicDate(t.dueDate)}</time>:<span className="meta">No date</span>}</span></button></li>)}</ul>:<p className="no-rows">No open deadlines.</p>}</div>{completed.length>0&&<button className="link" type="button" onClick={()=>setSheet('complete')}>Completed ({completed.length})</button>}</section>
   <SideProjects key={account?.id??'signed-out'} owner={account?.id} go={go}/>
   </div>
   </div>
   {sheet&&<AcademicSheet onClose={()=>setSheet(null)} title={sheet==='exams'?'All exam dates':sheet==='agenda'?'7-day agenda':sheet==='review'?'Review last copied task':sheet==='countdown'?'Focus countdown':sheet==='study'?'Study time':'Completed deadlines'}>
    {sheet==='countdown'?<CountdownSetup subjects={subjects} advanced={()=>{setSheet(null);focus.setFull(true);}} onStart={(minutes,s)=>{focus.start({subject:s||'Timer only',topic:'',duration:minutes*60,mode:s?'focus':'break'});setSheet(null);}}/>:sheet==='study'?<><div className="ac-study-metrics"><b>{durationLabel(sevenDaySeconds)}</b><span>Logged by the timer · 7 days</span></div><ul className="ac-sheet-list">{series.map(day=><li key={day.date}><b>{dayName(day.date)} {shortAcademicDate(day.date)}</b><span>{durationLabel(day.seconds)} logged{day.goalMinutes?' / '+durationLabel(day.goalMinutes*60)+' goal':''}</span></li>)}</ul><h3>By subject</h3>{!bySubject.size&&<p>No timer sessions yet.</p>}<ul className="ac-sheet-list">{[...bySubject].sort((a,b)=>b[1]-a[1]).map(([s,total])=><li key={s}><b>{shownSubject(s)}</b><span>{durationLabel(total)}</span></li>)}</ul><button className="btn primary" type="button" onClick={()=>go('academic-study')}>Edit daily goals</button></>:sheet==='exams'?<><ul className="ac-sheet-list">{examSubjects.map(s=>{const e=examBySubject.get(s);return <li key={s}><b>{shownSubject(s)}</b><span>{e?shortAcademicDate(e)+' '+e.slice(0,4):'Date not confirmed'}</span></li>;})}</ul><button className="btn primary" type="button" onClick={()=>go('academic-exams')}>Manage exam dates</button></>:sheet==='agenda'?<><ul className="ac-sheet-list ac-agenda">
     {agenda.map(({date,entries})=>{
       const deadlines=open.filter(t=>t.dueDate===date);
       return <li key={date}>
         <time dateTime={date}><b>{date===today?'Today':dayName(date)}</b> {shortAcademicDate(date)}</time>
         <div>{entries.map(({source,startTime,endTime})=>
           <button key={source.id+startTime} type="button" onClick={()=>{setSheet(null);setEventEdit(source);}}>
             <strong>{startTime}–{endTime} · {source.title}</strong>
             <small>{source.kind}{source.repeat==='weekly'?' · Weekly':''}{source.location?' · '+source.location:''}</small>
           </button>)}
           {deadlines.map(t=><button key={t.id} type="button" onClick={()=>{setSheet(null);setTaskEdit(t);}}><strong>{t.title}</strong><small>Deadline</small></button>)}
           {!entries.length&&!deadlines.length&&<span>Nothing scheduled</span>}
         </div>
       </li>;
     })}
   </ul><button className="btn primary" type="button" onClick={addBlock}>Add study block</button></>:sheet==='review'?<><p>{next?.title}</p><p>This is your last copied task and may be out of date.</p><button className="btn primary" type="button" onClick={start}>Start last copied task</button></>:<ul className="ac-sheet-list">{completed.map(t=><li key={t.id}><b>{t.title}</b><button type="button" className="btn secondary" disabled={busy} onClick={()=>void save('academicTasks',{...t,completed:false})}>Reopen</button></li>)}</ul>}
   </AcademicSheet>}
   {subjectSheet&&<AcademicSheet onClose={()=>setSubjectSheet(null)} title={shownSubject(subjectSheet)}>
    <div className="ac-sheet-subject"><SubjectGlyph subject={subjectSheet}/><b>{shownSubject(subjectSheet)}</b></div><ul className="ac-sheet-list"><li><b>Plan completion</b><span>{planFor(subjectSheet)?.tasks.length?(planFor(subjectSheet)?.tasks.filter(t=>t.done).length??0)+' of '+planFor(subjectSheet)?.tasks.length+' planned tasks complete':'No plan connected'}</span></li><li><b>Timer · 7 days</b><span>{durationLabel(bySubject.get(subjectSheet)??0)}</span></li><li><b>Next task</b><span>{planFor(subjectSheet)?.tasks.find(x=>!x.done)?.title??(planFor(subjectSheet)?'Plan complete':'No plan connected')}</span></li></ul><button className="btn primary" type="button" onClick={()=>go('course?subject='+encodeURIComponent(subjectSheet))}>Open course</button><button className="btn secondary" type="button" onClick={()=>go('academic-courses?plans=1&subject='+encodeURIComponent(subjectSheet))}>Study plans</button>
   </AcademicSheet>}
   {taskEdit&&<TaskEditor task={taskEdit} close={()=>setTaskEdit(null)}/>}
   {eventEdit&&<CalendarEventEditor event={eventEdit} close={()=>setEventEdit(null)}/>}
 </div>;
}
