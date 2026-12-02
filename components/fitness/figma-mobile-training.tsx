'use client';
import React from 'react';
import {Activity,CalendarDays,ChevronRight,Dumbbell,History,TrendingUp,Utensils} from 'lucide-react';
import {useFitness} from './store';
import {useTrainingJourney} from './workout-state';
import {routinePlanHash} from '@/lib/fitness/routine-plan';
import {dayKey,monday,shiftDay,sumNutrients,workoutVolume,strengthSeries,shortDate} from '@/lib/fitness/model';
const bounded=(x:number)=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
function Trend({values,label,color='#7adbd5'}:{values:number[];label:string;color?:string}){const min=Math.min(...values),max=Math.max(...values);return values.length>1&&min!==max?<svg width="80" height="18" viewBox="0 0 80 18" role="img" aria-label={label}><polyline points={values.map((v,i)=>`${i*80/(values.length-1)},${min===max?9:16-14*(v-min)/(max-min)}`).join(' ')} stroke={color} strokeWidth="1.7" fill="none"/></svg>:null}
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
 const lift=data.exercises.map(e=>({name:e.name,series:strengthSeries(data,e.id)})).find(e=>e.series.length>=2);const strength=lift?.series.slice(-7).map(x=>x.e1rm)||[];
 const weekSessions=completed.filter(w=>w.date>=week&&w.date<=today).length;
 const nextLabel=next?shortDate(next.date):'';
 const total=sumNutrients(data.entries.filter(e=>e.date===today));
 return <div className="fm-home fm-training training-refined" data-figma-node={lower?'123:3994':'7:908'}>
 <header className="fm-title training-refined-title"><h1>Training</h1><p>{new Date(today+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'})}</p></header>
 {demo&&<div className="fm-context"><span>DEMO · sample training records</span><button onClick={openAuth}>Sign in ›</button></div>}
 <section className="fm-card fm-training-hero training-feature"><div className="training-feature-content"><div className="training-feature-top"><span className="training-kicker">{active?'WORKOUT IN PROGRESS':todaysRoutine?'TODAY’S WORKOUT':'NEXT WORKOUT'}</span><Dumbbell size={21} aria-hidden="true"/></div><button className="fm-plain fm-workout-name" onClick={()=>go(active?'workout':routine?routinePlanHash(routine.id):'training-tools')}>{active?.name||routine?.name||'Your next workout'}</button><p>{active?`${exerciseLabel} · in progress`:routine?exerciseLabel:'Create a routine'}</p><button className="fm-primary" disabled={busy} onClick={()=>go(active?'workout':routine?routinePlanHash(routine.id):'training-tools')}>{active?'Resume workout':routine?'Open workout plan':'View routines'}<ChevronRight size={18} aria-hidden="true"/></button></div></section>
 <section className="fm-card training-week-card"><div className="training-section-head"><h2>This week</h2><span><b>{weekSessions}</b> / {data.targets.weeklyWorkouts} sessions</span></div><div className="fm-training-week">{days.map((d,i)=>{const done=completed.some(w=>w.date===d);const scheduled=data.routines.some(r=>r.days.includes((i+1)%7));return <button key={d} data-today={d===today} onClick={()=>go('training-history')} aria-label={`${d}: ${done?'Workout completed':scheduled?'Workout scheduled, not completed':'No completed workout'}`}><small>{'MTWTFSS'[i]}</small><span className={done?'done':scheduled?'scheduled':''}>{done?'✓':scheduled?'·':'–'}</span></button>})}</div>
 <div className="fm-training-analytics"><button onClick={()=>go('progress')}><small>Weekly volume</small><b>{(volume.reduce((a,b)=>a+b,0)/1000).toFixed(1)} <span>t</span></b><Trend values={volume} label="Weekly training volume"/></button><button onClick={()=>go('progress')}><small>Body weight</small><b>{weights.length?<>{weights.at(-1)} <span>kg</span></>:'—'}</b><Trend values={weights} label="Body weight trend"/></button><button onClick={()=>go('progress')}><small>Est. 1RM</small><b>{strength.length?<>{Math.round(strength.at(-1)!)} <span>kg</span></>:'—'}</b>{lift&&<small className="training-lift-label">{lift.name}</small>}</button></div>
 <div className="fm-actions fm-training-actions"><button onClick={()=>go('progress')}><TrendingUp size={17} aria-hidden="true"/>Progress &amp; muscles<ChevronRight size={15} aria-hidden="true"/></button><button onClick={()=>go('training-history')}><History size={17} aria-hidden="true"/>Workout history<ChevronRight size={15} aria-hidden="true"/></button></div></section>
 <div className="training-section-head"><h2>Training plan</h2><button className="fm-training-routines" onClick={()=>go('training-tools')}>Manage routines <ChevronRight size={15} aria-hidden="true"/></button></div>
 <button className="fm-card training-detail-row" onClick={()=>go(next?.routine?routinePlanHash(next.routine.id):'training-tools')}><CalendarDays size={21} aria-hidden="true"/><span><small>Next session</small><strong>{next?.routine?.name||'No session planned'}</strong></span><span className="training-detail-end">{nextLabel||'Plan'}<ChevronRight size={16} aria-hidden="true"/></span></button>
 <button className="fm-card training-nutrition-card" onClick={()=>go('nutrition')}><span className="training-section-head"><span className="training-icon-label"><Utensils size={18} aria-hidden="true"/><b>Nutrition today</b></span><ChevronRight size={16} aria-hidden="true"/></span><span className="training-calorie-value"><b>{Math.round(total.calories).toLocaleString()}</b><small> / {data.targets.calories.toLocaleString()} kcal</small></span><span className="fm-track"><i style={{width:`${bounded(data.targets.calories>0?total.calories/data.targets.calories:0)*100}%`}}/></span><span className="fm-training-macros"><small>Protein {Math.round(total.protein)}g</small><small>Carbs {Math.round(total.carbs)}g</small><small>Fat {Math.round(total.fat)}g</small></span></button>
 <button className="fm-card training-detail-row" onClick={()=>go('cardio')}><Activity size={21} aria-hidden="true"/><span><strong>Cardio</strong><small>Treadmill · session log</small></span><ChevronRight size={16} aria-hidden="true"/></button>
 </div>;
}
