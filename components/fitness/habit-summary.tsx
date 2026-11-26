'use client';
import React,{useEffect,useState} from 'react';
import {ArrowUpRight,Check} from 'lucide-react';
import {HABITS,dayKey,habitProgress} from '@/lib/fitness/model';
import {useFitness} from './store';
import {Panel,PanelHead} from './common';

export default function HabitSummary({go}:{go:(page:string)=>void}){
 const {data}=useFitness();
 const [now,setNow]=useState(()=>new Date());
 useEffect(()=>{const timer=setInterval(()=>setNow(new Date()),30000);return()=>clearInterval(timer);},[]);
 const today=dayKey(now,data.targets.timezone);
 const progress=habitProgress(data.habitLogs,today,data.customHabits),pending=data.todos.filter(t=>!t.completed).length;
 return <Panel className="daily-summary">
  <PanelHead title="Your daily essentials" kicker="A LITTLE, EVERY DAY" action={<button className="text-action" onClick={()=>go('habits')}>Open checklist <ArrowUpRight size={15}/></button>}/>
  <div className="daily-summary-content"><div className="daily-summary-count"><strong>{progress.completed}<small> / {progress.total}</small></strong><span>habits completed today</span></div>
   <div className="daily-summary-dots" aria-label={`${progress.completed} of ${progress.total} habits complete`}>{HABITS.concat(data.customHabits).filter(h=>!h.startDate||h.startDate<=today).map(h=>{const done=data.habitLogs.some(log=>log.date===today&&log.habitId===h.id&&log.value>=h.target);return <span key={h.id} title={`${h.label}: ${done?'done':'to do'}`} className={done?'done':''}>{done&&<Check size={15}/>}</span>;})}</div>
   <button className="daily-summary-tasks" onClick={()=>go('habits')}>{pending?`${pending} open ${pending===1?'task':'tasks'}`:'Add your next to-do'}<ArrowUpRight size={15}/></button>
  </div>
 </Panel>;
}
