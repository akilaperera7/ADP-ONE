'use client';

import React,{useEffect,useState,useSyncExternalStore} from 'react';
import {Activity, ChevronRight, History, Plus} from 'lucide-react';
import {completeSets, formatNumber, workoutVolume, monday, previousExercise, shiftDay, strengthSeries} from '@/lib/fitness/model';
import {nutritionPeriod, summarizeNutritionPeriod} from '@/lib/fitness/nutrition-period';
import {dailyWeights} from '@/lib/fitness/weight-forecast';
import {WeightDialog} from './settings';
import {LogFoodDialog} from './nutrition';
import {routinePlanHash} from '@/lib/fitness/routine-plan';
import {useFitness} from './store';
import {useProfileDay} from './use-profile-day';
import {useTrainingJourney, useWorkoutSession} from './workout-state';
import {HydrationClient} from '@/lib/fitness/hydration-client';
import {TrainingNavigation} from './training-navigation';
import {loggedNutrient,macros,NutritionWheel} from './nutrition-wheel';
import styles from './training-dashboard.module.css';

const quickLog = {meal:'Lunch'} as const;
const weekday = (date:string) => new Date(date+'T12:00:00Z').getUTCDay();
const shortDate = (date:string) => new Date(date+'T12:00:00Z').toLocaleDateString('en-GB', {
  weekday:'short', day:'numeric', month:'short', timeZone:'UTC'
});

function TrainingWater({owner,date}:{owner:string;date:string}) {
  const [client] = useState(()=>new HydrationClient(owner,date,(input,init)=>fetch(input,init)));
  const {day,error} = useSyncExternalStore(client.subscribe,client.getSnapshot,client.getSnapshot);
  useEffect(()=>{client.activate();return ()=>client.deactivate();},[client]);
  return <dd data-testid="training-water">{day ? formatNumber(day.totalMl/1000,3)+' L' :
    <span aria-label={error?'Water unavailable':'Loading water'}>—</span>}</dd>;
}

export default function FigmaMobileTraining({go}:{go:(id:string)=>void}) {
  const {data, demo, account, online, readStatus, openAuth, refresh, busy} = useFitness();
  const {active, loaded, start} = useTrainingJourney();
  const [weighing,setWeighing]=useState(false);
  const [loggingDate,setLoggingDate]=useState<string|null>(null);
  const session = useWorkoutSession();
  const today = useProfileDay(data.targets.timezone);
  const signedOut = demo && readStatus==='signed-out';
  const unavailable = demo && readStatus!=='loaded';
  const stale = !demo && (!online || readStatus==='unavailable');
  const nutrition = !unavailable && Array.isArray(data.entries)
    ? summarizeNutritionPeriod(data.entries, nutritionPeriod(today,1,today)) : null;
  const calories = nutrition ? loggedNutrient(nutrition.entries,'calories',nutrition.total.calories) : '—';
  const hasCalories = calories!=='—' && calories!=='Unknown';
  const calorieGoal = !demo && hasCalories && Number.isFinite(data.targets.calories) && data.targets.calories>0;
  const macroValues = macros.map(macro=>{
    const {key} = macro;
    const amount = nutrition ? loggedNutrient(nutrition.entries,key,nutrition.total[key]) : '—';
    const measured = amount!=='—' && amount!=='Unknown';
    const goal = data.targets[key];
    const hasGoal = measured && !demo && Number.isFinite(goal) && goal>0;
    const progress = hasGoal && nutrition ? Math.max(0,Math.min(100,nutrition.total[key]/goal*100)) : 0;
    return {...macro,amount,measured,goal,hasGoal,progress};
  });
  const completed = data.workouts.filter(w=>w.status==='completed' && w.date>=monday(today) && w.date<=today);
  const days = Array.from({length:7},(_,i)=>{
    const date=shiftDay(monday(today),i);
    const sessions=completed.filter(w=>w.date===date);
    return {date, sessions:sessions.length, volume:sessions.reduce((sum,w)=>sum+workoutVolume(w),0),
      planned:data.routines.some(r=>r.days.includes(weekday(date)))};
  });
  const volume=days.reduce((sum,d)=>sum+d.volume,0);
  const maxVolume=Math.max(...days.map(d=>d.volume));
  // Include the next occurrence of a weekly plan already underway today.
  const next = Array.from({length:8}, (_,i)=>shiftDay(today,i))
    .map(date=>({date, routine:data.routines.find(r=>r.days.includes(weekday(date)) &&
      !(date===today && (active?.templateId===r.id || completed.some(w=>w.date===today && w.templateId===r.id))))}))
    .find(day=>day.routine);
  const measured = data.measurements.filter(m=>m.date<=today && m.weight!==null && Number.isFinite(m.weight) && m.weight>0);
  const daily=dailyWeights(measured,today);
  const latest=daily.at(-1);
  const sameDateCount=measured.filter(m=>m.date===latest?.date).length;
  const observed = daily.filter(point=>point.date>=shiftDay(today,-6));
  const weightChange = observed.length>1 ? observed.at(-1)!.weight-observed[0].weight : null;

  const current = unavailable || !loaded ? undefined : active;
  const journal = current && session?.value?.workout.id===current.id ? session : null;
  const finished = current?.status==='completed';
  const pending = journal?.value?.dirty || journal?.value?.pending;
  let workoutState = finished ? 'Finish unconfirmed' : 'In progress';
  if (journal?.conflict) workoutState = 'Changes need review';
  else if (journal?.storageError) workoutState = 'Device backup unavailable';
  else if (journal?.invalid()) workoutState = 'Check workout fields';
  else if (pending && !finished) workoutState = 'Changes pending';
  const nextExercise = current?.exercises.find(e=>e.sets.some(set=>!set.completed));
  const lift = data.exercises.find(e=>nextExercise?.exerciseId===e.id) ??
    data.exercises.find(e=>e.id===data.workouts.filter(w=>w.status==='completed' && w.date<=today)
      .sort((a,b)=>b.startedAt-a.startedAt)[0]?.exercises.find(e=>e.sets.some(set=>set.completed && set.weight>0))?.exerciseId);
  const nextSet = nextExercise?.sets.findIndex(set=>!set.completed) ?? -1;
  const previous = nextExercise && previousExercise(data,nextExercise.exerciseId,current?.id)?.sets[nextSet];
  const strength = lift ? strengthSeries(data,lift.id).filter(p=>p.date>=shiftDay(today,-29) && p.date<=today && p.e1rm>0) : [];
  const strengthDelta = strength.length>1 ? strength.at(-1)!.e1rm-strength[0].e1rm : null;
  const when = current && (current.date===today ? 'Today' : current.date===shiftDay(today,-1) ? 'Yesterday' : shortDate(current.date));
  const loading = !unavailable && !loaded;
  const workoutTitle = signedOut ? 'Sign in to view your workout' : unavailable ? 'Workout unavailable' : loading ? 'Checking workout…'
    : current?.name ?? next?.routine?.name ?? 'No workout scheduled';
  const nextLabel = next?.date===today ? 'Today’s workout' : 'Next planned workout';
  const links = [
    {label:'Workout history',id:'training-history',icon:History},
    {label:'Cardio',id:'cardio',icon:Activity}
  ];
  return <div className={`fm-home fm-training ${styles.dashboard}`} data-figma-node="7:908">
    <header className={styles.heading}><h1>Training</h1>
      {demo && !unavailable ? <button className={styles.textLink} onClick={openAuth}>Demo · Sign in</button> : <span>{shortDate(today)}</span>}</header>
    <TrainingNavigation page="training"/>
    <section className={styles.nutrition} aria-label="Nutrition today">
      <div className={styles.sectionHead}><h2>Nutrition today</h2>
        {calorieGoal&&nutrition&&<span className={styles.remaining}>{formatNumber(Math.abs(data.targets.calories-nutrition.total.calories))} kcal {nutrition.total.calories>data.targets.calories?'over':'left'}</span>}
      </div>
      {nutrition ? <>
        <div className={styles.nutritionBody}>
          <div className={styles.energy}>
            <NutritionWheel calories={calories} values={macroValues} training/>
            {calorieGoal && <span className={styles.energyGoal}>of {formatNumber(data.targets.calories)} kcal</span>}
          </div>
          <dl className={styles.macroList}>
            {macroValues.map(({key,label,amount,measured,hasGoal,goal})=><div className={styles[key]} key={key}>
              <dt><i aria-hidden="true"/>{label}</dt><dd><b>{amount}{measured&&' g'}</b>{hasGoal&&<small> / {formatNumber(goal)} g goal</small>}</dd>
            </div>)}
            <div className={styles.water}><dt>Water</dt>{!demo&&account ?
              <TrainingWater key={account.id+':'+today} owner={account.id} date={today}/> : <dd>—</dd>}</div>
          </dl>
        </div>
        {!nutrition.entries.length && <p>{stale?'No food in last loaded log':'No food logged today'}</p>}
        {stale && nutrition.entries.length>0 && <p>Last loaded food log</p>}
        <div className={styles.foodActions}>
          <button data-pill="teal" className={styles.primary} onClick={()=>setLoggingDate(today)}><Plus size={17} aria-hidden/>Log food</button>
          <button data-pill="slate" className={styles.secondary} onClick={()=>go('nutrition?view=diary')}>Food diary <ChevronRight size={14} aria-hidden/></button>
        </div>
      </> : signedOut ? <><p>Sign in to see your food and workouts.</p>
        <button className={styles.primary} onClick={openAuth}>Sign in to log food</button></> : <><p>Nutrition unavailable</p><button className={styles.primary} onClick={()=>void refresh()}>Retry loading</button></>}
    </section>
    {loggingDate && <LogFoodDialog compactPortion log={quickLog} date={loggingDate} onClose={()=>setLoggingDate(null)}/>}
    <section className={styles.workout} aria-label="Workout">
      <picture aria-hidden="true"><source media="(min-width:768px)" srcSet="/assets/training-dumbbell-v2.png"/><img className="one-workout-art" alt=""/></picture>
      <div className={styles.workoutCopy}>
        <h2>{current ? workoutState : unavailable || loading || !next ? 'Workout' : nextLabel}</h2>
        <strong>{workoutTitle}</strong>
        {current && <p>{when} · {completeSets(current)}/{current.exercises.reduce((sum,e)=>sum+e.sets.length,0)} sets
          {pending && !online ? ' · Offline' : journal?.saving ? ' · Syncing…' : null}</p>}
        {current && !finished && nextExercise && <p>{data.exercises.find(e=>e.id===nextExercise.exerciseId)?.name ?? 'Next exercise'} · Set {nextSet+1}</p>}
        {current && !finished && previous && <p>Last time {formatNumber(previous.weight,1)} kg × {previous.reps}</p>}
        {finished && <p>Awaiting confirmation</p>}
        {!current && !loading && !unavailable && next?.routine && <p>{shortDate(next.date)} · {next.routine.exercises.length} exercises</p>}
      </div>
      {!unavailable && !loading && <button className={styles.secondary} disabled={busy&&!current&&next?.date===today}
        onClick={()=>{
          if (current) go('workout');
          else if (!next?.routine) go('training-tools');
          else if (next.date!==today) go(routinePlanHash(next.routine.id));
          else if (start(next.routine)) go('workout');
        }}>
        {current ? finished || journal?.conflict ? 'Review save' : 'Resume workout' : next?.date===today ? 'Start workout' : next ? 'Open workout plan' : 'View routines'}
      </button>}
    </section>
    {!unavailable && <div className={styles.tiles}>
      <section className={styles.weight} aria-label="Body weight">
        <div className={styles.tileHeading}><h2>Body weight</h2>
          <button className={styles.textLink} aria-label="Weight history" onClick={()=>go('body-weight')}><History size={16} aria-hidden/></button>
        </div>
        {latest ? <><strong>{formatNumber(latest.weight,1)} kg</strong><small>{shortDate(latest.date)}{sameDateCount>1?' · median':''}</small></> : <p>No weigh-ins yet</p>}
        <p>7-day change · {weightChange===null ? 'Needs two logged days' : (weightChange>0?'+':'')+formatNumber(weightChange,1)+' kg'}</p>
        <button className={styles.secondary} onClick={()=>setWeighing(true)}>Log weight</button>
      </section>
      <section className={styles.strength} aria-label="Strength progress">
        <div className={styles.tileHeading}><h2>Strength</h2><Activity size={17} aria-hidden/></div>
        {strengthDelta!==null && <strong>{strengthDelta>0?'+':''}{formatNumber(strengthDelta,1)} kg</strong>}
        <p>{lift ? `${lift.name} · estimated 1RM` : 'Estimated 1RM'} · 30 days</p>
        {strengthDelta===null && <p>{strength.length===1?formatNumber(strength[0].e1rm,1)+' kg · 1 session':'Needs two logged sessions'}</p>}
        <button className={styles.secondary} onClick={()=>go('progress')}>Progress <ChevronRight size={14} aria-hidden/></button>
      </section>
      {weighing && <WeightDialog compact open onClose={()=>setWeighing(false)}/>}
    </div>}
    {!unavailable && <section className={styles.week} aria-label="Training week">
      <div className={styles.sectionHead}><h2>Training week</h2><button className={styles.textLink} onClick={()=>go('training-week')}>Weekly report <ChevronRight size={14} aria-hidden/></button></div>
      <div className={styles.weekSummary}><span>{completed.length} completed {completed.length===1?'workout':'workouts'}</span>
        {completed.length>0&&<span>{formatNumber(volume,1)} kg volume</span>}
      </div>
      {(completed.length>0||days.some(d=>d.planned))&&<ol className={styles.volume} aria-label="This week’s completed volume by day">
        {days.map((d,i)=><li key={d.date} aria-current={d.date===today?'date':undefined}
          title={shortDate(d.date)+(d.sessions?' · '+formatNumber(d.volume,1)+' kg':d.planned?' · Scheduled':'')}>
          <span data-planned={!d.sessions&&d.planned||undefined} data-completed={d.sessions>0||undefined}>
            <i style={{height:(maxVolume>0?d.volume/maxVolume*100:0)+'%'}}/>
          </span>
          <time dateTime={d.date}>{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]}</time>
          <span className="sr-only">{d.sessions?formatNumber(d.volume,1)+' kg':d.planned?'Scheduled':'No session'}</span>
        </li>)}
      </ol>}
      {next?.routine ? <button className={styles.planLink} onClick={()=>go(routinePlanHash(next.routine!.id))}>
        <strong>{current || next.date!==today?'Next session':'Workout plan'} · {next.routine.name}</strong><span>{shortDate(next.date)}</span><ChevronRight size={16} aria-hidden/>
      </button> : <div className={styles.sectionHead}><p>No session planned</p><button className={styles.textLink} onClick={()=>go('training-tools')}>Manage routines</button></div>}
    </section>}
    {!unavailable && <div className={styles.links}>{links.map(({label,id,icon:Icon})=>
      <button key={id} onClick={()=>go(id)}><Icon size={17} aria-hidden/>{label}<ChevronRight size={15} aria-hidden/></button>)}</div>}
  </div>;
}
