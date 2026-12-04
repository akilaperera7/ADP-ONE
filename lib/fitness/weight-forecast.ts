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

/** Short extrapolation of logged weight only, not a goal pace or health recommendation. */
export function weightForecast(points:readonly WeightPoint[],today:string,goal:number|null){
 const start=shiftDay(today,-14), future=shiftDay(today,14),fitStart=shiftDay(today,-28);
 const fit=points.filter(p=>p.date>=fitStart&&p.date<=today);
 if(fit.length<3||dayNumber(fit.at(-1)!.date)-dayNumber(fit[0].date)<7||fit.at(-1)!.date<shiftDay(today,-7))return null;
 const n=fit.length, origin=dayNumber(today);
 const mx=fit.reduce((acc,p)=>acc+dayNumber(p.date)-origin,0)/n,my=fit.reduce((acc,p)=>acc+p.weight,0)/n;
 let cov=0,variance=0;
 for(const p of fit){const dx=dayNumber(p.date)-origin-mx;cov+=dx*(p.weight-my);variance+=dx*dx;}
 const slope=cov/variance;
 const weightAt=(date:string)=>my+slope*(dayNumber(date)-origin-mx);
 const from=fit[0].date>start?fit[0].date:start;
 if(!Number.isFinite(slope)||weightAt(future)<=0||weightAt(from)<=0)return null;
 const current=weightAt(today),perWeek=slope*7;
 const direction=goal===null||!Number.isFinite(goal)?null:Math.abs(current-goal)<.05?'At goal':Math.abs(perWeek)<.05?'Trend roughly flat':Math.sign(perWeek)===Math.sign(goal-current)?'Trending toward goal':'Trending away from goal';
 return {start,from,future,estimated:[{date:from,weight:weightAt(from)},{date:today,weight:current},{date:future,weight:weightAt(future)}],perWeek,direction};
}

/** A user-selected comparison line, anchored to a real measurement, never a forecast. */
export function weightPaceGuide(points:readonly WeightPoint[],today:string,from:string,end:string,goal:number|null,plan?:WeightPaceGuide|null){
 if(!plan||goal===null||!Number.isFinite(goal)||plan.startDate>today||plan.kgPerWeek<.1||plan.kgPerWeek>1)return null;
 const anchor=points.filter(p=>p.date>=shiftDay(plan.startDate,-7)&&p.date<=plan.startDate).at(-1)
  ??points.find(p=>p.date>=plan.startDate&&p.date<=shiftDay(plan.startDate,7)&&p.date<=today);
 if(!anchor||anchor.weight<=goal)return null;
 const start=anchor.date>plan.startDate?anchor.date:plan.startDate;
 const first=from>start?from:start;
 if(first>end)return null;
 const at=(d:string)=>Math.max(goal,anchor.weight-(dayNumber(d)-dayNumber(start))*plan.kgPerWeek/7);
 const hit=shiftDay(start,Math.ceil((anchor.weight-goal)*7/plan.kgPerWeek));
 const series=[{date:first,weight:at(first)},...(hit>first&&hit<end?[{date:hit,weight:goal}]:[]),{date:end,weight:at(end)}];
 const last=points.at(-1),delta=last&&last.date>=start?last.weight-at(last.date):null;
 return {anchor,start,kgPerWeek:plan.kgPerWeek,series,delta,comparisonDate:last?.date};
}

export function weightChart(points:readonly WeightPoint[],today:string,from:string,showForecast:boolean,goal:number|null,w=320,h=100,plan?:WeightPaceGuide|null){
 const observed=points.filter(p=>p.date>=from&&p.date<=today),forecast=showForecast?weightForecast(points,today,goal):null;
 const potentialEnd=forecast?.future??shiftDay(today,14);
 const guide=weightPaceGuide(points,today,from,potentialEnd,goal,plan);
 const end=forecast||guide?potentialEnd:today;
 const estimated=forecast?.estimated.map((p,i)=>i===0&&p.date<from?{date:from,weight:p.weight+(dayNumber(from)-dayNumber(p.date))*forecast.perWeek/7}:p)??[];
 const values=[...observed,...estimated,...(guide?.series??[])].map(p=>p.weight);
 const low=Math.min(...values),high=Math.max(...values),range=Math.max(.6,high-low),center=(low+high)/2;
 const a=dayNumber(from),b=dayNumber(end);
 const xy=(p:WeightPoint)=>[4+(w-8)*(dayNumber(p.date)-a)/Math.max(1,b-a),h/2-(h-14)*(p.weight-center)/range] as const;
 return {actual:observed.map(p=>({date:p.date,xy:xy(p)})),estimated:estimated.map(xy),forecast,guide,guideLine:guide?.series.map(xy)??[],end,todayX:4+(w-8)*(dayNumber(today)-a)/Math.max(1,b-a)};
}
