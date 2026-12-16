import type {StudySession} from './academics';
import {shiftDay} from './model';

export const FINALS_AT=Date.parse('2027-01-11T00:00:00+01:00');

/** Seven account-local dates ending today. Persisted session dates follow timer start. */
export function timerWeek(sessions:readonly StudySession[],today:string,goals:Record<string,number>){
  const first=shiftDay(today,-6);
  const bySubject=new Map<string,number>(),byDay=new Map<string,number>();
  let seconds=0;
  for(const session of sessions){
    if(session.source!=='timer'||session.date<first||session.date>today)continue;
    seconds+=session.seconds;
    bySubject.set(session.subject,(bySubject.get(session.subject)??0)+session.seconds);
    byDay.set(session.date,(byDay.get(session.date)??0)+session.seconds);
  }
  const series=Array.from({length:7},(_,i)=>{
    const date=shiftDay(first,i),seconds=byDay.get(date)??0;
    return {date,seconds,minutes:seconds/60,goalMinutes:goals[date]??0};
  });
  const goalMinutes=series.reduce((sum,d)=>sum+d.goalMinutes,0);
  return {series,seconds,goalMinutes,bySubject};
}
