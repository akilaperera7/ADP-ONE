'use client';

import {useEffect,useRef} from 'react';
import {formatNumber,monday,shiftDay,type Muscle,type SetRecord} from '@/lib/fitness/model';
import {completedWorkoutExercises,muscleSetCounts} from '@/lib/fitness/training-progress';
import {MuscleMap} from './muscle-map';
import {useFitness} from './store';
import {useProfileDay} from './use-profile-day';
import styles from './training-weekly-report.module.css';

const groups:(Muscle|'Other')[]=['Chest','Back','Shoulders','Biceps','Triceps','Core','Quads','Hamstrings','Glutes','Calves','Other'];
const dateLabel=(date:string)=>new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',month:'short',day:'numeric'}).format(new Date(date+'T12:00:00Z'));
const label=(group:string)=>group==='Other'?'Unclassified':group;
const countLabel=(n:number)=>`${n} ${n===1?'set':'sets'}`;

export default function TrainingWeeklyReport({group,go}:{group:string|null;go:(route:string)=>void}) {
  const {data,demo,readStatus,online}=useFitness();
  const today=useProfileDay(data.targets.timezone);
  const detailHeading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{if(group)detailHeading.current?.focus({preventScroll:true});},[group]);
  if(demo&&readStatus!=='loaded')return <section className={styles.report}><h1>Weekly report</h1><p>Workout records unavailable.</p></section>;

  const start=monday(today);
  const range=start===today?dateLabel(today):dateLabel(start)+' – '+dateLabel(today);
  const counts=muscleSetCounts(data.workouts,data.exercises,start,today);
  const previous=muscleSetCounts(data.workouts,data.exercises,shiftDay(start,-7),shiftDay(today,-7));
  const total=Object.values(counts).reduce((sum,n)=>sum+n,0);
  const logged=groups.filter(name=>counts[name]>0).sort((a,b)=>counts[b]-counts[a]);
  const selected=groups.find(name=>name===group);
  const current=selected?(counts[selected]??0):0;
  const earlier=selected?(previous[selected]??0):0;

  const open=(name:string)=>go('training-week?muscle='+encodeURIComponent(name));
  const action=(name:string)=><button key={name} type="button" className={styles.muscleItem} onClick={()=>open(name)}>
    <span>{label(name)}</span><b>{counts[name]??0}</b><i aria-hidden="true">›</i>
  </button>;

  if(!selected)return <section className={styles.report} aria-label="Weekly report">
    <header><h1>Weekly report</h1><p>{range} · {total} completed {total===1?'set':'sets'}</p>
      {demo?<p>Illustrative data</p>:(!online||readStatus==='unavailable')&&<p>Last loaded workouts</p>}</header>
    <section className={styles.panel} aria-labelledby="weekly-muscle-map">
      <h2 id="weekly-muscle-map">Muscle map</h2>
      <p>Completed sets count once, under each exercise’s primary muscle group.</p>
      <div className={styles.selection}>
        <MuscleMap counts={counts} selected={logged[0]??''} onSelect={open}/>
        <fieldset className={styles.groups}><legend>Muscle list</legend>
          {logged.length?logged.map(action):<p>No completed sets this week.</p>}
          <details className={styles.allMuscles}><summary>All muscles</summary>{groups.filter(name=>!counts[name]).map(action)}</details>
        </fieldset>
      </div>
    </section>
    <a className={styles.historyLink} href="#training-history?from=training">Workout history ›</a>
  </section>;

  const exerciseIndex=new Map(data.exercises.map(exercise=>[exercise.id,exercise]));
  const rows=new Map<string,{date:string;name:string;sets:{index:number;record:SetRecord}[]}>();
  for(const {workout,exercise,sets} of completedWorkoutExercises(data.workouts,'',today)
    .sort((a,b)=>b.workout.date.localeCompare(a.workout.date)||b.workout.startedAt-a.workout.startedAt)) {
    const record=exerciseIndex.get(exercise.exerciseId);
    if((record?.muscle??'Other')!==selected)continue;
    const key=JSON.stringify([workout.id,exercise.id]);
    rows.set(key,{date:workout.date,name:record?.name??'Unknown exercise',
      sets:sets.map(set=>({index:exercise.sets.indexOf(set)+1,record:set}))});
    if(rows.size===6)break;
  }

  return <section className={styles.report} aria-label="Selected muscle history">
    <button type="button" className={styles.historyLink} onClick={()=>go('training-week')}>‹ Weekly report</button>
    <header><h1 ref={detailHeading} tabIndex={-1}>{label(selected)}</h1><p>{range}</p>
      {demo?<p>Illustrative data</p>:(!online||readStatus==='unavailable')&&<p>Last loaded workouts</p>}</header>
    <div className={styles.periodComparison}>
      <section className={styles.panel}><h2>{countLabel(current)}</h2><p>This week</p></section>
      {current>0&&earlier>0&&<section className={styles.panel}><h2>{countLabel(earlier)}</h2><p>Same days last week</p></section>}
    </div>
    <section className={styles.panel}>
      <h2>Recent exercise history</h2>
      {rows.size ? <ul className={styles.history}>{Array.from(rows).map(([id,row],i)=><li key={id}>
        <div><strong>{row.name}</strong><small><time dateTime={row.date}>{dateLabel(row.date)}</time> · {countLabel(row.sets.length)}</small></div>
        {i===0&&<ol className={styles.sets}>{row.sets.map(({index,record})=><li key={record.id}>
          <span>Set {index}</span><b>{formatNumber(record.weight,1)} kg × {record.reps}</b>
        </li>)}</ol>}
      </li>)}</ul>:<p>No completed sets recorded for this group.</p>}
      <a className={styles.historyLink} href="#training-history?from=training">Workout history ›</a>
    </section>
  </section>;
}
