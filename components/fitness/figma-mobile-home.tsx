'use client';

import React, {useEffect, useState} from 'react';
import {GraduationCap, Wallet, Activity, Apple, BookOpen, CalendarDays, Check, ChevronRight, Crosshair, Dumbbell, Footprints, ListChecks, ListTodo, Moon, Play, Plus, Scale, Sun, Utensils} from 'lucide-react';
import {useDesktop} from './use-desktop';
import {useFitness} from './store';
import {useFocus} from './focus';
import {useAcademicDevicePreferences} from './academic-device-preferences';
import {timerWeek, FINALS_AT} from '@/lib/fitness/study-overview';
import {upcomingExams} from '@/lib/fitness/academic-agenda';
import {MicroTiles} from './nutrition-summary';
import type {CourseOverview} from './use-course-overview';
import {dayKey, HABITS, habitProgress, habitStreak, monday, shiftDay, sumNutrients} from '@/lib/fitness/model';
import type {HabitId} from '@/lib/fitness/model';
import {dayDistance, layoutDay, minutesOf} from '@/lib/fitness/calendar';
import {durationLabel, type StudyEvent} from '@/lib/fitness/academics';
import {dailyAnalytics, rate} from '@/lib/fitness/daily-analytics';
import {money} from './finance-overview';
import {financeTotals, type FinanceState} from '@/lib/fitness/finance';
import {dailyWeights, weightChart} from '@/lib/fitness/weight-forecast';
import {WeightForecastPlot} from './weight-forecast-plot';
import styles from './home-dashboard.module.css';

const mint = '#76dadd';
const lavender = '#b69af0';

const dateLabel = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', {...options, timeZone: 'UTC'});
const formatNumber = new Intl.NumberFormat('en-GB');
const macroRings = [
  {key: 'protein', label: 'Protein', color: '#87dad9'},
  {key: 'carbs', label: 'Carbs', color: '#ac9bec'},
  {key: 'fat', label: 'Fat', color: '#dda878'},
] as const;
const habitIcons: Partial<Record<HabitId, typeof Activity>> = {
  pushups: Dumbbell, pullups: Activity, supplements_am: Sun, supplements_pm: Moon,
  healthy_eating: Apple, steps: Footprints, prayer_am: BookOpen, prayer_pm: BookOpen,
};

function Arc({size, radius, ratio, color, width = 4.25}: {
  size: number; radius: number; ratio: number; color: string; width?: number;
}) {
  const fraction = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  const center = size / 2;
  return <g fill="none" strokeWidth={width} transform={`rotate(-90 ${center} ${center})`}>
    <circle cx={center} cy={center} r={radius} className={styles.track}/>
    {fraction > 0 && <circle cx={center} cy={center} r={radius} stroke={color} strokeLinecap="round"
      pathLength={100} strokeDasharray={`${fraction * 100} 100`}/>}
  </g>;
}

type Go = (id: string) => void;

function Metric({label, value, caption, ratio, color, onClick, description, spoken = value}: {
  label: string; value: string; caption: string; ratio: number | null; color: string;
  onClick: () => void; description?: string; spoken?: string;
}) {
  const Icon = label==='Study'?GraduationCap:label==='Budget'?Wallet:label==='Workouts'?Dumbbell:ListChecks;
  return <button className={styles.metric} style={{'--metric-color':color} as React.CSSProperties} onClick={onClick} aria-label={`${label}: ${spoken}`}
    aria-description={description || caption} title={description || caption}>
    <span className={styles.metricRing}>
      <svg width="62" height="62" viewBox="0 0 62 62" aria-hidden="true">
        <circle cx="31" cy="31" r="30" className={styles.dialRim}/>
        <Arc size={62} radius={27} ratio={ratio ?? 0} color={color} width={3.25}/>
        <circle cx="31" cy="31" r="23" pathLength="48" strokeDasharray=".22 .78" className={styles.dialTicks}/>
      </svg>
      <Icon size={22} className={styles.metricIcon} aria-hidden="true"/><strong data-long={value.length > 4}>{value}</strong>
    </span>
    <span className={styles.metricLabel}>{label}<b data-long={value.length>8} aria-hidden="true">{value}</b><small>{caption}</small></span>
  </button>;
}

function Agenda({time, today, go}: {time: string; today: string; go: Go}) {
  const {data}=useFitness();
  const desktop=useDesktop();
  const [picked,setPicked]=useState(today);
  const selected=desktop?picked:today;
  const events=layoutDay(data.studyEvents,selected,data.targets.timezone).map(row=>row.event);
  const selectedToday=selected===today;
  const days=Array.from({length:7},(_,i)=>shiftDay(today,i));
  const focus = useFocus();
  const running = events.filter(event => !selectedToday || event.endTime > time);
  const next = running[0];
  const later = next ? running.slice(1, 3) : events.slice(-2);
  const hasFocus = selectedToday && (next?.kind === 'Study' || next?.kind === 'Library');
  const edit = (event: StudyEvent) => go('calendar?' + new URLSearchParams({event: event.id, date: selected}));
  const start = (event: StudyEvent) => {
    if (focus.draft.status === 'idle') {
      const duration = Math.max(60, Math.min(7200, (minutesOf(event.endTime) - minutesOf(event.startTime)) * 60));
      focus.start({subject: event.subject || 'Other', topic: event.title, duration});
    }
    focus.setFull(true);
  };
  const more = events.length - later.length - Number(!!next);
  return <section className={`fm-agenda ${styles.card} ${styles.agenda}`}>
    <div className={styles.cardHeader}>
      <h2><CalendarDays size={17} aria-hidden="true"/>{!selectedToday?dateLabel(selected,{weekday:'long',day:'numeric',month:'short'}):next ? next.startTime <= time ? 'Happening now' : 'Up next' : 'Today’s agenda'}</h2>
      <button className={styles.actionLink} onClick={() => go(selectedToday?'calendar':'calendar?date='+selected)}>
        Calendar{more > 0 && ` +${more}`}<ChevronRight size={14} aria-hidden="true"/>
      </button>
    </div>
    {desktop&&<div className={styles.dates} role="group" aria-label="Next seven days">
      {days.map(date=><button key={date} type="button" aria-pressed={date===selected}
        aria-label={dateLabel(date,{weekday:'long',month:'long',day:'numeric'})}
        onClick={()=>setPicked(date)}>
        {date===today?'Today':dateLabel(date,{weekday:'short'})}<b>{Number(date.slice(-2))}</b>
      </button>)}
    </div>}
    {next ? <div className={styles.nextEvent}>
      <div className={styles.eventBody}>
        <strong><span className={styles.time}>{next.startTime}–{next.endTime}</span> · {next.title}</strong>
        <div className={styles.nextActions}>
          <span>{next.notes || next.subject || next.kind}</span>
          <button className={styles.actionLink} onClick={() => edit(next)}>Reschedule</button>
        </div>
      </div>
      {hasFocus && <button data-pill="teal" className={styles.start} onClick={() => start(next)}>
        <Play size={14} fill="currentColor" aria-hidden="true"/>{focus.draft.status === 'idle' ? 'Start' : 'Open focus'}
      </button>}
    </div> : <p className={styles.empty}>{events.length ? 'No more events today.' : selectedToday?'No events scheduled today.':'No events scheduled for this day.'}</p>}
    {later.length > 0 && <ul className={styles.timeline}>
      {later.map(event => <li key={event.id+event.startTime}>
        <button onClick={() => edit(event)}>
          <span className={styles.eventTitle}><span className={styles.time}>{event.startTime}–{event.endTime}</span> · {event.title}</span>
          <small>{!selectedToday?event.kind:event.endTime <= time ? 'Ended' : event.startTime <= time ? 'Now' : event.kind}</small>
          <ChevronRight size={13} aria-hidden="true"/>
        </button>
      </li>)}
    </ul>}
  </section>;
}

function Priorities({today,go}:{today:string;go:Go}){
  const {data,save,busy}=useFitness();
  const priority={High:0,Medium:1,Low:2};
  const pending=data.academicTasks.filter(t=>!t.completed).sort((a,b)=>
    (a.dueDate||'9999').localeCompare(b.dueDate||'9999') || priority[a.priority]-priority[b.priority]);
  const [last,setLast]=useState<{id:string;inProgress?:boolean}>();
  const previous=data.academicTasks.find(t=>t.id===last?.id&&t.completed);
  return <section className={styles.card}>
    <div className={styles.cardHeader}>
      <h2><ListTodo size={18}/>Priority tasks</h2>
      <button className={styles.actionLink} onClick={()=>go('my-tasks-tasks')}>All tasks <ChevronRight size={14}/></button>
    </div>
    {!pending.length&&<p className={styles.empty}>No open tasks. Add one with Quick add.</p>}
    {pending.slice(0,4).map(t=><div key={t.id} className={styles.todo}>
      <button aria-label={'Complete '+t.title} disabled={busy} onClick={async()=>{
        if(await save('academicTasks',{...t,completed:true,inProgress:false}))setLast({id:t.id,inProgress:t.inProgress});
      }}><i/></button>
      <button onClick={()=>go('my-tasks?task='+encodeURIComponent(t.id))}>
        <span>{t.title}<small>{t.subject}</small></span>
        <time dateTime={t.dueDate||undefined} data-late={!!t.dueDate&&t.dueDate<today}>
          {!t.dueDate?'No date':t.dueDate===today?'Today':t.dueDate===shiftDay(today,1)?'Tomorrow':dateLabel(t.dueDate,{day:'numeric',month:'short'})}
        </time>
      </button>
    </div>)}
    {previous&&<div role="status" className={styles.undo}>
      <span>Completed · {previous.title}</span><button className={styles.actionLink} disabled={busy}
        onClick={()=>void save('academicTasks',{...previous,completed:false,inProgress:last?.inProgress})}>Undo</button>
    </div>}
  </section>;
}

function ExamRadar({today, now, go, overview}: {today: string; now: number; go: Go; overview: CourseOverview}) {
  const {data} = useFitness();
  const days = Math.ceil((FINALS_AT - now) / 86_400_000);
  const exams = upcomingExams(data.studyEvents, today, data.targets.timezone, now).slice(0, 3);
  return <section className={`${styles.card} ${styles.radar}`}>
    <div className={styles.cardHeader}>
      <h2><Crosshair size={17} aria-hidden="true"/> Finals</h2>
      <button className={styles.actionLink} onClick={() => go('academic-exams')}>Exam calendar <ChevronRight size={14} aria-hidden="true"/></button>
    </div>
    <div className={styles.deadline}>
      <time dateTime="2027-01-11">{dateLabel(dayKey(new Date(FINALS_AT),'Europe/Rome'), {day: 'numeric', month: 'long', year: 'numeric'})}</time>
      <span className={styles.deadlineBadge}>{now >= FINALS_AT ? 'Countdown ended' : days === 1 ? 'Under 24h' : `${days} days left`}</span>
    </div>
    {exams.length > 0 && <ul className={styles.exams}>
      {exams.map(({event, date}) => {
        const tasks = data.academicTasks.filter(task => task.subject === event.subject);
        const completed = tasks.filter(task => task.completed).length;
        const remaining = dayDistance(today, date);
        return <li key={event.id}>
          <button onClick={() => go('academic-exams')}>
            <span className={styles.eventTitle}>{event.title}{tasks.length>0&&<small>{completed} of {tasks.length} course tasks done</small>}</span>
            <span className={styles.time}>{dateLabel(date, {day: 'numeric', month: 'short'})} · {remaining ? remaining+'d' : 'Today'}</span>
          </button>
        </li>;
      })}
    </ul>}
    {overview.goal>0 && <button className={styles.courseLink} onClick={() => go('academic-courses')}>
      Weekly course goals: {Math.floor(overview.credited)} / {overview.goal} minutes
    </button>}
  </section>;
}

function NutritionPreview({today, go}: {today: string; go: Go}) {
  const {data} = useFitness();
  const entries = data.entries.filter(entry => entry.date === today);
  const total = sumNutrients(entries);
  const balance = Math.round(data.targets.calories - total.calories);
  return <section className={`${styles.card} ${styles.nutrition}`}>
    <div className={styles.nutritionSummary}>
      <h2><button className={styles.actionLink} onClick={() => go('nutrition')}><Utensils size={16} aria-hidden="true"/> Nutrition<ChevronRight size={14} aria-hidden="true"/></button></h2>
      <strong>{entries.length ? formatNumber.format(Math.round(total.calories)) : '—'} <span>/ {formatNumber.format(data.targets.calories)} kcal</span></strong>
      <small>{entries.length ? `${formatNumber.format(Math.abs(balance))} kcal ${balance < 0 ? 'over goal' : 'left'}` : 'No food logged'}</small>
    </div>
    <button className={styles.nutrientLink} aria-label="Vitamins & nutrients" onClick={() => go('nutrition-nutrients')}>
      <span>Vitamins &amp; nutrients</span>
    </button>
    <button className={styles.nutritionWheel} aria-label="Open Nutrition and macro goal progress" onClick={() => go('nutrition')}>
      <svg width="88" height="88" viewBox="0 0 88 88" aria-hidden="true">
        {macroRings.map(({key, color}, i) =>
          <Arc key={key} size={88} radius={40 - 7 * i} ratio={total[key] / Math.max(1, data.targets[key])} color={color}/>
        )}
      </svg>
    </button>
    <dl className={styles.macroLegend}>{macroRings.map(({key,label,color}) =>
      <div key={key}>
        <dt><i style={{backgroundColor: color}}/>{label}</dt>
        <dd>{entries.length ? Math.round(total[key]) : '—'}<span> / {data.targets[key]}</span> g</dd>
      </div>
    )}</dl>
    <div className={styles.micros}><MicroTiles total={total}/></div>
  </section>;
}

function WeightSnapshot({today, go}: {today: string; go: Go}) {
  const {data} = useFitness();
  const weights = dailyWeights(data.measurements, today);
  const from = shiftDay(today,-14);
  const plot = weightChart(weights, today, from, data.targets.weight, 144, 45);
  const current = weights.at(-1);
  const weekStart = weights.find(weight => weight.date >= monday(today));
  const delta = current && weekStart && current.date !== weekStart.date ? current.weight - weekStart.weight : null;
  return <button className={`${styles.card} ${styles.weight}`} onClick={() => go('body-weight')}>
    <span className={styles.weightSummary}>
      <span className={styles.weightTitle}><Scale size={17} aria-hidden="true"/> Body weight</span>
      <strong>{current?.weight.toFixed(1) ?? '—'} <small>kg</small></strong>
      {current && <small>{current.date===today?'Today':dateLabel(current.date,{day:'numeric',month:'short',year:'numeric'})}</small>}
      {delta !== null && <small className={styles.weightDelta}>{delta > 0 ? '+' : delta < 0 ? '−' : ''}{Math.abs(delta).toFixed(1)} kg this week</small>}
    </span>
    <span className={styles.weightChart}>
      {plot.actual.length ? <>
        <WeightForecastPlot plot={plot} compact showArea width={144} height={45}/>
        <small>{dateLabel(from,{day:'numeric',month:'short'})}<span>Today</span></small>
      </> : <small>No recent weigh-ins</small>}
    </span>
    <ChevronRight size={15} aria-hidden="true"/>
  </button>;
}

function DailySnapshot({today, go}: {today: string; go: Go}) {
  const {data} = useFitness();
  const progress = habitProgress(data.habitLogs, today, data.customHabits);
  const definitions = HABITS.concat(data.customHabits).filter(habit => !habit.startDate || habit.startDate <= today);
  const logs = new Map(data.habitLogs.filter(log => log.date === today).map(log => [log.habitId, log.value]));
  const analytics = dailyAnalytics(data, today, today, today);
  const score = analytics && (analytics.taskTotal || progress.logged)
    ? rate(analytics.taskCompleted + progress.completed, analytics.taskTotal + progress.total) : null;
  const best = Math.max(0, ...definitions.map(habit => habitStreak(data.habitLogs, habit.id, today, data.customHabits)));
  return <section className={`${styles.card} ${styles.daily}`}>
    <div className={styles.cardHeader}>
      <h2><ListChecks size={17} aria-hidden="true"/>Daily habits</h2>
      <button className={styles.actionLink} onClick={()=>go('my-tasks-habits')}>{progress.completed} of {progress.total} done <ChevronRight size={14} aria-hidden="true"/></button>
    </div>
    <div className={styles.habitStrip} role="group" aria-label="Daily habit progress">
      {definitions.map(habit => {
        const Icon = habitIcons[habit.id] ?? ListChecks;
        const done = (logs.get(habit.id) ?? 0) >= habit.target;
        return <button key={habit.id} data-completed={done}
          aria-label={`${habit.label}: ${done ? 'completed' : 'not completed'}`}
          onClick={() => go('my-tasks-habit-details?' + new URLSearchParams({habit: habit.id}))}>
          <Icon size={17} aria-hidden="true"/><span>{habit.label}</span>{done && <Check size={14} aria-hidden="true" className={styles.habitCheck}/>}
        </button>;
      })}
    </div>
    <button className={styles.performance} onClick={() => go('my-tasks-analytics')}>
      <span className={styles.indexRing}>
        <svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true">
          <Arc size={46} radius={19} ratio={(score ?? 0) / 100} color="#8db8f7" width={2.75}/>
        </svg>
        <strong>{score === null ? '—' : `${score}%`}</strong>
      </span>
      <span>Tasks &amp; habits<small>Completed today</small></span>
      <span>{best} day{best===1?'':'s'}<small>Best active streak</small></span>
      <ChevronRight size={14} aria-hidden="true"/>
    </button>
  </section>;
}

function budgetLabel(cents:number) {
  const euros = cents / 100;
  if (Math.abs(euros) >= 10000) return new Intl.NumberFormat('en-GB',{notation:'compact',maximumFractionDigits:0}).format(euros)+'€';
  if (euros!==0 && Math.abs(euros)<1) return Math.round(cents)+'¢';
  return Math.trunc(euros)+'€';
}

export default function FigmaMobileHome({go, name, finance, overview, today, retryBudget}: {
  go: Go; name: string; finance: FinanceState | null; overview: CourseOverview; today: string; retryBudget?: () => void;
}) {
  const {data, demo, online, account, openAuth} = useFitness();
  const {value:{goals}} = useAcademicDevicePreferences(account?.id);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const update = () => setNow(Date.now());
    const timer = window.setInterval(update, 30_000);
    document.addEventListener('visibilitychange',update);
    window.addEventListener('focus',update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange',update);
      window.removeEventListener('focus',update);
    };
  }, []);
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: data.targets.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(now));
  const greeting = time<'12:00'?'Good morning':time<'18:00'?'Good afternoon':'Good evening';
  const desktop=useDesktop();
  const study = timerWeek(data.studySessions,today,goals);
  const habits = habitProgress(data.habitLogs, today, data.customHabits);
  const week = monday(today);
  const sessions = data.workouts.filter(workout => workout.status === 'completed' && workout.date >= week && workout.date <= today).length;
  const balance = finance?.budget ? financeTotals(finance, today) : null;
  const widgets = (data.targets.homeWidgets ?? 'nutrition,weight,habits').split(',');
  const quote = data.targets.quote ?? 'Every action you take is a vote for the type of person you wish to become.';

  return <div className={`fm-home ${styles.dashboard}`} data-figma-node="2:220">
    <header className={styles.header}>
      <div className={styles.heading}>
        {desktop?<h1>{greeting}, {name}</h1>:<><span className={styles.greeting}>{greeting}, {name}</span>
        <h1>Today</h1></>}
        <time dateTime={today} className={styles.dateBadge}>{dateLabel(today, desktop?{weekday:'long',day:'numeric',month:'long',year:'numeric'}:{weekday:'short',day:'numeric',month:'short'})}</time>
      </div>
      {quote && (quote.length > 96
        ? <details className={styles.quote}>
            <summary><span>{quote}</span><ChevronRight size={14} aria-hidden="true"/></summary>
          </details>
        : <p className={styles.quote}>{quote}</p>)}
      {desktop&&<div className={styles.quickActions}>
        <button data-pill="slate" onClick={()=>go('my-tasks')}><ListTodo size={16}/> Tasks &amp; Habits</button>
        <button data-pill="teal" onClick={()=>go('nutrition-log')}><Plus size={16}/> Log Nutrition</button>
      </div>}
      {demo && <button className={styles.status} onClick={openAuth}>Demo · Sign in <ChevronRight size={14} aria-hidden="true"/></button>}
    </header>
    <div className={styles.metrics}>
      <Metric label="Study" caption="Last 7 days" description={'Focus timer over 7 days'+(study.goalMinutes?', goal '+durationLabel(study.goalMinutes*60):'')}
        value={study.seconds<3600?Math.floor(study.seconds/60)+'m':(study.seconds/3600).toFixed(1)+'h'} spoken={durationLabel(study.seconds)}
        ratio={study.goalMinutes>0 ? study.seconds/(study.goalMinutes*60) : null} color={mint} onClick={() => go('academics')}/>
      <Metric label="Budget" value={balance ? desktop?money(balance.safe):budgetLabel(balance.safe) : '—'}
        caption={balance ? balance.safe<0?'Over budget':'After bills' : retryBudget?'Retry':finance||demo?'Not set':online?'Loading…':'Offline'}
        description={balance?`${(balance.safe/100).toFixed(2)} euros left this month after bills`:undefined}
        ratio={balance && finance ? balance.safe / finance.budget : null} color={balance && balance.safe<0?'#ffaf92':lavender}
        onClick={retryBudget || (()=>go('financials'))}/>
      <Metric label="Workouts" caption="This week" value={`${sessions}/${data.targets.weeklyWorkouts}`} ratio={data.targets.weeklyWorkouts > 0 ? sessions / data.targets.weeklyWorkouts : null} color="#91bdff" onClick={() => go('training')}/>
      {widgets.includes('habits') && <Metric label="Habits" caption="Today" value={`${habits.completed}/${habits.total}`} ratio={habits.total > 0 ? habits.percent / 100 : null} color="#83dccb" onClick={() => go('my-tasks-habits')}/>}
    </div>
    {!desktop&&<div className={styles.quickActions}>
      <button data-pill="slate" onClick={() => go('my-tasks')}><ListTodo size={17} aria-hidden="true"/> Tasks &amp; Habits <ChevronRight size={14} aria-hidden="true"/></button>
      <button data-pill="teal" onClick={() => go('nutrition-log')}><Utensils size={16} aria-hidden="true"/> Log Nutrition <Plus size={15} aria-hidden="true"/></button>
    </div>}
    <div className={styles.widgets}>
      <div className={styles.column}>
        <Agenda key={today} time={time} today={today} go={go}/>
        {widgets.includes('nutrition') && <NutritionPreview today={today} go={go}/>}
      </div>
      <div className={styles.column}>
        {desktop&&<Priorities go={go} today={today}/>}
        <ExamRadar today={today} now={now} go={go} overview={overview}/>
        {widgets.includes('weight') && <WeightSnapshot today={today} go={go}/>}
      </div>
      {widgets.includes('habits') && <DailySnapshot today={today} go={go}/>}
    </div>
  </div>;
}
