import type {CourseDocument} from './preview-documents';
type Session={subject:string;date:string;seconds:number};
/** Actual study time is distinct from capped progress toward configured goals. */
export function weeklyCourseGoals(documents:readonly CourseDocument[],sessions:readonly Session[],weekStart:string,today:string){
 const totals=new Map<string,number>();let actualSeconds=0;
 for(const s of sessions){if(s.date<weekStart||s.date>today||!Number.isFinite(s.seconds)||s.seconds<0)continue;actualSeconds+=s.seconds;totals.set(s.subject,(totals.get(s.subject)??0)+s.seconds);}
 let targetSeconds=0,creditedSeconds=0;
 const seen=new Set<string>();
 for(const d of documents){if(seen.has(d.subject))continue;seen.add(d.subject);const target=(d.weeklyGoalMinutes??0)*60;if(target<=0)continue;targetSeconds+=target;creditedSeconds+=Math.min(target,totals.get(d.subject)??0);}
 return {actualSeconds,targetSeconds,creditedSeconds,ratio:targetSeconds?creditedSeconds/targetSeconds:0};
}
