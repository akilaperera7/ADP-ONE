import {weightChart} from '@/lib/fitness/weight-forecast';
import type {ComponentProps} from 'react';

type Plot=ReturnType<typeof weightChart>;
const coordinates=(points:readonly (readonly [number,number])[])=>points.map(([x,y])=>x.toFixed(2)+','+y.toFixed(2)).join(' ');
export function WeightForecastPlot({plot,compact=false,...props}:{plot:Plot;compact?:boolean}&ComponentProps<'svg'>){
 const w=compact?144:320,h=compact?45:100;
 const label='Recorded weigh-ins'+(plot.forecast?', dashed two-week forecast':'')+(plot.guide?', dotted weekly pace guide':'');
 return <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} {...props}>
   {!compact&&[20,50,80].map(y=><line key={y} x1="0" x2={w} y1={y} y2={y} stroke="currentColor" opacity=".14"/>)}
   {plot.guide&&<polyline data-weight-line="guide" points={coordinates(plot.guideLine)} fill="none" stroke="var(--weight-guide, #a887ed)" strokeWidth={compact?1.5:2.2} strokeDasharray="1 4" strokeLinecap="round"/>}
   {plot.forecast&&<><line x1={plot.todayX} x2={plot.todayX} y1="4" y2={h-4} stroke="currentColor" opacity=".22"/><polyline data-weight-line="forecast" points={coordinates(plot.estimated)} fill="none" stroke="var(--fm-muted, #a5b1c2)" strokeWidth={compact?1.4:2.1} strokeDasharray={compact?'4 3':'5 5'} strokeLinecap="round"/></>}
   {plot.actual.length>1&&<polyline data-weight-line="actual" points={coordinates(plot.actual.map(p=>p.xy))} fill="none" stroke="var(--fm-cyan, #65dedc)" strokeWidth={compact?2:2.5} strokeLinecap="round" strokeLinejoin="round"/>}
   {plot.actual.map(p=><circle key={p.date} cx={p.xy[0]} cy={p.xy[1]} r={compact?1.75:2.6} fill="var(--fm-cyan, #65dedc)"/>)}
 </svg>;
}
