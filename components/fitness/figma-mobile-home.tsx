'use client';

import React, {useEffect, useState} from 'react';
import {Activity, Apple, BookOpen, CalendarDays, Check, ChevronRight, Crosshair, Dumbbell, Footprints, ListChecks, ListTodo, Moon, Play, Plus, Scale, Sun, Utensils} from 'lucide-react';
import {useFitness} from './store';
import {useFocus} from './focus';
import {useProfileDay} from './use-profile-day';
import type {CourseOverview} from './use-course-overview';
import {HABITS, habitProgress, habitStreak, monday, shiftDay, sumNutrients} from '@/lib/fitness/model';
import type {HabitId} from '@/lib/fitness/model';
import {dayDistance, eventDaySegment, minutesOf} from '@/lib/fitness/calendar';
import {studyStats, type StudyEvent} from '@/lib/fitness/academics';
import {dailyAnalytics, rate} from '@/lib/fitness/daily-analytics';
import {financeTotals, type FinanceState} from '@/lib/fitness/finance';
import {dailyWeights, weightChart} from '@/lib/fitness/weight-forecast';
import {WeightForecastPlot} from './weight-forecast-plot';
import styles from './home-dashboard.module.css';

const mint = '#76dadd';
const lavender = '#b69af0';
const prepDeadline = '2027-01-11';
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

function Metric({label, value, ratio, color, onClick}: {
  label: string; value: string; ratio: number | null; color: string; onClick: () => void;
}) {
  return <button className={styles.metric} onClick={onClick} aria-label={`${label}: ${value}`}>
    <span className={styles.metricRing}>
      <svg width="58" height="58" viewBox="0 0 58 58" aria-hidden="true">
        <circle cx="29" cy="29" r="28" className={styles.dialRim}/>
        <Arc size={58} radius={25} ratio={ratio ?? 0} color={color} width={2.75}/>
        <circle cx="29" cy="29" r="21.5" pathLength="60" strokeDasharray=".23 .77" className={styles.dialTicks}/>
        <path d="M29 6v5 M29 47v5 M6 29h5 M47 29h5" className={styles.dialTicks}/>
      </svg>
      <strong>{value}</strong>
    </span>
    <small>{label}</small>
  </button>;
}

function Agenda({events, time, today, go}: {events: StudyEvent[]; time: string; today: string; go: (id: string) => void}) {
  const focus = useFocus();
  const next = events.find(event => event.endTime > time);
  const other = events.filter(event => event !== next).slice(0, 2);
  const hasFocus = next?.kind === 'Study' || next?.kind === 'Library';
  const edit = (event: StudyEvent) => go('calendar?' + new URLSearchParams({event: event.id, date: today}));
  const start = (event: StudyEvent) => {
    if (focus.draft.status === 'idle') {
      const duration = Math.max(60, Math.min(7200, (minutesOf(event.endTime) - minutesOf(event.startTime)) * 60));
      focus.start({subject: event.subject || 'Other', topic: event.title, duration});
    }
    focus.setFull(true);
  };
  const more = events.length - other.length - Number(!!next);
  return <section className={`${styles.card} ${styles.agenda}`}>
    <div className={styles.cardHeader}>
      <h2><CalendarDays size={15}/> What’s next</h2>
      <button className={styles.softButton} onClick={() => go('calendar')}>
        Calendar{more > 0 && ` +${more}`}<ChevronRight size={11}/>
      </button>
    </div>
    {other.length > 0 && <ul className={styles.timeline}>
      {other.map(event => <li key={event.id}>
        <span className={styles.time}>{event.startTime}–{event.endTime}</span>
        <span className={styles.eventTitle}>{event.title}</span>
        <small>{event.endTime <= time ? 'Ended' : event.kind}</small>
      </li>)}
    </ul>}
    {next ? <div className={styles.nextEvent}>
      <strong><span className={styles.time}>{next.startTime}–{next.endTime}</span> · {next.title}</strong>
      <div className={styles.nextActions}>
        <span>{next.notes || next.subject}</span>
        {hasFocus && <button className={styles.softButton} onClick={() => start(next)}>
          <Play size={11}/>{focus.draft.status === 'idle' ? 'Start' : 'Open focus'}
        </button>}
        <button className={styles.actionLink} onClick={() => edit(next)}>Reschedule</button>
      </div>
    </div> : !events.length && <p className={styles.empty}>No events scheduled today.</p>}
  </section>;
}

function ExamRadar({today, go}: {today: string; go: (id: string) => void}) {
  const {data} = useFitness();
  const days = dayDistance(today, prepDeadline);
  const exams = data.studyEvents.filter(event => event.kind === 'Exam' && event.date >= today)
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime)).slice(0, 3);
  return <section className={`${styles.card} ${styles.radar}`}>
    <div className={styles.cardHeader}>
      <h2><Crosshair size={14}/> Academic exam radar</h2>
    </div>
    <div className={styles.deadline}>
      <div><small>Prep deadline</small><strong>{dateLabel(prepDeadline, {day: 'numeric', month: 'long', year: 'numeric'})}</strong></div>
      <span className={styles.deadlineBadge}>{days > 0 ? `${days} days left` : days === 0 ? 'Due today' : 'Deadline passed'}</span>
      <img className={styles.gearbox} src="/assets/home/gearbox.svg" width="54" height="36" alt=""/>
    </div>
    {exams.length ? <ul className={styles.exams}>
      {exams.map(event => {
        const tasks = data.academicTasks.filter(task => task.subject === event.subject);
        const progress = rate(tasks.filter(task => task.completed).length, tasks.length);
        return <li key={event.id}>
          <button onClick={() => go('academic-exams')}>
            <span className={styles.eventTitle}>{event.title}</span>
            <span className={styles.time}>{dateLabel(event.date, {day: 'numeric', month: 'short'})} · {dayDistance(today, event.date)}d{progress !== null && <> · <span title="Course task completion">{progress}%</span></>}</span>
          </button>
        </li>;
      })}
    </ul> : <button className={styles.emptyLink} onClick={() => go('academic-exams')}>View exam calendar <ChevronRight size={13}/></button>}
  </section>;
}

function NutritionPreview({today, go}: {today: string; go: (id: string) => void}) {
  const {data} = useFitness();
  const total = sumNutrients(data.entries.filter(entry => entry.date === today));
  const balance = Math.round(data.targets.calories - total.calories);
  return <section className={`${styles.card} ${styles.nutrition}`}>
    <div className={styles.nutritionSummary}>
      <h2><button className={styles.actionLink} onClick={() => go('nutrition')}><Utensils size={15} aria-hidden="true"/> Nutrition</button></h2>
      <strong>{formatNumber.format(Math.round(total.calories))} / {formatNumber.format(data.targets.calories)} <span>kcal</span></strong>
      <small>{formatNumber.format(Math.abs(balance))} kcal {balance < 0 ? 'over goal' : 'remaining'}</small>
      <span className={styles.macroLegend}>{macroRings.map(({key, label, color}) =>
        <span key={key} title={`${total[key].toFixed(1)} / ${data.targets[key]} g`}><i style={{backgroundColor: color}}/>{label}</span>
      )}</span>
    </div>
    <button className={styles.nutrientLink} aria-label="Vitamins & nutrients" onClick={() => go('nutrition-nutrients')}>
      <span>Vitamins &amp;<br/>nutrients</span><ChevronRight size={12}/>
    </button>
    <button className={styles.nutritionWheel} aria-label="Open Nutrition and macro goal progress" onClick={() => go('nutrition')}>
      <svg width="88" height="88" viewBox="0 0 88 88" aria-hidden="true">
        {macroRings.map(({key, color}, i) =>
          <Arc key={key} size={88} radius={40 - 7 * i} ratio={total[key] / Math.max(1, data.targets[key])} color={color}/>
        )}
      </svg>
    </button>
  </section>;
}

function WeightSnapshot({today, go}: {today: string; go: (id: string) => void}) {
  const {data} = useFitness();
  const weights = dailyWeights(data.measurements, today);
  const plot = weightChart(weights, today, shiftDay(today, -14), data.targets.weight, 144, 45, data.targets.weightPaceGuide);
  const current = weights.at(-1);
  const weekStart = weights.find(weight => weight.date >= monday(today));
  const delta = current && weekStart && current.date !== weekStart.date ? current.weight - weekStart.weight : null;
  return <button className={`${styles.card} ${styles.weight}`} onClick={() => go('body-weight')}>
    <span className={styles.weightSummary}>
      <span className={styles.weightTitle}><Scale size={14}/> Body weight</span>
      <strong>{current?.weight.toFixed(1) ?? '—'} <small>kg</small></strong>
      {delta !== null && <small className={styles.weightDelta}>{delta > 0 ? '+' : delta < 0 ? '−' : ''}{Math.abs(delta).toFixed(1)} kg this week</small>}
    </span>
    <span className={styles.weightChart}>
      {plot.actual.length ? <WeightForecastPlot plot={plot} compact showArea width={144} height={45}/> : <small>No recent weigh-ins</small>}
      {current && plot.actual.length > 0 && <small className={styles.weightCallout}>{current.weight.toFixed(1)} kg</small>}
      {plot.trend && <small className={styles.weightGuide}>−1 kg/week guide</small>}
    </span>
  </button>;
}

function DailySnapshot({today, go}: {today: string; go: (id: string) => void}) {
  const {data} = useFitness();
  const progress = habitProgress(data.habitLogs, today, data.customHabits);
  const definitions = HABITS.concat(data.customHabits).filter(habit => !habit.startDate || habit.startDate <= today);
  const logs = new Map(data.habitLogs.filter(log => log.date === today).map(log => [log.habitId, log.value]));
  const analytics = dailyAnalytics(data, today, today, today);
  const score = analytics && (analytics.taskTotal || progress.logged)
    ? rate(analytics.taskCompleted + progress.completed, analytics.taskTotal + progress.total) : null;
  const best = Math.max(0, ...definitions.map(habit => habitStreak(data.habitLogs, habit.id, today, data.customHabits)));
  return <div className={styles.daily}>
    <section className={`${styles.card} ${styles.habits}`}>
      <div className={styles.cardHeader}><h2>Daily habits</h2><small>{progress.completed} of {progress.total} completed</small></div>
      <div className={styles.habitStrip} aria-label="Daily habit progress">
        {definitions.map(habit => {
          const Icon = habitIcons[habit.id] ?? ListChecks;
          const done = (logs.get(habit.id) ?? 0) >= habit.target;
          return <button key={habit.id} data-completed={done}
            aria-label={`${habit.label}: ${done ? 'completed' : 'not completed'}`}
            onClick={() => go('my-tasks-habit-details?' + new URLSearchParams({habit: habit.id}))}>
            <Icon size={16}/>{done && <Check size={9} className={styles.habitCheck}/>}
          </button>;
        })}
      </div>
    </section>
    <button className={`${styles.card} ${styles.performance}`} onClick={() => go('my-tasks-analytics')}>
      <span className={styles.performanceTitle}>Daily performance index</span>
      <span className={styles.performanceBody}>
        <span className={styles.indexRing} title="Share of today's tasks and habits completed">
          <svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true">
            <Arc size={46} radius={19} ratio={(score ?? 0) / 100} color="#8db8f7" width={2.75}/>
          </svg>
          <strong>{score === null ? '—' : `${score}%`}</strong>
        </span>
        <span><b>{best} day{best === 1 ? '' : 's'}</b><small>Best habit streak</small></span>
      </span>
    </button>
  </div>;
}

export default function FigmaMobileHome({go, finance, overview}: {
  overview: CourseOverview; go: (id: string) => void; finance: FinanceState | null;
}) {
  const {data, demo, online, openAuth} = useFitness();
  const today = useProfileDay(data.targets.timezone);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: data.targets.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(now));
  const events = data.studyEvents.flatMap(event => {
    const segment = eventDaySegment(event, today, data.targets.timezone);
    return segment ? [segment] : [];
  }).sort((a, b) => a.startTime.localeCompare(b.startTime));
  const study = studyStats(data.studySessions, today);
  const habits = habitProgress(data.habitLogs, today, data.customHabits);
  const week = monday(today);
  const sessions = data.workouts.filter(workout => workout.status === 'completed' && workout.date >= week && workout.date <= today).length;
  const balance = finance?.budget ? financeTotals(finance, today) : null;
  const widgets = (data.targets.homeWidgets ?? 'nutrition,weight,habits').split(',');
  const quote = data.targets.quote ?? 'Every action you take is a vote for the type of person you wish to become.';

  return <div className={`fm-home ${styles.dashboard}`} data-figma-node="2:220">
    <header className={styles.header}>
      <p className={styles.dateBadge}>{dateLabel(today, {weekday: 'short', day: 'numeric', month: 'long', year: 'numeric'})}</p>
      <div className={styles.titleRow}>
        <h1>Today</h1>
        {quote && (quote.length > 96
          ? <details className={styles.quote}>
              <summary><span>{quote}</span><ChevronRight size={14} aria-hidden="true"/></summary>
            </details>
          : <p className={styles.quote}>{quote}</p>)}
      </div>
      <div className={styles.headerMeta}><span>Your personal workspace</span>
        {demo ? <button className={styles.status} onClick={openAuth}>Demo · Sign in <ChevronRight size={10}/></button>
          : <span className={styles.status} data-online={online}><i/> System status · {online ? 'Online' : 'Offline'}</span>}
      </div>
    </header>
    <div className={styles.metrics}>
      <Metric label="Study" value={`${(study.week / 3600).toFixed(1)}h`} ratio={overview.goal > 0 ? overview.ratio : null} color={mint} onClick={() => go('academics')}/>
      <Metric label="Budget" value={balance ? `${Math.round(balance.safe / 100)}€` : '—'} ratio={balance && finance ? balance.spent / finance.budget : null} color={lavender} onClick={() => go('financials')}/>
      <Metric label="Workout" value={`${sessions}/${data.targets.weeklyWorkouts}`} ratio={data.targets.weeklyWorkouts > 0 ? sessions / data.targets.weeklyWorkouts : null} color={mint} onClick={() => go('training')}/>
      {widgets.includes('habits') && <Metric label="Habits" value={`${habits.completed}/${habits.total}`} ratio={habits.total > 0 ? habits.percent / 100 : null} color="#83dccb" onClick={() => go('my-tasks-habits')}/>}
    </div>
    <div className={styles.quickActions}>
      <button onClick={() => go('my-tasks')}><ListTodo size={16}/> Tasks &amp; Habits <ChevronRight size={14}/></button>
      <button onClick={() => go('nutrition-log')}><Utensils size={15}/> Log Nutrition <Plus size={15}/></button>
    </div>
    <Agenda events={events} time={time} today={today} go={go}/>
    {widgets.includes('nutrition') && <NutritionPreview today={today} go={go}/>}
    <ExamRadar today={today} go={go}/>
    {widgets.includes('weight') && <WeightSnapshot today={today} go={go}/>}
    {widgets.includes('habits') && <DailySnapshot today={today} go={go}/>}
  </div>;
}
