'use client';
import {useDesktop} from './use-desktop';

import React, {useEffect, useId, useMemo, useState} from 'react';
import {Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';
import {Check, CheckCheck, ChevronRight, ListTodo, Plus, Trash2, TrendingUp} from 'lucide-react';
import {useFitness} from './store';
import {useProfileDay} from './use-profile-day';
import {AddHabit} from './custom-habit';
import {Blank, Button, DateControl, IconButton, Modal, Panel, PanelHead} from './common';
import {HABITS, HabitId, Todo, dayKey, formatNumber, habitLogId, habitProgress, habitSeries, habitStreak, shiftDay, shortDate, uid} from '@/lib/fitness/model';

import {habitMonth} from '@/lib/fitness/daily-analytics';
import styles from './habit-checklist.module.css';

type ChartPoint = {date:string; value:number|null; logged?:number; total?:number};
const periods = ['Morning', 'Daytime', 'Evening'] as const;

type HabitsViewProps = {
  initialEditor?: string;
  openDetail?: (id: HabitId) => void;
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

export default function HabitsView({initialEditor, openDetail}: HabitsViewProps) {
  const {data, save, remove, busy, ready} = useFitness();
  const today = useProfileDay(data.targets.timezone);
  // A null selection follows today, including when the page stays open past midnight.
  const desktop=useDesktop();
  const [selectedDate, setSelectedDate] = useState<string|null>(null);
  const instance=useId();
  const [drafts, setDrafts] = useState<Record<string,string>>({});
  const [editor, setEditor] = useState(initialEditor);
  useEffect(() => {
    setEditor(initialEditor);
    if (!initialEditor) return;
    const frame = requestAnimationFrame(() => {
      const field = document.getElementById('habit-value-'+initialEditor);
      field?.scrollIntoView({block:'center'});
      field?.focus({preventScroll:true});
    });
    return () => cancelAnimationFrame(frame);
  }, [initialEditor]);

  const [todoText, setTodoText] = useState('');
  const [filter, setFilter] = useState<'all'|'active'|'done'>('all');
  const [deleteTodo, setDeleteTodo] = useState<Todo|null>(null);
  const [period, setPeriod] = useState<7|30>(7);
  const [chartHabit, setChartHabit] = useState<HabitId>('steps');
  const [feedback, setFeedback] = useState('');

  const date = selectedDate && selectedDate < today && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate) && Number.isFinite(Date.parse(selectedDate)) ? selectedDate : today;
  const disabled = busy || !ready;
  const daily = habitProgress(data.habitLogs, date,data.customHabits);
  const activeHabits = HABITS.concat(data.customHabits).filter(item => !item.startDate || item.startDate <= date);
  const logs = new Map(data.habitLogs.filter(log => log.date === date).map(log => [log.habitId, log]));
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

  function showChecklist() {
    requestAnimationFrame(()=>{
      const heading=document.getElementById(`${instance}-heading`);
      heading?.scrollIntoView({block:'start'});
      heading?.focus({preventScroll:true});
    });
  }

  function selectDate(value:string, jump=false) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value) && value <= today) {
      const selected = value === today ? null : value;
      setSelectedDate(selected);
      setEditor(undefined);
      setFeedback('');
      if (jump) showChecklist();
    }
  }

  async function recordHabit(id:HabitId, value:number) {
    if (disabled || (!selectedDate && date !== dayKey(new Date(),data.targets.timezone))) return false;
    const definition=HABITS.concat(data.customHabits).find(h=>h.id===id);
    if(!definition||(definition.startDate&&date<definition.startDate)||!Number.isInteger(value)||value<0||value>100000)return false;
    const succeeded = await save('habitLogs', {id:habitLogId(date,id), date, habitId:id, value});
    if (succeeded) {
      setEditor(current => current === id ? undefined : current);
      setDrafts(previous => {
        const next = {...previous};
        delete next[`${date}_${id}`];
        return next;
      });
      setFeedback(`${definition.label} saved for ${shortDate(date)}.`);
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

  const checklist = <section className={styles.checklist} aria-labelledby={`${instance}-heading`}>
    <header className={styles.heading}>
      <div>
        <h2 id={`${instance}-heading`} tabIndex={-1}>{date === today ? 'Today’s habits' : `Habits · ${shortDate(date)}`}</h2>
        <span>{daily.completed} of {daily.total} complete</span>
      </div>
      {date===today?<AddHabit/>:<button className={styles.historyLink} type="button" onClick={()=>selectDate(today,true)}>Today</button>}
    </header>
    <progress className={styles.progress} aria-label="Habits completed" value={daily.completed} max={daily.total || 1}/>
    {periods.map(group => <section className={styles.group} key={group} aria-label={`${group} habits`}>
      <h3>{group}</h3>
      {activeHabits.filter(item => item.period === group).map(item => {
        const log = logs.get(item.id);
        const complete = log !== undefined && log.value >= item.target;
        const numeric = item.id === 'steps' || (item.id.startsWith('custom-') && item.target > 1);
        const key = `${date}_${item.id}`;
        const value = drafts[key] ?? (log ? String(log.value) : '');
        const valid = /^\d+$/.test(value.trim()) && Number(value) <= 100000;
        const expanded = editor === item.id;
        const editorId = `${instance}-value-${item.id}`;
        const recordLabel = log ? formatNumber(log.value) : '—';
        return <div className={styles.row} key={item.id}>
          {numeric ? <button type="button" className={styles.numeric} aria-expanded={expanded} aria-controls={editorId}
              onClick={() => setEditor(expanded ? undefined : item.id)}>
              <span>{item.label}</span>
              <small>{recordLabel} / {formatNumber(item.target)}{item.id === 'steps' ? '' : ` ${item.unit}`}</small>
            </button> : <button type="button" className={styles.toggle} role="checkbox" aria-checked={complete} disabled={disabled}
            onClick={() => void recordHabit(item.id, complete ? 0 : item.target)}>
            <span>{item.label}</span>
            <span className={styles.checkMark} aria-hidden="true">{complete && <Check size={14} strokeWidth={2.75}/>}</span>
          </button>}
          {openDetail && date===today && <button type="button" className={`habit-summary-link ${styles.detail}`} aria-label={`${item.label} details`}
            onClick={() => openDetail(item.id)}><span className="sr-only">{item.label}</span><ChevronRight size={16} aria-hidden="true"/></button>}
          {numeric && <form hidden={!expanded} id={editorId} className={styles.editor} onSubmit={event => {
            event.preventDefault();
            if (valid && Number(value) !== log?.value) void recordHabit(item.id, Number(value));
          }}>
            <label htmlFor={`habit-value-${item.id}`}>{item.label} · {item.unit}</label>
            <div>
              <input id={`habit-value-${item.id}`} aria-label={item.id === 'steps' ? 'Daily steps' : `Daily ${item.label} value`}
                type="number" inputMode="numeric" min={0} max={100000} step={1} required value={value} disabled={disabled}
                onChange={event => setDrafts(previous => ({...previous, [key]:event.target.value}))}/>
              <Button secondary type="submit" disabled={disabled || !valid || Number(value) === log?.value}>
                {item.id === 'steps' ? 'Save steps' : 'Save value'}
              </Button>
            </div>
            <small>{value && !valid ? 'Enter a whole number from 0 to 100,000.' : log ? `${formatNumber(log.value)} ${item.unit} saved` : 'No value logged'}</small>
            <progress className={styles.progress} aria-label={'Saved '+item.label} value={Math.min(log?.value??0,item.target)} max={item.target}/>
          </form>}
        </div>;
      })}
    </section>)}
    <p className={styles.feedback} role="status">{feedback}</p>
  </section>;

  const dates = <div className="habits-date-actions">

    <DateControl date={date} onChange={selectDate} today={today}/>
  </div>;

  const past = <>
      <Panel className="habit-todos-panel">
        <PanelHead title="Personal to-dos" action={<ListTodo size={21} className="green" aria-hidden="true"/>}/>
        <form className="habit-todo-form" onSubmit={addTodo}><label className="sr-only" htmlFor={`${instance}-habit-new-todo`}>New task</label><input id={`${instance}-habit-new-todo`} type="text" placeholder="What do you need to do?" value={todoText} maxLength={500} disabled={disabled} onChange={event => setTodoText(event.target.value)} autoComplete="off"/><Button type="submit" disabled={disabled || !todoText.trim()} aria-label="Add task"><Plus size={18}/><span>Add</span></Button></form>
        <div className="habit-todo-toolbar"><span>{activeTodos} {activeTodos === 1 ? 'task' : 'tasks'} left</span><div className="habit-filter" role="group" aria-label="Filter tasks">{(['all','active','done'] as const).map(value => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{value === 'all' ? 'All' : value === 'active' ? 'Active' : 'Done'}</button>)}</div></div>
        <ul className="habit-todo-list">{todos.map(todo => <li key={todo.id} className={todo.completed ? 'is-complete' : ''}><label><span className="habit-check"><input type="checkbox" checked={todo.completed} disabled={disabled} onChange={() => void toggleTodo(todo)} aria-label={`${todo.completed ? 'Reopen' : 'Complete'} task: ${todo.text}`}/><span aria-hidden="true">{todo.completed && <Check size={17} strokeWidth={2.5}/>}</span></span><span className="habit-todo-text">{todo.text}</span></label><IconButton label={`Delete task: ${todo.text}`} disabled={disabled} onClick={() => setDeleteTodo(todo)}><Trash2 size={16}/></IconButton></li>)}</ul>
        {!todos.length && <div className="habit-todo-empty"><CheckCheck size={30} aria-hidden="true"/><h3>{filter === 'done' ? 'Your wins will appear here' : filter === 'active' && data.todos.length ? 'All caught up' : 'A little room to focus'}</h3><p>{filter === 'done' ? 'Check off a task when it is finished.' : filter === 'active' && data.todos.length ? 'Every task is crossed off. Enjoy the clear list.' : 'Add your first task above. Your list stays with you from day to day.'}</p></div>}
        {!!data.todos.length && <p className="habit-todo-footnote">Check a completed task again to bring it back. Tasks carry over until you finish them.</p>}
      </Panel>
    <div className="habit-trends-heading"><div><h2>Habit trends</h2></div><div className="habit-filter habit-period-filter" role="group" aria-label="Graph period">{([7,30] as const).map(days => <button key={days} type="button" aria-pressed={period === days} onClick={() => setPeriod(days)}>{days} days</button>)}</div></div>
    <div className="habit-chart-grid">
      <Panel><PanelHead title="Daily habit completion" kicker={`${shortDate(shiftDay(date,1-period))} – ${shortDate(date)}`}/><div className="habit-chart-headline"><span className="big-number">{average === null ? '—' : formatNumber(average)}<small>%</small></span><p>Average on logged days<br/><small>{overallRecorded.length} of {period} days recorded</small></p></div><HabitChart points={overallPoints} target={100} unit="%" label="Daily habit completion"/><p className="habit-chart-note">Each completed habit counts equally toward the daily goals active on that date. A day appears once you log a habit; gaps mean no entries.</p></Panel>
      <Panel><div className="habit-detail-chart-heading"><PanelHead title="One habit at a time" kicker="Your daily progress"/><label className="sr-only" htmlFor={`${instance}-habit-chart-select`}>Habit to graph</label><select id={`${instance}-habit-chart-select`} value={habit.id} onChange={event => setChartHabit(event.target.value as HabitId)}>{HABITS.concat(data.customHabits).map(item => <option value={item.id} key={item.id}>{item.label}</option>)}</select></div><div className="habit-chart-headline"><span className="big-number">{individualRecorded.length ? goalDays : '—'}<small>days</small></span><p>Goal reached in this period<br/><small>{habitStreak(data.habitLogs,habit.id,date,data.customHabits)} day current streak</small></p></div><HabitChart points={individualPoints} target={habit.target} unit={chartUnit} label={`${habit.label} progress`} color="#c86a3c"/><p className="habit-chart-note">{habit.target === 1 ? 'Dashed line: habit completed (1).' : `Dashed line: ${formatNumber(habit.target)} ${chartUnit} daily goal.`} Gaps are unlogged days; zero means you recorded no progress.</p></Panel>
    </div>
    <Modal open={!!deleteTodo} onClose={() => {if (!busy) setDeleteTodo(null);}} title="Delete this task?" description="This removes the task from your list."><p className="habit-delete-text">{deleteTodo?.text}</p><div className="form-actions"><Button secondary onClick={() => setDeleteTodo(null)} disabled={busy}>Keep task</Button><Button disabled={busy} onClick={async () => {if (deleteTodo && await remove('todos',deleteTodo.id)) {setDeleteTodo(null);setFeedback('Task deleted.');}}}>Delete task</Button></div></Modal>
  </>;
  if (openDetail) return <div className={styles.hub}>
    {checklist}
    <details className={styles.history} open={desktop||undefined}>
      <summary>Change date and view monthly progress</summary>
      {dates}
      <MonthHistory date={date} today={today} onSelect={value=>selectDate(value,true)} openDetail={openDetail}/>
    </details>
    <div className="habits-page">{past}</div>
  </div>;
  return <div className="habits-page">
    <div className="page-title"><h2>Habits &amp; to-dos</h2>{dates}</div>
    {checklist}
    {past}
  </div>;
}

const dayName=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
const monthName=new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'});
const weekNames=['Mo','Tu','We','Th','Fr','Sa','Su'];
function MonthHistory({date,today,onSelect,openDetail}:{
  date:string;today:string;onSelect:(date:string)=>void;openDetail:(id:HabitId)=>void;
}) {
  const {data,busy}=useFitness();
  const {habitLogs,customHabits}=data;
  const month=date.slice(0,7);
  const overview=useMemo(()=>habitMonth(habitLogs,customHabits,month+'-01',today),
    [habitLogs,customHabits,month,today]);
  const {days,rows,percent,completed,total,loggedDays}=overview;
  const first=new Date(days[0].date+'T12:00:00Z');
  const offset=(first.getUTCDay()+6)%7;
  const title=monthName.format(first);
  const currentMonth=month===today.slice(0,7);
  const streak=currentMonth?Math.max(0,...rows.map(({habit})=>habitStreak(habitLogs,habit.id,today,customHabits))):0;
  const selected=days.find(day=>day.date===date)!;
  const description=(day:typeof selected)=>day.logged?`${day.completed} of ${day.total} complete · ${day.logged} logged`:'No entries';
  return <section className={styles.month} aria-label="Habit tracker">
    <div className={styles.monthHeading}>
      <h3>{title}</h3><span>{loggedDays} of {days.length} days logged</span>
    </div>
    <p className={styles.monthSummary}>
      <strong>{percent===null?'—':completed&&percent===0?'<1%':completed<total&&percent===100?'>99%':percent+'%'}</strong>
      <span>{loggedDays?`${completed} of ${total} daily goals complete`:'No entries this month'}</span>
    </p>
    <div className={styles.calendar} role="group" aria-label={title}>
      {weekNames.map(label=><small key={label} aria-hidden="true">{label}</small>)}
      {days.map((day,i)=><button type="button" key={day.date} data-day={day.date}
        style={i===0?{'--column':offset+1} as React.CSSProperties:undefined}
        aria-current={day.date===today?'date':undefined} aria-pressed={day.date===date}
        aria-label={day.date+' · '+description(day)} disabled={busy} onClick={()=>onSelect(day.date)}>
        <small aria-hidden="true">{weekNames[(offset+i)%7]}</small>
        {i+1}
        {day.logged>0&&<span aria-hidden="true"><i style={{width:(day.completed/day.total*100)+'%'}}/></span>}
      </button>)}
    </div>
    <button type="button" className={styles.reviewDay} onClick={()=>onSelect(date)} disabled={busy}>
      <span><b>Review {dayName.format(new Date(date+'T12:00Z'))}</b><small>{description(selected)}</small></span><ChevronRight aria-hidden="true" size={17}/>
    </button>
    <div className={styles.monthHeading}><h3>Monthly progress</h3><span>{rows.length} active habits</span></div>
    {currentMonth&&<small>Longest current streak · {streak} {streak===1?'day':'days'}</small>}
    {rows.map(({habit,stats})=><button type="button" key={habit.id} className={styles.monthly}
      onClick={()=>openDetail(habit.id)}>
      <span>{habit.label}</span>
      <progress className={styles.progress} value={stats.completed} max={stats.active} aria-label={'Completed days for '+habit.label}/>
      <small>{stats.logged?stats.completed:'—'} / {stats.active}</small>
    </button>)}
  </section>;
}
