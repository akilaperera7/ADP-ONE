'use client';
import {useEffect,useLayoutEffect,useState} from 'react';
import {ChevronRight,FolderKanban,Plus} from 'lucide-react';
import {registerCourseNavigationGuard} from '@/lib/fitness/course-navigation';
import {projectSchema,type Project} from '@/lib/fitness/project-document';
import {useFitness} from './store';
const uid=()=>crypto.randomUUID();
const lanes={todo:'To do',in_progress:'In progress',done:'Done'} as const;
export default function Projects(){
 const {account,data}=useFitness(),owner=account?.id;
 const [projects,setProjects]=useState<Project[]>([]),[draft,setDraft]=useState<Project|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false);
 const [loading,setLoading]=useState(true),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  if(!owner)return;
  const abort=new AbortController();
  setLoading(true);
  setMessage('');
  void (async()=>{
   try{
    const response=await fetch('/api/projects',{headers:{'X-ADP-Expected-Account':owner},signal:abort.signal,cache:'no-store'});
    if(!response.ok)throw Error();
    const rows=projectSchema.array().parse(((await response.json()) as {projects:unknown}).projects);
    if(!abort.signal.aborted)setProjects(rows);
   }catch{
    if(!abort.signal.aborted)setMessage('Could not load projects.');
   }finally{
    if(!abort.signal.aborted)setLoading(false);
   }
  })();
  return ()=>abort.abort();
 },[owner,attempt]);
 // The editor shares the shell's navigation guard with course notes.
 useLayoutEffect(()=>{
  if(!dirty&&!busy)return;
  const unregister=registerCourseNavigationGuard(window.location.hash,
   ()=>!busy&&window.confirm('Discard unsaved project edits?'));
  const unload=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
  window.addEventListener('beforeunload',unload);
  return ()=>{unregister();window.removeEventListener('beforeunload',unload);};
 },[dirty,busy]);
 function open(p:Project|null){setDraft(p);setDirty(false);setMessage('');}
 function edit(changes:Partial<Project>){if(draft){if(!message.includes('Project changed'))setMessage('');setDraft({...draft,...changes});setDirty(true);}}
 async function save(){if(!draft||busy)return;
  const parsed=projectSchema.safeParse(draft);
  if(!parsed.success){
   setMessage('Check the title, dates and links. Every card, milestone and link needs a title.');
   return;
  }
  setMessage('');setBusy(true);try{const r=await fetch('/api/projects',{method:'POST',headers:{'Content-Type':'application/json','X-ADP-Expected-Account':owner!},body:JSON.stringify({action:'save',expectedOwner:owner,value:draft})});if(!r.ok)throw Error(((await r.json()) as {error:string}).error);const value=projectSchema.parse(await r.json());if(value.id!==draft.id||value.revision!==draft.revision+1)throw Error('Save could not be verified. Your draft is still here.');
  setProjects(p=>[...p.filter(v=>v.id!==value.id),value]);open(value);setMessage('Project saved.');}catch(e){setMessage(e instanceof Error?e.message:'Retry save.');}finally{setBusy(false);}}
 if(!owner)return <section className="one-panel"><h1>Projects</h1><p>Sign in to manage your projects.</p></section>;
 if(!draft)return <section className="projects-index">
  <header><h1>Projects</h1>
   <button data-pill="teal" disabled={loading} onClick={()=>open({id:uid(),title:'',description:'',status:'planned',revision:0,dueDate:null,cards:[],milestones:[],links:[]})}>
    <Plus size={16}/>New project
   </button>
  </header>
  {loading?<p role="status">Loading projects…</p>:message?
   <p role="alert">{message} <button data-pill="slate" onClick={()=>setAttempt(n=>n+1)}>Retry</button></p>:
   !projects.length?<p>Add your first project to organize milestones, tasks and links.</p>:
   <div className="project-list">{projects.map(p=>
    <button key={p.id} onClick={()=>open(p)}>
     <span><FolderKanban size={18}/>{p.status}<ChevronRight size={16}/></span>
     <strong>{p.title}</strong>
     {p.dueDate&&<time dateTime={p.dueDate}>Due {new Date(p.dueDate+'T12:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})}</time>}
     <small>{p.cards.length?p.cards.filter(c=>c.status==='done').length+' of '+p.cards.length+' cards done':'No cards'} · {p.milestones.filter(m=>m.done).length} of {p.milestones.length} milestones</small>
    </button>
   )}</div>}
   <a href="#academics">‹ Academics</a>
 </section>;
 return <section className="one-panel project-editor">
  <div className="project-head">
   <button disabled={busy} onClick={()=>{if(!dirty||confirm('Discard unsaved project edits?'))open(null);}}>‹ Projects</button>
   <h1>{draft.title||'New project'}</h1>
   <button data-pill="teal" disabled={busy||!draft.title.trim()} onClick={()=>void save()}>{busy?'Saving…':'Save project'}</button>
   {message&&<p role="status">{message}</p>}
  </div>
  <fieldset disabled={busy}>
   <div className="project-fields">
    <label>Project title<input value={draft.title} maxLength={200} onChange={e=>edit({title:e.target.value})}/></label>
    <label>Description<textarea value={draft.description} maxLength={10000} onChange={e=>edit({description:e.target.value})}/></label>
    <label>Status<select value={draft.status} onChange={e=>edit({status:e.target.value as Project['status']})}>{['planned','active','completed','archived'].map(v=><option key={v}>{v}</option>)}</select></label>
    <label>Due date<input type="date" value={draft.dueDate??''} onChange={e=>edit({dueDate:e.target.value||null})}/></label>
   </div>
  <h2>Milestones</h2>{draft.milestones.map((m,i)=><div className="project-item project-milestone" key={m.id}><label><input type="checkbox" checked={m.done} onChange={e=>edit({milestones:draft.milestones.map(x=>x.id===m.id?{...x,done:e.target.checked}:x)})}/>Complete</label><input aria-label={'Milestone '+(i+1)} value={m.title} onChange={e=>edit({milestones:draft.milestones.map(x=>x.id===m.id?{...x,title:e.target.value}:x)})}/><input aria-label="Milestone due date" type="date" value={m.dueDate??''} onChange={e=>edit({milestones:draft.milestones.map(x=>x.id===m.id?{...x,dueDate:e.target.value||null}:x)})}/><button onClick={()=>edit({milestones:draft.milestones.filter(x=>x.id!==m.id)})}>Remove milestone</button></div>)}<button onClick={()=>edit({milestones:[...draft.milestones,{id:uid(),title:'',done:false,position:draft.milestones.length,dueDate:null}]})}>Add milestone</button>
 <h2>Kanban board</h2><div className="project-board">{(Object.keys(lanes) as (keyof typeof lanes)[]).map(lane=><section className="project-lane" key={lane}><h3>{lanes[lane]} <small>{draft.cards.filter(c=>c.status===lane).length}</small></h3>{draft.cards.filter(c=>c.status===lane).map(c=><div className="project-item" key={c.id}><input placeholder="Card title" maxLength={200} aria-label="Card title" value={c.title} onChange={e=>edit({cards:draft.cards.map(x=>x.id===c.id?{...x,title:e.target.value}:x)})}/><textarea placeholder="Notes" maxLength={10000} aria-label="Card notes" value={c.notes} onChange={e=>edit({cards:draft.cards.map(x=>x.id===c.id?{...x,notes:e.target.value}:x)})}/><input type="date" aria-label="Card due date" value={c.dueDate??''} onChange={e=>edit({cards:draft.cards.map(x=>x.id===c.id?{...x,dueDate:e.target.value||null}:x)})}/><select aria-label="Linked academic task" value={c.taskId??''} onChange={e=>edit({cards:draft.cards.map(x=>x.id===c.id?{...x,taskId:e.target.value||null}:x)})}><option value="">No linked task</option>{data.academicTasks.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select><select aria-label="Move card" value={lane} onChange={e=>edit({cards:draft.cards.map(x=>x.id===c.id?{...x,status:e.target.value as keyof typeof lanes}:x)})}>{Object.entries(lanes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><button onClick={()=>edit({cards:draft.cards.filter(x=>x.id!==c.id)})}>Remove card</button></div>)}<button onClick={()=>edit({cards:[...draft.cards,{id:uid(),title:'',notes:'',status:lane,position:draft.cards.length,dueDate:null,taskId:null}]})}>Add card to {lanes[lane]}</button></section>)}</div><h2>Links</h2>{draft.links.map(link=><div className="project-item project-link" key={link.id}><input aria-label="Link title" value={link.title} onChange={e=>edit({links:draft.links.map(x=>x.id===link.id?{...x,title:e.target.value}:x)})}/><input type="url" aria-label="Link URL" value={link.url} onChange={e=>edit({links:draft.links.map(x=>x.id===link.id?{...x,url:e.target.value}:x)})}/>{/^https?:\/\//i.test(link.url)&&<a href={link.url} target="_blank" rel="noreferrer">Open link</a>}<button onClick={()=>edit({links:draft.links.filter(x=>x.id!==link.id)})}>Remove link</button></div>)}<button onClick={()=>edit({links:[...draft.links,{id:uid(),title:'',url:''}]})}>Add link</button></fieldset>
 {message.includes('Project changed')&&<button onClick={async()=>{if(!confirm('Replace this draft with the saved project?'))return;try{const r=await fetch('/api/projects?id='+draft.id,{headers:{'X-ADP-Expected-Account':owner},cache:'no-store'});if(r.ok)open(projectSchema.parse(await r.json()));else setMessage('Could not reload project.');}catch{setMessage('Could not reload project.');}}}>Reload saved project</button>}</section>;
}
