'use client';
import React,{useEffect,useState} from 'react';
import styles from './training-relay.module.css';
import {Check,Plus,Timer,MoreHorizontal,ArrowLeft,Trash2,ChevronDown} from 'lucide-react';
import {useFitness} from './store';
import {useWorkoutSession} from './workout-state';
import {Panel,Button,IconButton,Modal,Field,NumberField,Pick} from './common';
import {SetRecord,Workout,WorkoutExercise,completeSets,workoutVolume,previousExercise,uid,formatNumber} from '@/lib/fitness/model';
import {SetField,setRules,sameWorkout} from '@/lib/fitness/workout-session';
import {parseNumeric} from '@/lib/fitness/numeric';
import {toast} from 'sonner';
export const workoutReps=(w:Workout)=>w.exercises.reduce((n,e)=>n+e.sets.filter(s=>s.completed).reduce((a,s)=>a+s.reps,0),0);
const clock=(s:number)=>{
 const fields=s>=3600?[Math.floor(s/3600),Math.floor(s/60)%60,s%60]:[Math.floor(s/60),s%60];
 return fields.map(field=>String(field).padStart(2,'0')).join(':');
};
export function WorkoutTotals({workout}:{workout:Workout}){return <div className="training-totals"><div><b>{clock(Math.max(0,Math.floor(((workout.finishedAt??Date.now())-workout.startedAt)/1000)))}</b><small>duration</small></div><div><b>{completeSets(workout)}</b><small>completed sets</small></div><div><b>{workoutReps(workout)}</b><small>total reps</small></div><div><b>{formatNumber(workoutVolume(workout),2)}</b><small>kg volume</small></div>{(workout.cardioMinutes??0)>0&&<div><b>{workout.cardioCompleted?workout.cardioMinutes:0} min</b><small>treadmill · {workout.cardioCompleted?"completed":"not completed"}</small></div>}</div>;}
export default function WorkoutView({go}:{go:(p:string)=>void}){
 const fitness=useFitness(),{data,demo,remove,busy,refresh}=fitness;
 const session=useWorkoutSession();
 const draft=session?.value?.workout;
 const [now,setNow]=useState(Date.now());
 const [menu,setMenu]=useState(false),[effort,setEffort]=useState(false);
 const [exerciseMenu,setExerciseMenu]=useState<string|null>(null),[confirm,setConfirm]=useState<'finish'|'discard'|null>(null);
 const [review,setReview]=useState(false),[finishing,setFinishing]=useState(false);
 const [addId,setAddId]=useState(data.exercises[0]?.id??'');
 useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(id);},[]);
 useEffect(()=>{const end=session?.value?.restEnd;if(end&&session?.value?.workout.status==='active'&&!session.conflict&&now>=end){session.rest(null);toast('Rest complete. Ready for your next set.');}},[now,session]);
 if(!session||!draft)return <Panel><h2>Opening your workout…</h2><Button secondary onClick={()=>go('training')}>Back to training</Button></Panel>;
 const done=completeSets(draft),total=draft.exercises.reduce((n,e)=>n+e.sets.length,0);
 const rest=Math.max(0,Math.ceil(((session.value?.restEnd??now)-now)/1000));
 const invalid=session.invalid(),locked=session.conflict||draft.status==='completed';
 // A restored invalid optional value must remain visible even when the effort toggle resets.
 const invalidEffort=draft.exercises.some(e=>e.sets.some(s=>(['rpe','rir'] as SetField[]).some(field=>!!parseNumeric(session.text(s,field),setRules(field)).error)));
 const remote=data.workouts.find(w=>w.id===draft.id);
 const saved=!session.value?.dirty&&!session.value?.pending&&!session.error&&!!remote&&remote.revision===draft.revision&&sameWorkout(remote,draft);
 const status=session.conflict?'Needs review':session.storageError?'Device backup unavailable':invalid?'Check highlighted fields':session.saving?'Saving…':!fitness.online?'On device · waiting for connection':session.error?'On device · save pending':!saved?'On device · saving shortly':demo?'Preview only':'All changes saved';
 function updateExercise(id:string,change:(e:WorkoutExercise)=>WorkoutExercise){session!.change(w=>({...w,exercises:w.exercises.map(e=>e.id===id?change(e):e)}));}
 function toggle(exercise:WorkoutExercise,set:SetRecord){
   if(!set.completed&&(['weight','reps','rpe','rir'] as SetField[]).some(f=>parseNumeric(session!.text(set,f),setRules(f)).error)){toast.error('Enter a valid weight and whole number of reps before completing this set.');return;}
   updateExercise(exercise.id,e=>({...e,sets:e.sets.map(s=>s.id===set.id?{...s,completed:!s.completed}:s)}));
   if(!set.completed){const anchor=Date.now();setNow(anchor);session!.rest(exercise.rest?anchor+exercise.rest*1000:null);}
 }
 function input(set:SetRecord,field:SetField,label:string){const raw=session!.text(set,field),p=parseNumeric(raw,setRules(field));return <input type="text" inputMode={field==='reps'?'numeric':'decimal'} autoComplete="off" spellCheck={false} maxLength={30} aria-label={label} aria-invalid={!!p.error} title={p.error||undefined} disabled={locked} className="training-set-input" value={raw} placeholder={field==='rpe'||field==='rir'?'—':undefined} onChange={e=>session!.edit(set.id,field,e.target.value)} onFocus={e=>e.target.select()}/>;}
 async function finish(){if(invalid){toast.error('Correct the highlighted fields first.');setConfirm(null);return;}setFinishing(true);try{await session!.finish();}finally{setFinishing(false);setConfirm(null);}}
 const nextExercise=draft.exercises.find(e=>e.sets.some(s=>!s.completed));
 const nextSet=nextExercise?.sets.find(s=>!s.completed);
 const nextName=data.exercises.find(e=>e.id===nextExercise?.exerciseId)?.name??'Exercise';
 const editing=draft.exercises.find(e=>e.id===exerciseMenu);
 if(draft.status==='completed'&&saved)return <div className={`workout-complete ${styles.completion}`} data-figma-node="20:1839"><header><h1>Workout complete</h1><p>Session review</p></header><Panel><div className="completion-mark"><Check size={32}/></div><p className="eyebrow">SESSION SUMMARY</p><h2>Great work</h2><p className="workout-completed-name">{draft.name}</p><p className="muted">{demo?'Completed in this preview tab.':'Your workout is saved to your account.'}</p><WorkoutTotals workout={draft}/><p className="method-note">Volume = completed weight × repetitions. Unfinished sets are excluded.</p></Panel>{draft.exercises.some(e=>e.notes.trim())&&<Panel className="workout-review-notes"><h2>Session notes</h2>{draft.exercises.filter(e=>e.notes.trim()).map(e=><div key={e.id}><strong>{data.exercises.find(x=>x.id===e.exerciseId)?.name??'Exercise'}</strong><p>{e.notes}</p></div>)}</Panel>}<Button className="workout-return" onClick={()=>{session.clear();go('training');}}>Return to training</Button><Button secondary onClick={()=>{session.clear();go('training-history');}}>View workout history</Button><Button secondary onClick={()=>{session.clear();go('progress');}}>View progression</Button></div>;
 return <div className={`training-workout ${styles.active}`} data-figma-node="7:967">
   <div className="workout-title"><div><button className="workout-back" onClick={()=>go('training')}><ArrowLeft size={15}/>Training</button><h1>Workout session</h1><p className={styles.subtitle}>{draft.name}</p></div><IconButton label="Workout options" onClick={()=>setMenu(true)}><MoreHorizontal size={22}/></IconButton></div>
   <div className="workout-toolbar"><div><span className="workout-clock" role="timer" aria-label="Workout duration"><Timer size={15}/>{clock(Math.max(0,Math.floor(((draft.finishedAt??now)-draft.startedAt)/1000)))}</span><span>{done}/{total} sets · {formatNumber(workoutVolume(draft),1)} kg</span></div>{nextExercise&&!locked?<button className={styles.nextExercise} onClick={()=>{
     const row=document.getElementById('exercise-'+nextExercise.id)?.querySelector<HTMLElement>('[data-next] input');
     row?.focus({preventScroll:true});row?.scrollIntoView({block:'center'});
   }}>Next set ↓</button>:<Button small disabled={finishing||session.conflict||!done} onClick={()=>draft.status==='completed'?void finish():setConfirm('finish')}>{finishing?'Saving…':draft.status==='completed'?'Retry finish':'Finish'}</Button>}</div>
   {nextExercise&&!locked&&<div className={styles.setProgress}>
     <span aria-hidden><i style={{width:100*done/total+'%'}}/></span>
     <p>Next · {nextName} · Set {nextExercise.sets.findIndex(s=>!s.completed)+1}</p>
   </div>}
   <div className={`workout-save-state ${session.error||invalid||session.storageError?'needs-attention':''}`} role="status"><span>{status}</span>{session.error&&!session.conflict&&<button onClick={()=>void session.flush()}>Retry save</button>}{session.conflict&&<button onClick={async()=>{await refresh();setReview(true);}}>Review saved version</button>}</div>
   {session.storageError&&<p className="form-error">This browser cannot keep a local backup. Stay on this page until “All changes saved” appears.</p>}
   {session.error&&<p className="method-note">{session.error}</p>}
   {draft.status==='completed'&&!saved&&<p className="notice">Finish unconfirmed. Reopen this workout to retry with the same finish time.</p>}
   <div className="training-exercises">{draft.exercises.map((exercise,ei)=>{
    const info=data.exercises.find(e=>e.id===exercise.exerciseId),prev=previousExercise(data,exercise.exerciseId,draft.id);
    const planned=data.routines.find(r=>r.id===draft.templateId)?.exercises.find(e=>e.exerciseId===exercise.exerciseId);
    const completed=exercise.sets.filter(s=>s.completed).length;
    return <section className="training-exercise-card" key={exercise.id} id={`exercise-${exercise.id}`} aria-label={info?.name}>
     <div className="training-exercise-head"><span className="training-exercise-number">{completed===exercise.sets.length?<Check size={17}/>:String(ei+1).padStart(2,'0')}</span><div><h2>{info?.name??'Exercise'}</h2><p>{info?.equipment} · {completed}/{exercise.sets.length} sets</p></div><IconButton label={`Options for ${info?.name}`} disabled={locked} onClick={()=>setExerciseMenu(exercise.id)}><MoreHorizontal size={20}/></IconButton></div>
     <div className="training-exercise-context"><button disabled={locked} onClick={()=>setExerciseMenu(exercise.id)}><Timer size={13}/>{exercise.rest?`${clock(exercise.rest)} rest`:'Rest timer off'}</button>{planned&&<span>Plan: {planned.sets} × {planned.notes.match(/^Target: ([^\n]+)/)?.[1]||planned.reps}</span>}</div>
     {exercise.notes&&<details className="training-cues"><summary>Exercise notes <ChevronDown size={13}/></summary><p>{exercise.notes}</p></details>}
     <div className="training-set-head" aria-hidden="true"><span>Set</span><span>Previous</span><span>kg</span><span>Reps</span><span>Done</span></div>
     {exercise.sets.map((s,si)=><React.Fragment key={s.id}><div data-next={nextSet?.id===s.id&&!locked||undefined} className={`training-set-row ${s.completed?'is-done':''}`}><span className="training-set-number">{si+1}</span><span className="training-previous">{prev?.sets[si]?`${prev.sets[si].weight} × ${prev.sets[si].reps}`:'—'}</span>{input(s,'weight',`${info?.name}, set ${si+1}, weight kg`)}{input(s,'reps',`${info?.name}, set ${si+1}, reps`)}<button role="checkbox" aria-checked={s.completed} aria-label={`${info?.name}, set ${si+1}, complete`} disabled={locked} className="training-check" onClick={()=>toggle(exercise,s)}><Check size={20}/></button></div>{(effort||invalidEffort)&&<div className="training-effort"><label>RPE {input(s,'rpe',`${info?.name}, set ${si+1}, RPE`)}</label><label>RIR {input(s,'rir',`${info?.name}, set ${si+1}, RIR`)}</label></div>}</React.Fragment>)}
     <button className="training-add-set" disabled={locked||exercise.sets.length>=30} onClick={()=>updateExercise(exercise.id,e=>({...e,sets:[...e.sets,{...e.sets.at(-1)!,id:uid(),rpe:null,rir:null,completed:false}]}))}><Plus size={16}/>Add set</button>
    </section>;
   })}{(draft.cardioMinutes??0)>0&&<section className="training-exercise-card cardio-session" aria-label="Treadmill cardio"><div className="training-exercise-head"><span className="training-exercise-number"><Timer size={19}/></span><div><h2>Treadmill cardio</h2><p>{draft.cardioMinutes} minutes · After strength training</p></div><button role="checkbox" aria-checked={!!draft.cardioCompleted} aria-label="Treadmill cardio complete" className="training-check" disabled={locked} onClick={()=>session.change(w=>({...w,cardioCompleted:!w.cardioCompleted}))}><Check size={20}/></button></div><p className="method-note">{draft.cardioCompleted?'Cardio completed.':'Mark complete after your treadmill session.'}</p></section>}</div>
   <Button className={styles.finishAction} disabled={finishing||session.conflict||!done} onClick={()=>draft.status==='completed'?void finish():setConfirm('finish')}>{draft.status==='completed'?'Retry workout completion':'Finish workout'}</Button>
   {rest>0&&!locked&&<div className="training-rest" aria-label="Rest timer"><div><small>REST</small><strong>{clock(rest)}</strong></div><button aria-label="Subtract 15 seconds of rest" onClick={()=>session.rest(Math.max(Date.now(),(session.value?.restEnd??Date.now())-15000))}>−15s</button><button aria-label="Add 15 seconds of rest" onClick={()=>session.rest((session.value?.restEnd??Date.now())+15000)}>+15s</button><button className="rest-skip" onClick={()=>session.rest(null)}>Skip</button></div>}
   <Modal open={menu} onClose={()=>setMenu(false)} title="Workout options" description="Changes here apply to this session. Edit your saved routine in Training settings.">
    <label className="workout-option"><input type="checkbox" checked={effort} onChange={e=>setEffort(e.target.checked)}/>Show optional RPE and RIR</label>
    <Field label="Jump to exercise"><select defaultValue="" onChange={e=>{setMenu(false);document.getElementById(`exercise-${e.target.value}`)?.scrollIntoView({behavior:'instant',block:'start'});}}><option value="" disabled>Choose an exercise</option>{draft.exercises.map(e=><option key={e.id} value={e.id}>{data.exercises.find(x=>x.id===e.exerciseId)?.name}</option>)}</select></Field>
    <Field label="Add an exercise"><Pick label="Exercise to add to workout" value={addId} onChange={setAddId} options={data.exercises.map(e=>({value:e.id,label:e.name}))}/></Field><Button secondary disabled={locked||!addId||draft.exercises.length>=30} onClick={()=>{const prev=previousExercise(data,addId,draft.id);session.change(w=>({...w,exercises:[...w.exercises,{id:uid(),exerciseId:addId,rest:90,notes:'',sets:[{id:uid(),weight:prev?.sets[0]?.weight??0,reps:prev?.sets[0]?.reps??10,rpe:null,rir:null,completed:false}]}]}));setMenu(false);}}><Plus size={16}/>Add exercise</Button>
    <button className="danger-text" disabled={session.saving||busy||locked||draft.revision===0} onClick={()=>{setMenu(false);setConfirm('discard');}}><Trash2 size={15}/>Discard this session</button>{draft.revision===0&&<p className="method-note">Confirm the initial save before discarding this workout.</p>}
   </Modal>
   <Modal open={!!editing} onClose={()=>setExerciseMenu(null)} title="Adjust exercise" description="Applies only to this workout. Your saved plan stays the same.">{editing&&<ExerciseOptions key={editing.id} exercise={editing} update={fn=>updateExercise(editing.id,fn)} close={()=>setExerciseMenu(null)}/>}</Modal>
   <Modal open={!!confirm} onClose={()=>setConfirm(null)} title={confirm==='finish'?'Finish workout?':'Discard this session?'} description={confirm==='finish'?`${done} completed sets will count. ${total-done} unfinished sets will stay excluded.`:'This deletes only this workout and its sets. Your routine and other history stay saved.'}>
    {confirm==='finish'&&<WorkoutTotals workout={draft}/>}<div className="form-actions"><Button secondary onClick={()=>setConfirm(null)}>Keep training</Button><Button disabled={finishing||session.saving||busy} onClick={async()=>{if(confirm==='finish')await finish();else if(await remove('workouts',draft.id)){session.clear();setConfirm(null);go('training');}}}>{confirm==='finish'?'Finish and save':'Discard session'}</Button></div>
   </Modal>
   <Modal open={review} onClose={()=>setReview(false)} title="Review workout copies" description="Your device edits have been kept. Nothing is overwritten automatically."><p>On this device</p><WorkoutTotals workout={draft}/>{remote?<><p>Saved in your account</p><WorkoutTotals workout={remote}/></>:<p>No saved workout was found.</p>}<details><summary>Review device set values</summary>{draft.exercises.map(e=><div key={e.id}><b>{data.exercises.find(x=>x.id===e.exerciseId)?.name}</b><p>{e.sets.map((s,i)=>`${i+1}: ${session.text(s,'weight')} kg × ${session.text(s,'reps')}${s.completed?' ✓':''}`).join(' / ')}</p></div>)}</details><Button secondary onClick={()=>setReview(false)}>Keep device copy</Button>{!remote&&<Button onClick={()=>{if(confirmBackup(session.value,fitness.demo)){session.clear();setReview(false);go('training');}}}>Keep backup and return to Training</Button>}{remote&&<Button onClick={()=>{if(confirmBackup(session.value,fitness.demo)){session.open(remote);setReview(false);}}}>Use saved version · keep device backup</Button>}</Modal>
 </div>;
 function confirmBackup(value:unknown,isDemo:boolean){try{(isDemo?sessionStorage:localStorage).setItem(`adp-workout-recovery:${fitness.account?.id??'preview'}:${draft!.id}:${Date.now()}`,JSON.stringify(value));return true;}catch{toast.error('Cannot keep a backup. Your device copy has not been replaced.');return false;}}
}
function ExerciseOptions({exercise,update,close}:{exercise:WorkoutExercise;update:(fn:(e:WorkoutExercise)=>WorkoutExercise)=>void;close:()=>void}){
 const {data}=useFitness();const [rest,setRest]=useState<number|null>(exercise.rest),[replacement,setReplacement]=useState(exercise.exerciseId),[notes,setNotes]=useState(exercise.notes);
 const completed=exercise.sets.some(s=>s.completed);
 return <form onSubmit={e=>{e.preventDefault();if(rest===null)return;const previous=previousExercise(data,replacement);update(old=>({...old,rest,notes,...(replacement!==old.exerciseId?{exerciseId:replacement,sets:old.sets.map((s,i)=>({...s,id:uid(),weight:previous?.sets[i]?.weight??previous?.sets.at(-1)?.weight??0,reps:previous?.sets[i]?.reps??previous?.sets.at(-1)?.reps??10,rpe:null,rir:null}))}:{} )}));close();}}><NumberField label="Rest seconds (0 turns it off)" value={rest} min={0} max={900} step={1} onChange={setRest}/><Field label="Exercise"><select aria-label="Replacement exercise" value={replacement} disabled={completed} onChange={e=>setReplacement(e.target.value)}>{data.exercises.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></Field>{completed?<p className="method-note">Completed sets keep their exercise. Add another exercise from Workout options if needed.</p>:replacement!==exercise.exerciseId&&<p className="method-note">Previous completed values are prefilled where available. Check your working weight before completing a set.</p>}<Field label="Session notes"><textarea maxLength={500} value={notes} onChange={e=>setNotes(e.target.value)}/></Field>{exercise.sets.length>1&&!exercise.sets.at(-1)?.completed&&<Button secondary type="button" onClick={()=>update(e=>({...e,sets:e.sets.slice(0,-1)}))}>Remove last unfinished set</Button>}<Button type="submit">Apply to this workout</Button></form>;
}
