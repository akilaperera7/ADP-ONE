'use client';
import React from 'react';
import {useFitness} from './store';
import {useTrainingJourney} from './workout-state';
import {routinePlanHash} from '@/lib/fitness/routine-plan';
import {dayKey,monday,shiftDay,sumNutrients,workoutVolume,strengthSeries} from '@/lib/fitness/model';
const bounded=(x:number)=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
function Trend({values,label}:{values:number[];label:string}){const min=Math.min(...values),max=Math.max(...values);return values.length>1&&min!==max?<svg width="80" height="18" viewBox="0 0 80 18" role="img" aria-label={label}><polyline points={values.map((v,i)=>`${i*80/(values.length-1)},${min===max?9:16-14*(v-min)/(max-min)}`).join(' ')} stroke="var(--training-accent)" strokeWidth="1.7" fill="none"/></svg>:null}
export default function FigmaMobileTraining({go}:{go:(id:string)=>void}){
 const {data,busy,demo,openAuth}=useFitness();const today=dayKey(new Date(),data.targets.timezone),week=monday(today),days=Array.from({length:7},(_,i)=>shiftDay(week,i));
 const completed=data.workouts.filter(w=>w.status==='completed');const {active}=useTrainingJourney();
 const day=new Date(today+'T12:00:00Z').getUTCDay();const todaysRoutine=data.routines.find(r=>r.days.includes(day));
 const next=Array.from({length:7},(_,i)=>({date:shiftDay(today,i+1),day:(day+i+1)%7})).map(d=>({date:d.date,routine:data.routines.find(r=>r.days.includes(d.day))})).find(d=>d.routine);
 const routine=todaysRoutine??next?.routine;
 const featured=active??routine;
 const lower=!!featured && (/lower|leg/i.test(featured.name)||(featured.exercises.length>0 && featured.exercises.every(slot=>/leg|quad|hamstring|glute|calf|calves/i.test(data.exercises.find(e=>e.id===slot.exerciseId)?.muscle??''))));
 const exerciseCount=featured?.exercises.length??0;
 const exerciseLabel=exerciseCount+' exercise'+(exerciseCount===1?'':'s');
 const volume=days.map(d=>completed.filter(w=>w.date===d).reduce((n,w)=>n+workoutVolume(w),0));
 const weights=data.measurements.filter(m=>m.weight!==null&&m.date<=today).sort((a,b)=>a.date.localeCompare(b.date)).slice(-7).map(m=>m.weight!);
 const lift=data.exercises.map(e=>({name:e.name,series:strengthSeries(data,e.id)})).find(e=>e.series.length>=2);
 const strength=lift?.series.slice(-7).map(x=>x.e1rm)??[];
 const change=strength.length>=2&&strength[0]>0?(strength.at(-1)!/strength[0]-1)*100:null;
 const total=sumNutrients(data.entries.filter(e=>e.date===today));
 return <div className="fm-home fm-training training-refined" data-figma-node={lower?'123:3994':'7:908'}><header className="fm-title"><h1>Training</h1><p>Build strength. Surpass your limits.</p></header>{demo&&<div className="fm-context"><span>DEMO · sample training records</span><button onClick={openAuth}>Sign in ›</button></div>}
 <div className="fm-training-week">{days.map((d,i)=>{const done=completed.some(w=>w.date===d);const scheduled=data.routines.some(r=>r.days.includes((i+1)%7));return <button key={d} data-today={d===today} onClick={()=>go('training-history')} aria-label={`${d}: ${done?'Workout completed':scheduled?'Workout scheduled, not completed':'No completed workout'}`}><span className={done?'done':scheduled?'scheduled':''}>{done?'✓':'—'}</span><small>{'MTWTFSS'[i]}</small></button>})}</div>
 <div className="fm-training-analytics"><button onClick={()=>go('progress')}><small>Weekly volume</small><b>{(volume.reduce((a,b)=>a+b,0)/1000).toFixed(1)} t</b><Trend values={volume} label="Weekly training volume"/></button><button onClick={()=>go('progress')}><small>Body weight</small><b>{weights.length?`${weights.at(-1)} kg`:'— kg'}</b><Trend values={weights} label="Body weight trend"/></button><button onClick={()=>go('progress')} title={lift?`Estimated one rep maximum for ${lift.name}`:undefined}><small>Strength trend</small><b>{change===null?'—':`${change>0?'+':''}${change.toFixed(1)}%`}</b><Trend values={strength} label={lift?`Estimated one rep maximum trend for ${lift.name}`:'Estimated strength trend'}/></button></div>
 <div className="fm-actions fm-training-actions"><button onClick={()=>go('progress')}>Progress &amp; muscles</button><button onClick={()=>go('training-history')}>Workout history</button></div>
 <section className="fm-card fm-training-hero"><div><small>{active?'WORKOUT IN PROGRESS':todaysRoutine?'TODAY’S WORKOUT':'NEXT WORKOUT'}</small><button className="fm-plain fm-workout-name" onClick={()=>go(active?'workout':routine?routinePlanHash(routine.id):'training-tools')}>{active?.name||routine?.name||'Your next workout'}</button><p>{active?`${exerciseLabel} · in progress`:routine?exerciseLabel:'Create a routine'}</p><button className="fm-primary" disabled={busy} onClick={()=>go(active?'workout':routine?routinePlanHash(routine.id):'training-tools')}>{active?'Resume workout':routine?'Open workout plan':'View routines'}</button></div>{featured&&<img src={lower?'/assets/training/lower.png':'/assets/training/upper.png'} width={174} height={139} alt=""/>}</section>
 <button className="fm-card" onClick={()=>go(next?.routine?routinePlanHash(next.routine.id):'training-tools')}><span className="fm-card-heading"><b>Next session</b><small>View plan ›</small></span><span className="fm-academic-row"><strong>{next?.routine?.name||'No session planned'}</strong><small>{next?.date||'Plan ›'}</small></span></button>
 <button className="fm-card" onClick={()=>go('nutrition')}><span className="fm-card-heading"><b>Nutrition today</b><small>Details ›</small></span><b className="fm-training-calories">{Math.round(total.calories).toLocaleString()} / {data.targets.calories.toLocaleString()} kcal</b><span className="fm-track"><i style={{width:`${bounded(data.targets.calories>0?total.calories/data.targets.calories:0)*100}%`}}/></span><span className="fm-training-macros"><small>Protein {Math.round(total.protein)}g</small><small>Carbs {Math.round(total.carbs)}g</small><small>Fat {Math.round(total.fat)}g</small></span></button>
 <button className="fm-card" onClick={()=>go('cardio')}><span className="fm-card-heading"><b>Cardio</b><small>History ›</small></span><span className="fm-academic-row"><strong>Treadmill · session log</strong><small>Manage ›</small></span></button>
 <button className="fm-training-routines" onClick={()=>go('training-tools')}>Manage routines ›</button>
 </div>;
}
