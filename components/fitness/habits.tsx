'use client';

import React, {useEffect, useId, useMemo, useState} from 'react';
import {Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';
import {Check, CheckCheck, Footprints, ListTodo, Moon, Plus, Sun, Sunrise, Trash2, TrendingUp} from 'lucide-react';
import {useFitness} from './store';
import {AddHabit} from './custom-habit';
import {Blank, Button, DateControl, IconButton, Modal, Panel, PanelHead, Ring} from './common';
import {HABITS, HabitId, Todo, dayKey, formatNumber, habitLogId, habitProgress, habitSeries, habitStreak, shiftDay, shortDate, uid} from '@/lib/fitness/model';

type ChartPoint = {date:string; value:number|null; logged?:number; total?:number};
const periods = ['Morning', 'Daytime', 'Evening'] as const;
const periodIcons = {Morning: Sunrise, Daytime: Sun, Evening: Moon};
const descriptions:Record<HabitId,string> = {
  prayer_am: 'Take a moment to pray in the morning',
  prayer_pm: 'Take a moment to pray before bed',
  pushups: '5 reps · as soon as you wake up',
  pullups: '5 reps · as soon as you wake up',
  supplements_am: 'Your morning supplements',
  supplements_pm: 'Your nighttime supplements',
  healthy_eating: 'Make nourishing choices throughout the day',
  steps: 'Your daily movement goal',
};

function HabitChart({points, target, unit, label, color = '#b58900'}:{points:ChartPoint[]; target:number; unit:string; label:string; color?:string}) {
  const gradientId = `habit-${useId().replace(/:/g, '')}`;
  const recorded = points.filter(point => point.value !== null);
  const max = Math.max(target, ...recorded.map(point => point.value ?? 0));
  const valueLabel = (value:number|null) => value === null ? 'Not logged' : unit === 'done' ? value >= 1 ? 'Complete' : 'Not complete' : `${formatNumber(value, unit === '%' ? 0 : 1)} ${unit}`;
  if (!recorded.length) return <div className="habit-chart-empty"><TrendingUp size={26} aria-hidden="true"/><h3>No entries in this period</h3><p>Check off a habit or save your steps to start your graph. Unlogged days stay blank.</p></div>;
  return <>
    <div className="habit-chart" role="img" aria-label={`${label}. ${recorded.length} logged days. Latest recorded value: ${valueLabel(recorded.at(-1)?.value ?? null)}. Exact values are available in the chart data below.`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{top:20, right:12, left:0, bottom:3}}>
          <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={.16}/><stop offset="100%" stopColor={color} stopOpacity={.015}/></linearGradient></defs>
          <CartesianGrid vertical={false} stroke="#dde4d8" strokeDasharray="3 5"/>
          <XAxis dataKey="date" tickFormatter={shortDate} minTickGap={40} tick={{fill:'#687267',fontSize:12}} axisLine={false} tickLine={false}/>
          <YAxis domain={[0, max]} width={44} allowDecimals={unit === '%'} tickFormatter={value => value >= 1000 ? `${formatNumber(value/1000,1)}k` : formatNumber(value)} tick={{fill:'#687267',fontSize:12}} axisLine={false} tickLine={false}/>
          <ReferenceLine y={target} stroke="#95a785" strokeDasharray="5 5"/>
          <Tooltip filterNull={false} content={({active,payload,label:date}) => {
            if (!active || !payload?.length) return null;
            const point = payload[0].payload as ChartPoint;
            return <div className="habit-chart-tooltip"><b>{shortDate(String(date))}</b><span>{valueLabel(point.value)}</span>{point.logged !== undefined && <small>{point.logged} of {point.total ?? HABITS.length} habits recorded</small>}</div>;
          }}/>
          <Area type="linear" dataKey="value" stroke={color} strokeWidth={2.5} fill={`url(#${gradientId})`} connectNulls={false} dot={{r:3, fill:color, stroke:'#fafbf9', strokeWidth:1.5}} activeDot={{r:5}} isAnimationActive={false}/>
        </AreaChart>
      </ResponsiveContainer>
    </div>
    <details className="habit-chart-data"><summary>View chart data</summary><div><table><caption>{label}</caption><thead><tr><th scope="col">Date</th><th scope="col">Recorded</th><th scope="col">Goal</th></tr></thead><tbody>{points.map(point => <tr key={point.date}><th scope="row">{shortDate(point.date)}</th><td>{valueLabel(point.value)}</td><td>{valueLabel(target)}</td></tr>)}</tbody></table></div></details>
  </>;
}

export default function HabitsView() {
  const {data, save, remove, busy, ready} = useFitness();
  const [today, setToday] = useState(() => dayKey(new Date(), data.targets.timezone));
  // A null selection follows today, including when the page stays open past midnight.
  const [selectedDate, setSelectedDate] = useState<string|null>(null);
  const instance=useId();
  const [customDrafts,setCustomDrafts]=useState<Record<string,string>>({});
  const [stepDrafts, setStepDrafts] = useState<Record<string,string>>({});
  const [todoText, setTodoText] = useState('');
  const [filter, setFilter] = useState<'all'|'active'|'done'>('all');
  const [deleteTodo, setDeleteTodo] = useState<Todo|null>(null);
  const [period, setPeriod] = useState<7|30>(7);
  const [chartHabit, setChartHabit] = useState<HabitId>('steps');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    const update = () => setToday(dayKey(new Date(), data.targets.timezone));
    update();
    const timer = window.setInterval(update, 30000);
    window.addEventListener('focus', update);
    document.addEventListener('visibilitychange', update);
    return () => {window.clearInterval(timer);window.removeEventListener('focus', update);document.removeEventListener('visibilitychange', update);};
  }, [data.targets.timezone]);

  const date = selectedDate && selectedDate <= today ? selectedDate : today;
  const disabled = busy || !ready;
  const daily = habitProgress(data.habitLogs, date,data.customHabits);
  const currentSteps = data.habitLogs.find(log => log.date === date && log.habitId === 'steps');
  const stepsText = stepDrafts[date] ?? (currentSteps ? String(currentSteps.value) : '');
  const stepsValid = /^\d+$/.test(stepsText.trim()) && Number(stepsText) <= 100000;
  const stepsChanged = stepsText !== '' && (!currentSteps || Number(stepsText) !== currentSteps.value);
  const activeTodos = data.todos.filter(todo => !todo.completed).length;
  const todos = [...data.todos].filter(todo => filter === 'all' || (filter === 'done' ? todo.completed : !todo.completed)).sort((a,b) => Number(a.completed)-Number(b.completed) || b.createdAt-a.createdAt);
  const habit = HABITS.concat(data.customHabits).find(item => item.id === chartHabit)??HABITS.find(item=>item.id==='steps')!;
  const overallPoints = useMemo(() => Array.from({length:period}, (_, index) => {
    const entryDate = shiftDay(date, index - period + 1);
    const progress = habitProgress(data.habitLogs, entryDate,data.customHabits);
    return {date:entryDate, value:progress.logged ? progress.percent : null, logged:progress.logged,total:progress.total};
  }), [data.habitLogs,data.customHabits,date,period]);
  const individualPoints = habitSeries(data.habitLogs, habit.id, date, period,data.customHabits);
  const overallRecorded = overallPoints.filter(point => point.value !== null);
  const average = overallRecorded.length ? overallRecorded.reduce((sum, point) => sum + (point.value ?? 0), 0) / overallRecorded.length : null;
  const individualRecorded = individualPoints.filter(point => point.value !== null);
  const goalDays = individualRecorded.filter(point => point.completed).length;
  const chartUnit = habit.target === 1 ? 'done' : habit.unit;

  function selectDate(value:string) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value) && value <= today) {
      setSelectedDate(value === today ? null : value);
      setFeedback('');
    }
  }

  async function recordHabit(id:HabitId, value:number) {
    if (disabled || date > dayKey(new Date(),data.targets.timezone)) return false;
    const definition=HABITS.concat(data.customHabits).find(h=>h.id===id);
    if(!definition||(definition.startDate&&date<definition.startDate)||!Number.isInteger(value)||value<0||value>100000)return false;
    const succeeded = await save('habitLogs', {id:habitLogId(date,id), date, habitId:id, value});
    if (succeeded) {
      if(id.startsWith('custom-'))setCustomDrafts(previous=>{const next={...previous};delete next[`${date}_${id}`];return next;});
      if (id === 'steps') setStepDrafts(previous => {const next = {...previous};delete next[date];return next;});
      const item = HABITS.concat(data.customHabits).find(item => item.id === id)!;
      setFeedback(`${item.label} ${value >= item.target ? 'completed' : 'updated'} for ${shortDate(date)}.`);
    }
    if(!succeeded)setFeedback('Could not save the habit. Retry.');
    return succeeded;
  }

  async function addTodo(event:React.FormEvent) {
    event.preventDefault();
    const text = todoText.trim();
    if (disabled || !text) return;
    if (await save('todos', {id:uid(), text, completed:false, createdAt:Date.now()})) {
      setTodoText('');
      if (filter === 'done') setFilter('all');
      setFeedback('Task added.');
    }
  }

  async function toggleTodo(todo:Todo) {
    if (disabled) return;
    if (await save('todos', {...todo, completed:!todo.completed})) setFeedback(todo.completed ? 'Task marked as active.' : 'Task completed.');
  }

  if (!ready) return <Panel><Blank title="Loading your habits" description="Your daily checklist and tasks will be ready in a moment."/></Panel>;

  return <div className="habits-page">
    <div className="page-title"><div><p className="eyebrow">Small actions. A stronger everyday.</p><h2>Habits & to-dos</h2></div><div className="habits-date-actions">{date !== today && <Button secondary small onClick={() => selectDate(today)}>Today</Button>}<DateControl date={date} onChange={selectDate} today={today}/><AddHabit/></div></div>
    <div className="habits-top-grid">
      <Panel className="habit-checklist-panel">
        <PanelHead title={date === today ? 'Your daily checklist' : `Checklist · ${shortDate(date)}`} kicker="Build your rhythm" action={<span className="tag">{date === today ? 'Today' : shortDate(date)}</span>}/>
        <div className="habit-daily-summary"><Ring value={daily.completed} total={daily.total} size={100}><b>{daily.completed}<span>/{daily.total}</span></b><span>complete</span></Ring><div><h3>{daily.completed === daily.total ? 'A full day of good habits.' : daily.completed ? 'Keep your momentum.' : 'Start with one small win.'}</h3><p>{daily.completed === daily.total ? 'Every daily goal is checked off.' : `${daily.total - daily.completed} ${daily.total - daily.completed === 1 ? 'habit' : 'habits'} left for ${date === today ? 'today' : 'this day'}.`}</p><span className="habit-timezone">Day follows {data.targets.timezone.replaceAll('_',' ')}</span></div></div>
        <div className="habit-groups">{periods.map(group => {
          const Icon = periodIcons[group];
          return <section className="habit-group" key={group} aria-label={`${group} habits`}><h3><Icon size={17} aria-hidden="true"/>{group}<span>{group === 'Morning' ? 'Begin well' : group === 'Daytime' ? 'Keep moving' : 'Wind down'}</span></h3><div>{HABITS.concat(data.customHabits).filter(item => item.period === group && (!item.startDate || item.startDate <= date)).map(item => {
            const log = data.habitLogs.find(log => log.date === date && log.habitId === item.id);
            const complete = !!log && log.value >= item.target;
            return <div className={`habit-item ${complete ? 'is-complete' : ''}`} key={item.id}>
              <label className="habit-item-main"><span className="habit-check"><input type="checkbox" checked={complete} disabled={disabled || item.id==='steps'||(item.id.startsWith('custom-')&&item.target>1)} onChange={() => {if(item.id!=='steps'&&(!item.id.startsWith('custom-')||item.target===1))void recordHabit(item.id, complete ? 0 : item.target);}} aria-label={`Mark ${item.label} ${complete ? 'incomplete' : 'complete'}`}/><span aria-hidden="true">{complete && <Check size={17} strokeWidth={2.5}/>}</span></span><span className="habit-item-copy"><b>{item.label}</b><small>{item.id==='steps'?'Log your actual step count below.':descriptions[item.id] || item.target + " " + item.unit}</small></span><span className={`habit-item-status ${complete ? 'done' : ''}`}>{complete ? 'Done' : log ? 'In progress' : 'To do'}</span></label>
              {item.id.startsWith('custom-')&&item.target>1&&(()=>{const key=`${date}_${item.id}`,value=customDrafts[key]??(log?String(log.value):''),valid=/^\d+$/.test(value.trim())&&Number(value)<=100000;return <form className="habit-steps-form" onSubmit={event=>{event.preventDefault();if(valid)void recordHabit(item.id,Number(value));}}><label className="habit-steps-input"><input id={`habit-value-${item.id}`} aria-label={`Daily ${item.label} value`} type="number" inputMode="numeric" min={0} max={100000} step={1} required value={value} disabled={disabled} onChange={event=>setCustomDrafts(old=>({...old,[key]:event.target.value}))}/><span>/ {item.target} {item.unit}</span></label><Button secondary small type="submit" disabled={disabled||!valid||Number(value)===log?.value}>Save value</Button><small>{log?`${log.value} ${item.unit} saved`:'Not logged yet'}</small></form>;})()}
              {item.id === 'steps' && <form className="habit-steps-form" onSubmit={event => {event.preventDefault();if(stepsValid) void recordHabit('steps',Number(stepsText));}}><label className="habit-steps-input"><Footprints size={17} aria-hidden="true"/><input id="habit-value-steps" aria-label="Daily steps" type="number" inputMode="numeric" min={0} max={100000} step={1} required placeholder="0" value={stepsText} disabled={disabled} onChange={event => setStepDrafts(previous => ({...previous,[date]:event.target.value}))}/><span>/ 10,000</span></label><Button secondary small type="submit" disabled={disabled || !stepsValid || !stepsChanged}>Save steps</Button><div className="habit-steps-track" role="progressbar" aria-label="Saved daily steps" aria-valuemin={0} aria-valuemax={10000} aria-valuenow={Math.min(currentSteps?.value ?? 0,10000)} aria-valuetext={`${formatNumber(currentSteps?.value ?? 0)} of 10,000 steps`}><span style={{width:`${Math.min(100,(currentSteps?.value ?? 0)/100)}%`}}/></div><small>{stepsText && !stepsValid ? 'Enter a whole number from 0 to 100,000.' : currentSteps ? `${formatNumber(currentSteps.value)} saved${currentSteps.value >= 10000 ? ' · daily goal reached' : ` · ${formatNumber(10000-currentSteps.value)} to go`}` : 'Add your steps whenever you like.'}</small></form>}
            </div>;
          })}</div></section>;
        })}</div>
      </Panel>
      <Panel className="habit-todos-panel">
        <PanelHead title="Get it off your mind" kicker="Your to-do list" action={<ListTodo size={21} className="green" aria-hidden="true"/>}/>
        <p className="habit-todo-intro">Write it down, get it done, cross it off.</p>
        <form className="habit-todo-form" onSubmit={addTodo}><label className="sr-only" htmlFor={`${instance}-habit-new-todo`}>New task</label><input id={`${instance}-habit-new-todo`} type="text" placeholder="What do you need to do?" value={todoText} maxLength={500} disabled={disabled} onChange={event => setTodoText(event.target.value)} autoComplete="off"/><Button type="submit" disabled={disabled || !todoText.trim()} aria-label="Add task"><Plus size={18}/><span>Add</span></Button></form>
        <div className="habit-todo-toolbar"><span>{activeTodos} {activeTodos === 1 ? 'task' : 'tasks'} left</span><div className="habit-filter" role="group" aria-label="Filter tasks">{(['all','active','done'] as const).map(value => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{value === 'all' ? 'All' : value === 'active' ? 'Active' : 'Done'}</button>)}</div></div>
        <ul className="habit-todo-list">{todos.map(todo => <li key={todo.id} className={todo.completed ? 'is-complete' : ''}><label><span className="habit-check"><input type="checkbox" checked={todo.completed} disabled={disabled} onChange={() => void toggleTodo(todo)} aria-label={`${todo.completed ? 'Reopen' : 'Complete'} task: ${todo.text}`}/><span aria-hidden="true">{todo.completed && <Check size={17} strokeWidth={2.5}/>}</span></span><span className="habit-todo-text">{todo.text}</span></label><IconButton label={`Delete task: ${todo.text}`} disabled={disabled} onClick={() => setDeleteTodo(todo)}><Trash2 size={16}/></IconButton></li>)}</ul>
        {!todos.length && <div className="habit-todo-empty"><CheckCheck size={30} aria-hidden="true"/><h3>{filter === 'done' ? 'Your wins will appear here' : filter === 'active' && data.todos.length ? 'All caught up' : 'A little room to focus'}</h3><p>{filter === 'done' ? 'Check off a task when it is finished.' : filter === 'active' && data.todos.length ? 'Every task is crossed off. Enjoy the clear list.' : 'Add your first task above. Your list stays with you from day to day.'}</p></div>}
        {!!data.todos.length && <p className="habit-todo-footnote">Check a completed task again to bring it back. Tasks carry over until you finish them.</p>}
      </Panel>
    </div>
    <div className="habit-trends-heading"><div><p className="eyebrow">See your consistency grow</p><h2>Every check-in counts</h2></div><div className="habit-filter habit-period-filter" role="group" aria-label="Graph period">{([7,30] as const).map(days => <button key={days} type="button" aria-pressed={period === days} onClick={() => setPeriod(days)}>{days} days</button>)}</div></div>
    <div className="habit-chart-grid">
      <Panel><PanelHead title="Daily habit completion" kicker={`${shortDate(shiftDay(date,1-period))} – ${shortDate(date)}`}/><div className="habit-chart-headline"><span className="big-number">{average === null ? '—' : formatNumber(average)}<small>%</small></span><p>Average on logged days<br/><small>{overallRecorded.length} of {period} days recorded</small></p></div><HabitChart points={overallPoints} target={100} unit="%" label="Daily habit completion"/><p className="habit-chart-note">Each completed habit counts equally toward the daily goals active on that date. A day appears once you log a habit; gaps mean no entries.</p></Panel>
      <Panel><div className="habit-detail-chart-heading"><PanelHead title="One habit at a time" kicker="Your daily progress"/><label className="sr-only" htmlFor={`${instance}-habit-chart-select`}>Habit to graph</label><select id={`${instance}-habit-chart-select`} value={habit.id} onChange={event => setChartHabit(event.target.value as HabitId)}>{HABITS.concat(data.customHabits).map(item => <option value={item.id} key={item.id}>{item.label}</option>)}</select></div><div className="habit-chart-headline"><span className="big-number">{individualRecorded.length ? goalDays : '—'}<small>days</small></span><p>Goal reached in this period<br/><small>{habitStreak(data.habitLogs,habit.id,date,data.customHabits)} day current streak</small></p></div><HabitChart points={individualPoints} target={habit.target} unit={chartUnit} label={`${habit.label} progress`} color="#c86a3c"/><p className="habit-chart-note">{habit.target === 1 ? 'Dashed line: habit completed (1).' : `Dashed line: ${formatNumber(habit.target)} ${chartUnit} daily goal.`} Gaps are unlogged days; zero means you recorded no progress.</p></Panel>
    </div>
    <p className="sr-only" role="status" aria-live="polite">{feedback}</p>
    <Modal open={!!deleteTodo} onClose={() => {if (!busy) setDeleteTodo(null);}} title="Delete this task?" description="This removes the task from your list."><p className="habit-delete-text">{deleteTodo?.text}</p><div className="form-actions"><Button secondary onClick={() => setDeleteTodo(null)} disabled={busy}>Keep task</Button><Button disabled={busy} onClick={async () => {if (deleteTodo && await remove('todos',deleteTodo.id)) {setDeleteTodo(null);setFeedback('Task deleted.');}}}>Delete task</Button></div></Modal>
  </div>;
}
