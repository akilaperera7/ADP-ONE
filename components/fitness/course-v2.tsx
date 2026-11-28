'use client';
import {CourseFiles} from './course-files';
import {CourseNotes} from './course-notes';
import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useFitness} from './store';
import {dayKey,uid,monday} from '@/lib/fitness/model';
import {Button,Field} from './common';
import {useFocus} from './focus';
import {ManualSession,TaskEditor} from './academics';
import CalendarEventEditor from './calendar-event-editor';
import styles from './course-detail.module.css';
import {zonedTimestamp} from '@/lib/fitness/reminders';
import {DOCUMENT_WRITE_HEADERS} from '@/lib/fitness/document-write-version';
import {hasUnsavedNotes,allowCourseLeave,guardCourseHashChange,guardCourseNavigation,registerCourseNavigationGuard} from '@/lib/fitness/course-navigation';
import {COURSE_CHANGED_EVENT} from './use-course-index';
import {weeklyCourseGoals} from '@/lib/fitness/weekly-course-goals';
import type {AcademicTask,StudyEvent} from '@/lib/fitness/academics';
import {emptyCourse,courseResponseError,parseCourseDocument,previewDocumentKey,readPreviewDocument,writePreviewDocument,validResourceUrl,RESOURCE_CATEGORIES,courseProgress,topicProgress,setTopicProgress,upsertCourseNote,type ResourceCategory,type CourseDocument} from '@/lib/fitness/preview-documents';

export default function CourseV2(){
 const [subject,setSubject]=useState(()=>typeof location==='undefined'?'':new URLSearchParams(location.hash.split('?')[1]).get('subject')||'');
 useEffect(()=>{const sync=()=>{if(guardCourseHashChange())setSubject(new URLSearchParams(location.hash.split('?')[1]).get('subject')||'');};window.addEventListener('hashchange',sync);return()=>window.removeEventListener('hashchange',sync);},[]);
 const {demo,account}=useFitness();
 return <CourseEditor key={JSON.stringify([subject,demo,account?.id])} subject={subject}/>;
}
function CourseEditor({subject}:{subject:string}){
 const {data,demo,account,save,busy}=useFitness();const focus=useFocus();
 const [course,setCourse]=useState(()=>emptyCourse(subject)),[tab,setTab]=useState(()=>typeof location!=='undefined'&&new URLSearchParams(location.hash.split('?')[1]).get('setup')==='1'?'Details':'Overview'),[error,setError]=useState(''),[notice,setNotice]=useState(''),[saving,setSaving]=useState(false),[loaded,setLoaded]=useState(false),[editing,setEditing]=useState<AcademicTask|null>(null);
 const [legacyOpen,setLegacyOpen]=useState(false);
 const [noteEdit,setNoteEdit]=useState<{id:string;title:string;body:string}|null>(null),[resourceCategory,setResourceCategory]=useState<ResourceCategory>('Other'),[conflict,setConflict]=useState(false);
 const [examEdit,setExamEdit]=useState<StudyEvent|null>(null),[manual,setManual]=useState(false),[resourceOpen,setResourceOpen]=useState<ResourceCategory|null>(null);
 const [notes,setNotes]=useState(''),[topic,setTopic]=useState(''),[resourceTitle,setResourceTitle]=useState(''),[resourceUrl,setResourceUrl]=useState('');
 const flight=useRef(false),generation=useRef(0);
 const dirty=hasUnsavedNotes(notes,course.notes,noteEdit,course.titledNotes);
 const leaveState=useRef({dirty:false,saving:false,discard:()=>{}});
 const allowLeave=()=>allowCourseLeave({dirty:leaveState.current.dirty,saving:flight.current||leaveState.current.saving},()=>window.confirm('Discard unsaved note changes?'),()=>leaveState.current.discard());
 useLayoutEffect(()=>{leaveState.current={dirty,saving,discard:()=>{leaveState.current.dirty=false;setNotes(course.notes);setNoteEdit(null);setLegacyOpen(false);}};},[dirty,saving,course.notes]);
 useLayoutEffect(()=>{
   const unregister=registerCourseNavigationGuard(window.location.hash,allowLeave);
   const unload=(event:BeforeUnloadEvent)=>{if(leaveState.current.dirty||flight.current){event.preventDefault();event.returnValue='';}};
   const click=(event:MouseEvent)=>{if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;const anchor=event.target instanceof Element?event.target.closest<HTMLAnchorElement>('a[href]'):null;if(!anchor||anchor.download||anchor.target&&anchor.target!=='_self')return;const target=new URL(anchor.href,location.href);if(target.origin===location.origin&&target.pathname===location.pathname&&target.search===location.search&&target.hash&&target.hash!==location.hash&&!guardCourseNavigation(target.hash)){event.preventDefault();event.stopPropagation();}};
   window.addEventListener('beforeunload',unload);document.addEventListener('click',click,true);return()=>{unregister();window.removeEventListener('beforeunload',unload);document.removeEventListener('click',click,true);};
 },[]);
 const key=previewDocumentKey('course',subject),today=dayKey(new Date(),data.targets.timezone),tasks=data.academicTasks.filter(t=>t.subject===subject),exam=data.studyEvents.filter(e=>e.subject===subject&&e.kind==='Exam'&&(zonedTimestamp(e.date,e.startTime,data.targets.timezone)??0)>Date.now()).sort((a,b)=>`${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))[0];
 const load=async()=>{const token=++generation.current;setLoaded(false);setError('');setConflict(false);setNoteEdit(null);setLegacyOpen(false);try{
   if(!subject.trim())throw Error('Select a course from Academics first.');let next:CourseDocument;
   if(demo){next=readPreviewDocument(sessionStorage,key,v=>parseCourseDocument(v,subject))??emptyCourse(subject);}else{if(!account)throw Error('Sign in to load your course.');const r=await fetch('/api/courses?subject='+encodeURIComponent(subject),{cache:'no-store',signal:AbortSignal.timeout(20000)}),v:unknown=await r.json();if(!r.ok)throw Error(courseResponseError(v,'Course could not be loaded.'));const checked=parseCourseDocument(v,subject);if(!checked)throw Error('Unexpected course document.');next=checked;}
   if(token===generation.current){setCourse(next);setNotes(next.notes);setLoaded(true);}
 }catch(e){if(token===generation.current)setError((e as Error).message);}};
 useEffect(()=>{void load();return()=>{generation.current++;};},[]);
 const persist=async(next:CourseDocument)=>{if(!loaded||flight.current||conflict)return false;const token=generation.current;flight.current=true;setSaving(true);setError('');setNotice('');try{
   const checked=parseCourseDocument(next,subject);if(!checked)throw Error('Check the course fields, limits and links.');let result:CourseDocument;let message='Saved';
   if(demo){result={...checked,revision:checked.revision+1};message=writePreviewDocument(sessionStorage,key,result)?'Saved in this preview tab':'Updated preview; browser storage unavailable';}else{const r=await fetch('/api/courses',{method:'POST',signal:AbortSignal.timeout(20000),headers:{...DOCUMENT_WRITE_HEADERS,'X-ADP-Expected-Account':account!.id},body:JSON.stringify(checked)}),v:unknown=await r.json();if(!r.ok){if(r.status===409&&token===generation.current)setConflict(true);throw Error(courseResponseError(v,'Course could not be saved.'));}const parsed=parseCourseDocument(v,subject);if(!parsed)throw Error('Unexpected save response.');result=parsed;}
   if(token!==generation.current)return false;setCourse(result);setNotice(message);window.dispatchEvent(new Event(COURSE_CHANGED_EVENT));return true;
 }catch(e){if(token===generation.current)setError((e as Error).message);return false;}finally{flight.current=false;if(token===generation.current)setSaving(false);}};
 const completed=course.topics.filter(t=>t.done).length,progress=courseProgress(course.topics);const weekMinutes=Math.floor(weeklyCourseGoals([course],data.studySessions.filter(s=>s.subject===subject),monday(today),today).actualSeconds/60);
 const selectTab=(next:string)=>{if(next===tab)return;if(!allowLeave())return;setNotes(course.notes);setNoteEdit(null);setLegacyOpen(false);setTab(next);};
 const logStudy=()=>setManual(true);
 const allStudyHours=(data.studySessions.filter(s=>s.subject===subject).reduce((n,s)=>n+s.seconds,0)/3600).toFixed(1);
 const examDays=exam?Math.max(0,Math.round((Date.parse(exam.date+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/86400000)):null;
 const addTopic=async(e:React.FormEvent)=>{e.preventDefault();if(!topic.trim())return;if(await persist({...course,topics:[...course.topics,{id:uid(),title:topic.trim(),done:false}]}))setTopic('');};
 const addResource=async(e:React.FormEvent)=>{e.preventDefault();const url=resourceUrl.trim(),title=resourceTitle.trim();if(!title||!validResourceUrl(url)){setError('Enter a title and a valid HTTP or HTTPS link.');return;}if(await persist({...course,resources:[...course.resources,{id:uid(),title,url,category:resourceCategory}]})){setResourceTitle('');setResourceUrl('');}};
 return <div className={`${styles.screen} course-detail-screen`} data-note-dirty={dirty||saving?"true":undefined} data-figma-node={({Overview:'10:1076',Topics:'27:2543',Notes:'27:2597',Resources:'27:2640'} as Record<string,string>)[tab]}>
 <header className={styles.header}><div><a href="#academic-courses">‹ Courses</a><strong>ADP One</strong></div><h1>{subject||'Course'}</h1><p>{course.credits!==undefined?`${course.credits} credits · `:''}Course workspace</p></header>
 {!loaded?<section className={styles.card} role={error?'alert':'status'}><p>{error||'Loading course…'}</p>{error&&subject&&<Button onClick={()=>void load()}>Retry</Button>}<a className="v2-linkrow" href="#academic-courses">Back to courses</a></section>:<>
 <div className={styles.tabs}>{['Overview','Topics','Notes','Resources'].map(t=><button key={t} aria-pressed={t===tab} onClick={()=>selectTab(t)}>{t}</button>)}</div>
 <p className={styles.context}>{demo?'DEMO · isolated course workspace':'YOUR COURSE · STUDY PROGRESS'}</p>
 {error&&<p role="alert">{error}{conflict&&<Button secondary disabled={saving} onClick={()=>{if(allowLeave())void load();}}>Discard draft and reload</Button>}</p>}{notice&&<p role="status">{notice}</p>}
 {tab==='Details'&&<section className={styles.card}><h2>Course details</h2><form key={course.revision} onSubmit={e=>{e.preventDefault();const q=new FormData(e.currentTarget),credits=String(q.get('credits')??''),goal=String(q.get('goal')??'');void persist({...course,credits:credits===''?undefined:Number(credits),weeklyGoalMinutes:goal===''?undefined:Number(goal)});}}><Field label="Subject (existing identity)"><input value={subject} readOnly/></Field><Field label="Credits (optional)"><input type="number" name="credits" min="0" max="120" step="0.5" defaultValue={course.credits??''}/></Field><Field label="Weekly study goal (minutes)"><input type="number" name="goal" min="0" max="10080" step="1" defaultValue={course.weeklyGoalMinutes??''}/></Field><Button disabled={saving||conflict}>Save course details</Button></form></section>}
 {tab==='Overview'&&<>
 <section className={styles.card}><div className={styles.progress}><div className={styles.ring} role="progressbar" aria-label="Topic completion" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}><svg viewBox="0 0 86 86" width="86" height="86" aria-hidden="true"><circle cx="43" cy="43" r="35" fill="none" stroke="#304957" strokeWidth="7"/><circle cx="43" cy="43" r="35" fill="none" stroke="#65e1d9" strokeWidth="7" pathLength="100" strokeDasharray={`${progress} 100`} strokeLinecap="round" transform="rotate(-90 43 43)"/></svg><b>{Math.round(progress)}%</b></div><div className={styles.stats}><p>Topics completed&nbsp; {completed} / {course.topics.length}</p><p>Study time&nbsp; {allStudyHours} h</p><p>Tasks completed&nbsp; {tasks.filter(t=>t.completed).length} / {tasks.length}</p></div></div>{course.weeklyGoalMinutes!==undefined&&<p className={styles.muted}>This week: {weekMinutes} / {course.weeklyGoalMinutes} min goal</p>}{!!course.weeklyGoalMinutes&&<progress max={course.weeklyGoalMinutes} value={Math.min(weekMinutes,course.weeklyGoalMinutes)} aria-label="Weekly course goal"/>}</section>
 <button className={`${styles.card} ${styles.exam}`} onClick={()=>setExamEdit(exam??{id:uid(),title:'',subject,date:today,startTime:'09:00',endTime:'10:00',kind:'Exam',repeat:'none',repeatUntil:'',notes:''})}><div className={styles.heading}><h2>Exam countdown</h2><small>{exam?'View exam ›':'Set date ›'}</small></div><p className={styles.muted}>{exam?`${exam.title} · ${exam.date} · ${examDays} ${examDays===1?'day':'days'}`:'Confirmed exam date not set'}</p></button>
 <section className={styles.card}><div className={styles.heading}><h2>Topics</h2><button onClick={()=>selectTab('Topics')}>View all ›</button></div>{course.topics.length?course.topics.slice(0,5).map(t=><div className={styles.topicPreview} key={t.id}><span className={styles.mark}>{t.done?'✓':'○'}</span><span>{t.title}</span><span className={styles.track}><i style={{width:`${topicProgress(t)}%`}}/></span><small>{topicProgress(t)}%</small></div>):<p className={styles.muted}>No topics yet.</p>}</section>
 <section className={styles.card}><div className={styles.heading}><h2>Course tasks</h2><a href="#my-tasks?from=academics">View all ›</a></div>{tasks.length?tasks.map(t=><div className={styles.task} key={t.id}><input type="checkbox" aria-label={`Complete ${t.title}`} checked={t.completed} disabled={busy} onChange={()=>void save('academicTasks',{...t,completed:!t.completed,inProgress:false})}/><button onClick={()=>setEditing(t)}>{t.title}</button><small>{t.priority}</small></div>):<p className={styles.muted}>No course tasks yet.</p>}</section>
 <div className={styles.actions}><button className={styles.primary} onClick={logStudy}>Log study</button><button className={styles.primary} onClick={()=>setEditing({id:uid(),title:'',subject,dueDate:today,priority:'Medium',completed:false,createdAt:Date.now()})}>+ Add task</button></div>
 <div className={styles.secondaryActions}><button disabled={focus.draft.status!=='idle'||focus.pending} onClick={()=>{focus.change({subject});focus.setFull(true);}}>Focus on this course</button><button onClick={()=>selectTab('Details')}>Details</button></div>
 </>}
 {tab==='Topics'&&<><section className={styles.card}><div className={styles.heading}><h2>Topics</h2><small>{completed} / {course.topics.length} complete</small></div>{!course.topics.length&&<p className={styles.muted}>Add your first topic to track completion.</p>}{course.topics.map(t=><div className={styles.detailRow} key={t.id}><label><strong>{t.title}</strong><small>{t.done?'Completed':topicProgress(t)>0?'In progress':'Not started'}</small></label><div className={styles.topicControls}><select aria-label={`Progress for ${t.title}`} value={topicProgress(t)} disabled={saving||conflict} onChange={e=>void persist(setTopicProgress(course,t.id,Number(e.target.value)))}>{Array.from({length:101},(_,i)=><option key={i} value={i}>{i}%</option>)}</select><input type="checkbox" aria-label={`Complete ${t.title}`} checked={t.done} disabled={saving||conflict} onChange={()=>void persist(setTopicProgress(course,t.id,t.done?0:100))}/></div></div>)}</section><button className={styles.primary} onClick={logStudy}>Log study session</button><details className={styles.card}><summary>Add topic</summary><form onSubmit={addTopic}><Field label="New topic"><input name="topic" value={topic} onChange={e=>setTopic(e.target.value)} disabled={saving||conflict} required maxLength={200}/></Field><Button disabled={saving||conflict||!topic.trim()}>Add topic</Button></form></details></>}
 {tab==='Notes'&&<CourseNotes course={course} demo={demo} saving={saving} conflict={conflict} draft={noteEdit} legacyOpen={legacyOpen} legacyText={notes}
  onOpen={n=>{if(allowLeave()){setNotes(course.notes);setLegacyOpen(false);setNoteEdit({...n});}}}
  onNew={()=>{if(allowLeave()){setNotes(course.notes);setLegacyOpen(false);setNoteEdit({id:uid(),title:'',body:''});}}}
  onLegacy={()=>{if(allowLeave()){setNoteEdit(null);setNotes(course.notes);setLegacyOpen(true);}}}
  onDraft={setNoteEdit} onLegacyText={setNotes}
  onClose={()=>{if(allowLeave()){setNotes(course.notes);setNoteEdit(null);setLegacyOpen(false);}}}
  onSaveDraft={()=>{if(!noteEdit)return;void (async()=>{try{const next=upsertCourseNote(course,noteEdit,(course.titledNotes??[]).some(n=>n.id===noteEdit.id)?noteEdit.id:'');if(await persist(next))setNoteEdit(null);}catch(e){setError((e as Error).message);}})();}}
  onSaveLegacy={()=>{void (async()=>{if(await persist({...course,notes}))setLegacyOpen(false);})();}}/>}
 {tab==='Resources'&&<><section className={styles.card}><div className={styles.heading}><h2>Course resources</h2></div>{RESOURCE_CATEGORIES.map(category=>{const rows=course.resources.filter(r=>(r.category??'Other')===category);return <div key={category}><button className={styles.detailRow} aria-expanded={resourceOpen===category} onClick={()=>{setResourceOpen(resourceOpen===category?null:category);setResourceCategory(category);}}><span><strong>{category}</strong><small>{rows.length?`${rows.length} ${rows.length===1?'link':'links'}`:category==='Past exams'?'Add exam papers':category==='Lab material'?'Add relevant files':'Add a file or link'}</small></span><b>{resourceOpen===category?'⌄':'›'}</b></button>{resourceOpen===category&&<div className={styles.resourcePanel}>{rows.map(r=><a key={r.id} className="v2-linkrow" href={r.url} target="_blank" rel="noopener noreferrer">{r.title} ›</a>)}<form onSubmit={addResource}><Field label="Resource title"><input required name="title" maxLength={200} value={resourceTitle} disabled={saving||conflict} onChange={e=>setResourceTitle(e.target.value)}/></Field><Field label="Category"><select value={resourceCategory} onChange={e=>{const c=e.target.value as ResourceCategory;setResourceCategory(c);setResourceOpen(c);}}>{RESOURCE_CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></Field><Field label="URL"><input required type="url" name="url" maxLength={2048} value={resourceUrl} disabled={saving||conflict} onChange={e=>setResourceUrl(e.target.value)}/></Field><Button disabled={saving||conflict||!resourceTitle.trim()||!resourceUrl.trim()}>Add resource</Button></form></div>}</div>;})}</section><section className={styles.card}>{account?<CourseFiles key={JSON.stringify([account.id,subject])} owner={account.id} subject={subject}/>:<p className={styles.muted}>Sign in to access private course files. Preview links remain in this tab.</p>}</section></>}
 {editing&&<TaskEditor task={editing} close={()=>setEditing(null)}/>}
 {examEdit&&<CalendarEventEditor event={examEdit} close={()=>setExamEdit(null)}/>}
 {manual&&<ManualSession initialSubject={subject} close={()=>setManual(false)}/>}
 </>}</div>;
}
