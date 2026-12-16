import {shiftDay,type WeightPaceGuide} from './model';

type WeightRow={date:string;weight:number|null;id:string};
type WeightPoint={date:string;weight:number};
const dayMs=86_400_000;
const dayNumber=(date:string)=>Date.parse(date+'T00:00:00Z')/dayMs;

/** One equal-weight value per day. Multiple logs on a day contribute their median. */
export function dailyWeights(records:readonly WeightRow[],today:string):WeightPoint[]{
 const byDay=new Map<string,number[]>();
 for(const record of records){
  if(record.date>today||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(record.date)||!Number.isFinite(dayNumber(record.date))||record.weight===null||!Number.isFinite(record.weight)||record.weight<=0)continue;
  const values=byDay.get(record.date)??[];values.push(record.weight);byDay.set(record.date,values);
 }
 return [...byDay].sort(([a],[b])=>a.localeCompare(b)).map(([date,values])=>{
  values.sort((a,b)=>a-b);const middle=Math.floor(values.length/2);
  return {date,weight:values.length%2?values[middle]:(values[middle-1]+values[middle])/2};
 });
}

/** Fixed-rate target trend, anchored to a real measurement rather than a fitted slope. */
export function weightPaceGuide(points:readonly WeightPoint[],today:string,from:string,end:string,goal:number|null,plan?:WeightPaceGuide|null){
 if(!plan||goal===null||!Number.isFinite(goal)||plan.startDate>today||plan.kgPerWeek<.1||plan.kgPerWeek>1)return null;
 const anchor=points.filter(p=>p.date>=shiftDay(plan.startDate,-7)&&p.date<=plan.startDate).at(-1)
  ??points.find(p=>p.date>=plan.startDate&&p.date<=shiftDay(plan.startDate,7)&&p.date<=today);
 if(!anchor||anchor.weight<=goal)return null;
 const start=anchor.date>plan.startDate?anchor.date:plan.startDate;
 const first=from>start?from:start;
 if(first>end)return null;
 const at=(d:string)=>Math.max(goal,anchor.weight-(dayNumber(d)-dayNumber(start))/7);
 const hit=shiftDay(start,Math.ceil((anchor.weight-goal)*7));
 const series=[{date:first,weight:at(first)},...(hit>first&&hit<end?[{date:hit,weight:goal}]:[]),{date:end,weight:at(end)}];
 const last=points.at(-1),delta=last&&last.date>=start?last.weight-at(last.date):null;
 return {anchor,start,kgPerWeek:1,series,delta,comparisonDate:last?.date};
}

export function weightChart(points:readonly WeightPoint[],today:string,from:string,goal:number|null,w=320,h=100,plan?:WeightPaceGuide|null){
 const observed=points.filter(p=>p.date>=from&&p.date<=today);
 const potentialEnd=shiftDay(today,14);
 const trend=weightPaceGuide(points,today,from,potentialEnd,goal,plan);
 const end=trend?potentialEnd:today;
 const values=[...observed,...(trend?.series??[])].map(p=>p.weight);
 const low=Math.min(...values),high=Math.max(...values),range=Math.max(.6,high-low),center=(low+high)/2;
 const a=dayNumber(from),b=dayNumber(end);
 const xy=(p:WeightPoint)=>[4+(w-8)*(dayNumber(p.date)-a)/Math.max(1,b-a),h/2-(h-14)*(p.weight-center)/range] as const;
 return {actual:observed.map(p=>({date:p.date,xy:xy(p)})),trend,trendLine:trend?.series.map(xy)??[],end,todayX:4+(w-8)*(dayNumber(today)-a)/Math.max(1,b-a)};
}

type GoalProjection =
 | {kind:'missing'|'sparse'|'crossed'|'flat'|'away'|'conflicting'|'distant'}
 | {kind:'estimate';from:WeightPoint;to:WeightPoint;days:WeightPoint[]};

export function estimateWeightGoal(records:readonly WeightRow[],today:string,goal:number|null):GoalProjection {
 if(goal===null||!Number.isFinite(goal)||goal<=0)return {kind:'missing'};
 const days=dailyWeights(records,today).filter(day=>day.date>=shiftDay(today,-41));
 const first=days[0],latest=days.at(-1);
 if(!first||!latest)return {kind:'sparse'};
 const latestReadings=records.filter(row=>row.date===latest.date&&row.weight!==null&&Number.isFinite(row.weight)&&row.weight>0);
 if(latestReadings.some(row=>row.weight===goal))return {kind:'crossed'};
 if(latestReadings.some(row=>row.weight!<goal)&&latestReadings.some(row=>row.weight!>goal))return {kind:'conflicting'};
 if(days.some(day=>(day.weight-goal)*(latest.weight-goal)<0))return {kind:'crossed'};
 if(days.length<6||dayNumber(latest.date)-dayNumber(first.date)<21||dayNumber(today)-dayNumber(latest.date)>14)return {kind:'sparse'};
 const slopes=days.flatMap((day,i)=>days.slice(i+1).map(next=>(next.weight-day.weight)/(dayNumber(next.date)-dayNumber(day.date))))
  .sort((a,b)=>a-b);
 const middle=Math.floor(slopes.length/2);
 const slope=slopes.length%2?slopes[middle]:(slopes[middle-1]+slopes[middle])/2;
 const direction=Math.sign(goal-latest.weight);
 if(Math.abs(slope)<0.005)return {kind:'flat'};
 if(Math.sign(slope)!==direction)return {kind:'away'};
 if(slopes.filter(value=>Math.sign(value)===direction).length/slopes.length<2/3)return {kind:'conflicting'};
 const elapsed=Math.ceil((goal-latest.weight)/slope);
 const reach=shiftDay(latest.date,elapsed);
 if(elapsed<1||elapsed>180||reach<=today)return {kind:'distant'};
 return {kind:'estimate',from:latest,to:{date:reach,weight:goal},days};
}
