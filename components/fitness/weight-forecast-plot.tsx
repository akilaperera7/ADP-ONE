import {weightChart} from '@/lib/fitness/weight-forecast';
import {useId, type ComponentProps} from 'react';

type Plot=ReturnType<typeof weightChart>;
const coordinates=(points:readonly (readonly [number,number])[])=>points.map(([x,y])=>x.toFixed(2)+','+y.toFixed(2)).join(' ');
export function WeightForecastPlot({plot,compact=false,showArea=false,...props}:{plot:Plot;compact?:boolean;showArea?:boolean}&ComponentProps<'svg'>){
 const w=compact?144:320,h=compact?45:100;
 const areaId=useId();
 const actual=plot.actual.map(point=>point.xy);
 const label=plot.trend?'Recorded weigh-ins with a dashed target trend of minus 1 kilogram per week':'Recorded weigh-ins';
 return <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} {...props}>
   {showArea&&actual.length>1&&<>
    <defs><linearGradient id={areaId} x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stopColor="var(--fm-cyan, #65dedc)" stopOpacity=".33"/>
      <stop offset="1" stopColor="var(--fm-cyan, #65dedc)" stopOpacity=".025"/>
    </linearGradient></defs>
    <polygon points={`${actual[0][0]},${h} ${coordinates(actual)} ${actual.at(-1)![0]},${h}`} fill={`url(#${areaId})`}/>
   </>}
   {!compact&&[20,50,80].map(y=><line key={y} x1="0" x2={w} y1={y} y2={y} stroke="currentColor" opacity=".14"/>)}
   {plot.trend&&<><line x1={plot.todayX} x2={plot.todayX} y1="4" y2={h-4} stroke="currentColor" opacity=".22"/><polyline data-weight-line="trend" points={coordinates(plot.trendLine)} fill="none" stroke="var(--weight-guide, #a887ed)" strokeWidth={compact?1.5:2.2} strokeDasharray={compact?'4 3':'5 5'} strokeLinecap="round"/></>}
   {actual.length>1&&<polyline data-weight-line="actual" points={coordinates(actual)} fill="none" stroke="var(--fm-cyan, #65dedc)" strokeWidth={compact?2:2.5} strokeLinecap="round" strokeLinejoin="round"/>}
   {plot.actual.map(p=><circle key={p.date} cx={p.xy[0]} cy={p.xy[1]} r={compact?1.75:2.6} fill="var(--fm-cyan, #65dedc)"/>)}
 </svg>;
}

