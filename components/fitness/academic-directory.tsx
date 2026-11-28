'use client';
import React,{useState} from 'react';
import {Check} from 'lucide-react';
import {useFitness} from './store';
import {useCourseIndex} from './use-course-index';
import {TaskEditor,ManualSession} from './academics';
import CalendarEventEditor from './calendar-event-editor';
import {dayKey,monday,uid} from '@/lib/fitness/model';
import {courseProgress} from '@/lib/fitness/preview-documents';
import {zonedTimestamp} from '@/lib/fitness/reminders';
import {durationLabel,type AcademicTask,type StudyEvent} from '@/lib/fitness/academics';

const routes={
 'academic-courses':{title:'Courses',subtitle:'Manage topics and completion',node:'7:416'},
 'academic-exams':{title:'Exams',subtitle:'Plan your preparation',node:'7:500'},
 'academic-study':{title:'Study sessions',subtitle:'Record focused study time',node:undefined},
 'academic-tasks':{title:'Tasks',subtitle:'Assignments and study priorities',node:'7:540'},
} as const;
type Page=keyof typeof routes;
export function AcademicDirectory({page,go}:{page:Page;go:(id:string)=>void}){
 const {data,demo,busy,save}=useFitness();
 const index=useCourseIndex();
 const [courseName,setCourseName]=useState(''),[addCourse,setAddCourse]=useState(false),[exam,setExam]=useState<StudyEvent|null>(null),[task,setTask]=useState<AcademicTask|null>(null),[study,setStudy]=useState(false),[filter,setFilter]=useState('Today');
 const today=dayKey(new Date(),data.targets.timezone);
 const topics=Object.values(index.docs).flatMap(d=>d.topics);
 const ratio=courseProgress(topics);
 const exams=data.studyEvents.filter(e=>e.kind==='Exam').sort((a,b)=>(a.date+a.startTime).localeCompare(b.date+b.startTime));
 const next=exams.find(e=>(zonedTimestamp(e.date,e.startTime,data.targets.timezone)??0)>Date.now());
 const tasks=data.academicTasks.filter(t=>filter==='All'||(filter==='Today'?!t.completed&&(!t.dueDate||t.dueDate<=today):!t.completed&&t.dueDate>today));
 const sessions=data.studySessions.slice().sort((a,b)=>b.startedAt-a.startedAt);
 const meta=routes[page];
 const courseLink=(s:string)=>go('course?subject='+encodeURIComponent(s));
 return <section className="academic-directory adp-detail-surface" data-figma-node={meta.node}>
 <header className="detail-brand"><a href="#home"><img src="/assets/brand/l-prism-dark.svg" alt=""/>ADP One</a><button onClick={()=>go('academics')}>‹ Academics</button></header>
 <header className="detail-title"><h1>{meta.title}</h1><p>{meta.subtitle}</p></header>{demo&&<small className="detail-context">DEMO · sample workspace</small>}
 {page==='academic-courses'&&<><section className="detail-glass">{index.error?<p role="alert">{index.error}</p>:!index.ready?<p role="status">Loading courses…</p>:!index.subjects.length?<p>No courses yet.</p>:index.subjects.map(s=><button key={s} className="detail-list-row" onClick={()=>courseLink(s)}><span><strong>{s}</strong><small>Topics and notes</small></span><b>›</b></button>)}</section><section className="detail-glass"><h2>Topic completion</h2><strong className="detail-number">{!index.ready||!topics.length?'— / —':Math.round(ratio)+'%'}{topics.length?'':' topics'}</strong><p>{topics.length?topics.length+' tracked topics · Progress based on topic completion.':'Progress is calculated from recorded topics.'}</p></section>{addCourse&&<form className="detail-glass" onSubmit={e=>{e.preventDefault();const name=courseName.trim();if(name&&index.ready)go('course?subject='+encodeURIComponent(index.subjects.find(s=>s.toLowerCase()===name.toLowerCase())??name)+'&setup=1');}}><label className="field"><span>Course name</span><input autoFocus maxLength={150} required value={courseName} onChange={e=>setCourseName(e.target.value)}/></label><button className="detail-action" disabled={!index.ready||!courseName.trim()}>Continue</button><button type="button" className="detail-action secondary" onClick={()=>setAddCourse(false)}>Cancel</button></form>}{!addCourse&&<button className="detail-action" onClick={()=>setAddCourse(true)}>+ Add course</button>}</>}
 {page==='academic-exams'&&<><section className="detail-glass"><h2>Exam calendar</h2><strong className="detail-number">{next?next.title:'No date selected'}</strong><p>{next?next.date+' · '+next.startTime:'Add an exam to start the countdown.'}</p>{exams.map(e=><button key={e.id} className="detail-list-row" onClick={()=>setExam(e)}><span><strong>{e.title}</strong><small>{e.subject} · {e.date} · {e.startTime}</small></span><b>›</b></button>)}</section><section className="detail-glass">{['Course priorities','Topics to revise','Practice exams'].map((label,i)=><button key={label} className="detail-list-row" onClick={()=>go('academic-courses')}><span><strong>{label}</strong><small>{['Select a course','Track completion','Open course resources'][i]}</small></span><b>›</b></button>)}</section><button className="detail-action" onClick={()=>setExam({id:uid(),title:'',subject:index.subjects[0]||'Other',date:today,startTime:'09:00',endTime:'10:00',kind:'Exam',repeat:'none',repeatUntil:'',notes:''})}>+ Add exam</button></>}
 {page==='academic-study'&&<><section className="detail-glass"><h2>Focused study this week</h2><strong className="detail-number">{(sessions.filter(s=>s.date>=monday(today)&&s.date<=today).reduce((n,s)=>n+s.seconds,0)/3600).toFixed(1)} h</strong><p>Timer and manually logged sessions.</p></section><button className="detail-action" onClick={()=>setStudy(true)}>+ Log study session</button><section className="detail-glass"><h2>Session history</h2>{sessions.length?sessions.map(s=><div className="detail-list-row" key={s.id}><span><strong>{s.subject}</strong><small>{s.date} · {s.topic||s.source}</small></span><b>{durationLabel(s.seconds)}</b></div>):<p>No sessions recorded.</p>}</section></>}
 {page==='academic-tasks'&&<><div className="detail-segments">{['Today','Upcoming','All'].map(v=><button key={v} aria-pressed={filter===v} onClick={()=>setFilter(v)}>{v}</button>)}</div><section className="detail-glass"><h2>{filter}</h2>{tasks.length?tasks.map(t=><div className="detail-list-row" key={t.id}><button className="detail-row-main" onClick={()=>setTask(t)}><strong>{t.title}</strong><small>{t.subject} · {t.dueDate||'No due date'} · {t.priority}</small></button><button className="detail-check" role="checkbox" aria-label={(t.completed?'Reopen ':'Complete ')+t.title} aria-checked={t.completed} disabled={busy} onClick={()=>void save('academicTasks',{...t,completed:!t.completed,inProgress:false})}>{t.completed&&<Check size={16}/>}</button></div>):<p>No matching tasks.</p>}</section><section className="detail-glass"><h2>Task completion</h2><strong className="detail-number">{data.academicTasks.filter(t=>t.completed).length} / {data.academicTasks.length}</strong><p>Completed across your task records.</p></section><button className="detail-action" onClick={()=>setTask({id:uid(),title:'',subject:index.subjects[0]||'Other',dueDate:today,priority:'Medium',completed:false,createdAt:Date.now()})}>+ Add task</button></>}
 {exam&&<CalendarEventEditor event={exam} close={()=>setExam(null)}/>}
 {task&&<TaskEditor task={task} close={()=>setTask(null)}/>}
 {study&&<ManualSession close={()=>setStudy(false)} initialSubject={index.subjects[0]}/>}
 </section>;
}
