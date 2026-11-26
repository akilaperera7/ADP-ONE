'use client';
import React,{useEffect,useState} from 'react';
import {BookOpen,Check,Droplets,Dumbbell,Sun} from 'lucide-react';
import {HABITS,habitLogId,habitProgress,habitStreak,shiftDay,type HabitDefinition} from '@/lib/fitness/model';
import {habitConsistency} from '@/lib/fitness/daily-analytics';
import {useFitness} from './store';
import {AddHabit} from './custom-habit';
import styles from './daily-views.module.css';

const accents=['#65d7bc','#bca2ff','#e5af70','#65c9ed'];
const surfaces=['#153a34','#2a2142','#433021','#193347'];
const iconFor=(habit:HabitDefinition)=>habit.id==='steps'||habit.id==='pushups'||habit.id==='pullups'?Dumbbell:/water|hydrat/i.test(habit.label)?Droplets:habit.id.startsWith('custom-')?BookOpen:Sun;
const weekday=(date:string)=>new Date(date+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',timeZone:'UTC'});
export default function DailyHabitDetails({today,initialHabit}:{today:string;initialHabit:string}){
 const {data}=useFitness();
 const active=HABITS.concat(data.customHabits).filter(h=>!h.startDate||h.startDate<=today);
 const [page,setPage]=useState(()=>Math.max(0,Math.floor(active.findIndex(h=>h.id===initialHabit)/4)));const pages=Math.max(1,Math.ceil(active.length/4)),current=Math.min(page,pages-1);
 useEffect(()=>{window.scrollTo({top:0,behavior:'instant'});},[initialHabit]);
 const days=Array.from({length:7},(_,i)=>{const date=shiftDay(today,i-6);return {date,...habitProgress(data.habitLogs,date,data.customHabits)};});
 return <div className={styles.details} data-daily-view="habit-details">
  <header className={styles.detailsHead}><h1>Habit details</h1><p>Track your personal consistency</p></header>
  <p className={styles.context}>LAST 35 DAYS · {today}</p>
  <div className={styles.habitGrid}>{active.slice(current*4,current*4+4).map((habit,i)=><HabitCard key={`${today}:${habit.id}`} habit={habit} today={today} index={i}/>)}</div>
  <section className={styles.trend}><header><h2>Completion trend</h2><small>Last 7 days</small></header><div className={styles.bars} role="img" aria-label={days.map(d=>`${d.date}: ${d.logged?`${d.completed} of ${d.total} complete`:'Not logged'}`).join('; ')}>{days.map(d=><div key={d.date} data-history={d.logged?'recorded':'missing'} title={`${d.date}: ${d.logged?`${d.completed}/${d.total} complete`:'Not logged'}`}><span className={styles.barTrack}><i style={{height:`${d.logged?d.percent:0}%`}}/>{d.logged&&d.percent===0&&<b className={styles.zeroMark}/>}</span><small>{weekday(d.date).slice(0,1)}</small></div>)}</div>{!days.some(d=>d.logged)&&<p className={styles.context}>No habit history in the last 7 days.</p>}</section>
  <AddHabit/>
  {pages>1&&<nav className={styles.pages} aria-label="Habit detail pages"><button disabled={!current} onClick={()=>setPage(current-1)}>‹ Previous</button><span aria-live="polite">{current+1} / {pages}</span><button disabled={current>=pages-1} onClick={()=>setPage(current+1)}>Next ›</button></nav>}
  <details className={styles.explanation}><summary>How consistency is calculated</summary><p>Each tile is one day, oldest to newest. Bright means target reached; medium means partial; a short dash means zero recorded; muted means not logged; outlined means the habit did not yet exist. Percentages use all active days, excluding dates before creation. No recorded history is shown as —.</p></details>
 </div>;
}
function HabitCard({habit,today,index}:{habit:HabitDefinition;today:string;index:number}){
 const {data,save,busy,ready}=useFitness();const consistency=habitConsistency(data.habitLogs,habit,today,35,data.customHabits),log=consistency.series.at(-1),done=log?.completed===true;
 const numeric=habit.id==='steps'||habit.id.startsWith('custom-')&&habit.target>1;
 const [editing,setEditing]=useState(false),[draft,setDraft]=useState(''),[error,setError]=useState('');
 const Icon=iconFor(habit);const valid=/^\d+$/.test(draft.trim())&&Number(draft)<=100000;
 async function record(value:number){if(busy||!ready)return;setError('');if(await save('habitLogs',{id:habitLogId(today,habit.id),date:today,habitId:habit.id,value})){setEditing(false);}else setError('Could not save. Retry.');}
 return <section className={styles.habitCard} data-habit={habit.id} style={{'--habit-accent':accents[index%4],'--habit-surface':surfaces[index%4]} as React.CSSProperties}>
 <h2><Icon size={16} aria-hidden="true"/>{habit.label}</h2>
 <div className={styles.heatmap} role="img" aria-label={`${habit.label}: ${consistency.completed} of ${consistency.active} active days completed, ${consistency.logged} logged`}>
 {consistency.series.map(p=>{const state=!p.active?'inactive':p.completed?'complete':p.value===null?'missing':p.value>0?'partial':'zero';return <span key={p.date} data-day={p.date} data-state={state} title={`${p.date}: ${state==='inactive'?'Not active':state==='missing'?'Not logged':`${p.value}/${p.target}`}`}/>;})}</div>
 <div className={styles.cardStats}><b>{habitStreak(data.habitLogs,habit.id,today,data.customHabits)}-day streak</b><span title={`${consistency.completed}/${consistency.active} active days`}>{consistency.logged?`${consistency.percent}%`:'—'}</span></div>
 {editing?<form className={styles.valueForm} onSubmit={e=>{e.preventDefault();if(valid)void record(Number(draft));}}><label>Value ({habit.unit})<input autoFocus type="number" inputMode="numeric" min={0} max={100000} step={1} required value={draft} onChange={e=>setDraft(e.target.value)} /></label><div><button type="button" disabled={busy} onClick={()=>{setEditing(false);setError('');}}>Cancel</button><button disabled={busy||!valid} type="submit">Save</button></div></form>:<button className={styles.complete} disabled={busy||!ready} aria-label={`${numeric?'Log value for':done?'Reopen':'Complete'} ${habit.label}`} onClick={()=>{if(numeric){setDraft(log?.value==null?'':String(log.value));setEditing(true);}else void record(done?0:habit.target);}}><Check size={15}/>{numeric?'Log value':done?'Completed':'Complete'}</button>}
 {error&&<p role="alert">{error}</p>}</section>;
}
