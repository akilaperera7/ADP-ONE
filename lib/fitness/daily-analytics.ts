import {HABITS,dayKey,habitProgress,habitSeries,shiftDay} from './model';
import type {FitnessState,HabitDefinition,HabitLog} from './model';

export const DAILY_TABS=['Overview','Tasks','Habits','Analytics'] as const;
export type DailyTab=typeof DAILY_TABS[number];
export const dailyTabHash=(tab:DailyTab)=>tab==='Overview'?'my-tasks':`my-tasks-${tab.toLowerCase()}`;
export function dailyTabFromHash(hash:string):DailyTab {
 const path=hash.replace(/^#/,'').split('?')[0];
 return DAILY_TABS.find(tab=>dailyTabHash(tab)===path)??'Overview';
}
export const rate=(done:number,total:number)=>total?Math.round(done/total*100):null;
export function habitConsistency(logs:HabitLog[],habit:HabitDefinition,end:string,days:number,custom:HabitDefinition[]){
 const series=habitSeries(logs,habit.id,end,days,custom);
 const active=series.filter(p=>p.active),completed=active.filter(p=>p.completed===true).length,logged=active.filter(p=>p.value!==null).length;
 return {series,active:active.length,completed,logged,percent:rate(completed,active.length)};
}
/** Both the day picker and the per-habit rows describe the selected profile-local month. */
export function habitMonth(logs:HabitLog[],custom:HabitDefinition[],date:string,today:string) {
  const first=date.slice(0,7)+'-01';
  const last=new Date(first+'T12:00:00Z');
  last.setUTCMonth(last.getUTCMonth()+1,0);
  const lastDay=last.toISOString().slice(0,10);
  const end=lastDay<today?lastDay:today;
  const length=Number(end.slice(-2));
  const rows=HABITS.concat(custom).filter(h=>!h.startDate||h.startDate<=end)
    .map(habit=>({habit,stats:habitConsistency(logs,habit,end,length,custom)}));
  // Build the tiles from the same per-day observations. Zero is a log, null is a gap.
  const days=Array.from({length},(_,i)=>{
    const active=rows.map(row=>row.stats.series[i]).filter(point=>point.active);
    return {date:shiftDay(first,i),total:active.length,
      completed:active.filter(point=>point.completed).length,
      logged:active.filter(point=>point.value!==null).length};
  });
  const loggedDays=days.filter(day=>day.logged>0).length;
  const completed=days.reduce((sum,day)=>sum+day.completed,0);
  const total=days.reduce((sum,day)=>sum+day.total,0);
  return {days,rows,loggedDays,completed,total,percent:loggedDays?rate(completed,total):null};
}
export function rangeDays(start:string,end:string,today:string):number|null {
 const valid=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
 if(!valid(start)||!valid(end)||start>end||end>today)return null;
 const days=(Date.parse(end+'T12:00:00Z')-Date.parse(start+'T12:00:00Z'))/86400000+1;
 return days<=366?days:null;
}
export function threeMonthStart(today:string){
 const date=new Date(today+'T12:00:00Z'),day=date.getUTCDate();
 date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()-3);
 const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
 date.setUTCDate(Math.min(day,last));return shiftDay(date.toISOString().slice(0,10),1);
}
/** Tasks lack completion timestamps: group by due date, or creation day if undated.
 * Habit completion is binary against target, with all active days in the period
 * as denominator. No logged history is distinct from recorded zero completion. */
export function dailyAnalytics(data:Pick<FitnessState,'academicTasks'|'todos'|'habitLogs'|'customHabits'|'studySessions'|'targets'>,start:string,end:string,today:string){
 const days=rangeDays(start,end,today);if(days===null)return null;
 const zone=data.targets.timezone;
 const tasks=[...data.academicTasks.map(t=>({date:t.dueDate||dayKey(new Date(t.createdAt),zone),created:dayKey(new Date(t.createdAt),zone),completed:t.completed})),...data.todos.map(t=>({date:dayKey(new Date(t.createdAt),zone),created:dayKey(new Date(t.createdAt),zone),completed:t.completed}))].filter(t=>t.created<=today&&t.date>=start&&t.date<=end);
 const trend=Array.from({length:days},(_,i)=>{const date=shiftDay(start,i),h=habitProgress(data.habitLogs,date,data.customHabits),t=tasks.filter(t=>t.date===date);return {date,habitCompleted:h.completed,habitTotal:h.total,habitLogged:h.logged,habits:h.logged?h.percent:null,tasks:rate(t.filter(t=>t.completed).length,t.length)};});
 const totals=trend.reduce((a,p)=>({completed:a.completed+p.habitCompleted,total:a.total+p.habitTotal,logged:a.logged+p.habitLogged}),{completed:0,total:0,logged:0});
 const topHabits=HABITS.concat(data.customHabits).map(h=>({id:h.id,label:h.label,...habitConsistency(data.habitLogs,h,end,days,data.customHabits)})).filter(h=>h.active&&h.logged).sort((a,b)=>(b.percent??0)-(a.percent??0)||b.completed-a.completed||a.label.localeCompare(b.label)).slice(0,4);
 const seconds=data.studySessions.filter(s=>s.date>=start&&s.date<=end&&Number.isFinite(s.seconds)&&s.seconds>0).reduce((n,s)=>n+s.seconds,0);
 const taskCompleted=tasks.filter(t=>t.completed).length;
 return {tasks:rate(taskCompleted,tasks.length),taskCompleted,taskTotal:tasks.length,habits:totals.logged?rate(totals.completed,totals.total):null,habitTotals:totals,trend,topHabits,seconds};
}
