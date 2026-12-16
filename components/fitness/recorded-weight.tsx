'use client';

import {useState} from 'react';
import {formatNumber,shiftDay,shortDate,type Measurement} from '@/lib/fitness/model';
import {useFitness} from './store';
import {useProfileDay} from './use-profile-day';
import {dailyWeights,estimateWeightGoal,weightPaceGuide} from '@/lib/fitness/weight-forecast';
import {WeightDialog} from './settings';

export default function RecordedWeight({fromTraining=true}:{fromTraining?:boolean}) {
  const {data,demo,busy,save,readStatus,online,refresh}=useFitness();
  const today=useProfileDay(data.targets.timezone);
  const [days,setDays]=useState(fromTraining?7:14);
  const savedGuide=data.targets.weightPaceGuide;
  const [guideDate,setGuideDate]=useState(savedGuide?.startDate??shiftDay(today,-14));
  const [guideOpen,setGuideOpen]=useState(false);
  const [showProjection,setShowProjection]=useState(false);
  const [selected,setSelected]=useState<string|null>(null);
  const [editing,setEditing]=useState<Measurement|'new'|null>(null);
  const records=data.measurements.filter((r):r is Measurement&{weight:number}=>r.weight!==null&&Number.isFinite(r.weight)&&r.weight>0&&Number.isFinite(Date.parse(r.date+'T12:00:00Z'))&&r.date<=today)
    .sort((a,b)=>b.date.localeCompare(a.date));
  const latest=records[0];
  const latestCount=latest?records.filter(row=>row.date===latest.date).length:0;
  const start=days?shiftDay(today,1-days):records.at(-1)?.date??today;
  // The optional, user-set reference pace and measured projection have
  // separate meanings. Only one can appear over the recorded points.
  const pace=showProjection?null:weightPaceGuide(dailyWeights(records,today),today,start,shiftDay(today,14),data.targets.weight,savedGuide);
  const period=records.filter(r=>r.date>=start);
  const first=period.at(-1),last=period[0];
  const active=period.find(r=>r.id===selected)??last;
  const uniqueDay=(record:Measurement)=>period.filter(r=>r.date===record.date).length===1;
  const difference=first&&last&&first.date!==last.date&&uniqueDay(first)&&uniqueDay(last)?last.weight-first.weight:null;
  const goal=data.targets.weight;
  const showGoal=showProjection&&goal!==null;
  const result=showGoal&&!demo?estimateWeightGoal(records,today,goal):null;
  const estimate=result?.kind==='estimate'?result:null;
  const weights=period.map(r=>r.weight);
  if(pace)weights.push(...pace.series.map(r=>r.weight));
  if(showGoal)weights.push(goal);
  if(estimate)weights.push(estimate.from.weight);
  const low=Math.min(...weights),high=Math.max(...weights);
  const spread=Math.max(1,high-low),floor=(low+high-spread)/2;
  const ticks=[floor+spread,floor+spread/2,floor];
  const timestamp=(date:string)=>Date.parse(date+'T12:00:00Z');
  const axisStart=pace?start:first?.date??estimate?.from.date;
  const axisEnd=pace?.series.at(-1)?.date??estimate?.to.date??last?.date;
  const startMs=axisStart?timestamp(axisStart):0;
  const span=axisEnd?timestamp(axisEnd)-startMs:0;
  const historySpan=first&&last?timestamp(last.date)-timestamp(first.date):0;
  // A scrollable, linear date axis keeps measured days legible on a long estimate.
  const plotWidth=estimate&&historySpan>0?Math.max(320,Math.ceil(70+110*span/historySpan)):320;
  const x=(date:string)=>span?54+(plotWidth-69)*(timestamp(date)-startMs)/span:179;
  const y=(weight:number)=>95-78*(weight-floor)/spread;
  const month=estimate?new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(timestamp(estimate.to.date))):null;
  const ranges=[7,14,30,90,0];
  const rangeButton=(n:number)=><button type="button" key={n} aria-pressed={days===n} onClick={()=>setDays(n)}>{n?n+' days':'All'}</button>;
  const row=(r:typeof records[number])=><li key={r.id} className="recorded-weight-row">
    <button type="button" aria-pressed={active?.id===r.id} onClick={()=>setSelected(r.id)}>
      <time dateTime={r.date}>{shortDate(r.date)}</time><strong>{formatNumber(r.weight,1)} kg</strong>
    </button>
    <button type="button" className="recorded-weight-edit" onClick={()=>setEditing(r)} aria-label={'Edit weigh-in, '+shortDate(r.date)}>Edit</button>
  </li>;
  if(demo&&readStatus!=='loaded')return <section><h1>Body weight</h1><p>Weigh-ins unavailable.</p>
    <button className="fm-primary" onClick={()=>void refresh()}>Retry loading</button></section>;
  return <main className="fm-home fm-weight-detail weight-training-detail recorded-weight" data-figma-node="19:1657">
    {!fromTraining&&<a href="#home" className="weight-home">‹ Home</a>}
    {demo?<small>Preview · sample measurements</small>:(!online||readStatus==='unavailable')&&<small>Last loaded measurements</small>}
    <header className="fm-title"><h1>Body weight</h1></header>
    <section className="fm-card recorded-weight-latest">
      <div><h2>Latest measurement</h2>{latest?<><strong>{latestCount>1?latestCount+' readings':formatNumber(latest.weight,1)+' kg'}</strong><time dateTime={latest.date}>{shortDate(latest.date)}</time></>:<p>No weigh-ins yet</p>}</div>
      <button type="button" className="fm-primary weight-log" onClick={()=>setEditing('new')}>+ Log weight</button>
    </section>
    <section className="fm-card">
      <h2>{first&&last&&first.date!==last.date?'Trend':'Recorded weight'}</h2>
      <div className="weight-periods recorded-weight-periods" aria-label="Weight chart period">{ranges.map(rangeButton)}

      </div>
      {goal!==null&&<div className="recorded-weight-goal"><span>Goal weight · <strong>{formatNumber(goal,1)} kg</strong></span>
        <button type="button" aria-expanded={showProjection} onClick={()=>setShowProjection(value=>!value)}>Goal projection</button>
      </div>}
      {(active||showGoal||pace)&&<div className="recorded-weight-plot-scroll weight-plot" tabIndex={plotWidth>320?0:undefined} aria-label={plotWidth>320?'Scroll the plot to see later dates':undefined}>
        <svg className="recorded-weight-plot" style={plotWidth>320?{width:plotWidth}:undefined} viewBox={`0 0 ${plotWidth} 119`} role="img"
          aria-label={showGoal?'Recorded weights and goal projection in kilograms. Select a dated row to inspect a reading.':'Recorded weights in kilograms. Select a dated row to inspect a reading.'}>
          {ticks.map((tick,i)=><g key={i}><text x="0" y={y(tick)+4}>{formatNumber(tick,2)} kg</text><path d={`M52 ${y(tick)}H${plotWidth-13}`}/></g>)}
          {pace&&<polyline data-weight-line="trend" className="weight-pace" points={pace.series.map(point=>x(point.date)+','+y(point.weight)).join(' ')}/>}
          {showGoal&&<path className="goal-projection-target" d={`M52 ${y(goal)}H${plotWidth-13}`}/>}
          {estimate&&<path className="goal-projection-estimate" d={`M${x(estimate.from.date)} ${y(estimate.from.weight)}L${x(estimate.to.date)} ${y(goal!)}`}/>}
          {period.length>1&&<polyline data-weight-line="actual" className="weight-measured" points={period.map(r=>x(r.date)+','+y(r.weight)).join(' ')}/>}
          {period.map(r=><circle key={r.id} cx={x(r.date)} cy={y(r.weight)} r={r.id===active?.id?5:3.5} data-selected={r.id===active?.id||undefined}/>)}
          {axisStart&&<text x="54" y="113">{shortDate(axisStart)}</text>}
          {pace?<text x={plotWidth-2} y="113" textAnchor="end">Guide · {shortDate(axisEnd!)}</text>:
            last&&historySpan>0&&(!estimate||x(estimate.to.date)-x(last.date)>100)&&<text x={x(last.date)} y="113" textAnchor="end">{shortDate(last.date)}</text>}
          {estimate&&<text x={plotWidth-2} y="113" textAnchor="end">Est. {shortDate(estimate.to.date)}</text>}
        </svg>
      </div>}
      {pace&&<p className="weight-forecast-note"><strong>{pace.delta===null?'No weigh-in since trend start':Math.abs(pace.delta)<.05?'On trend at your latest weigh-in':`${formatNumber(Math.abs(pace.delta),1)} kg ${pace.delta>0?'above':'below'} trend on ${shortDate(pace.comparisonDate!)}.`}</strong> Dotted line · your fixed −1 kg/week guide from {shortDate(pace.start)}.</p>}
      {showGoal&&<p className="weight-forecast-note" role="status">{month?`Dots show weigh-ins. Dashed estimate · Estimated at current trend · around ${month}${plotWidth>320?' · scroll for later dates':''}`:
        demo?'Projection uses saved account weigh-ins.':result&&result.kind!=='estimate'?projectionNotes[result.kind]:null}</p>}
      {active?<p className="recorded-weight-inspection" role="status">{shortDate(active.date)} · {formatNumber(active.weight,1)} kg</p>:<p>No weigh-ins in this period.</p>}
      {difference!==null&&<p className="weight-forecast-note">{difference>0?'+':''}{formatNumber(difference,1)} kg from first to last reading</p>}
    </section>
    {records.length>0&&<section className="fm-card weight-records"><h2>Weigh-ins</h2>
      {period.length>0&&<ul>{period.slice(0,4).map(row)}</ul>}
      {(period.length>4||period.length!==records.length)&&<details><summary>Other weigh-ins</summary>
        <ul>{records.filter(r=>!period.slice(0,4).some(p=>p.id===r.id)).map(r=>r.date>=start?row(r):
          <li key={r.id} className="recorded-weight-row"><span>{shortDate(r.date)} · {formatNumber(r.weight,1)} kg</span>
            <button type="button" className="recorded-weight-edit" onClick={()=>setEditing(r)} aria-label={'Edit weigh-in, '+shortDate(r.date)}>Edit</button></li>)}</ul>
      </details>}
    </section>}
    <section className="fm-card weight-guide-settings">
      <button className="fm-academic-row weight-guide-settings-toggle" type="button" aria-expanded={guideOpen} onClick={()=>setGuideOpen(x=>!x)}>{savedGuide?'Edit weekly trend':'Set weekly trend'} <small>−1 kg/week</small></button>
      {savedGuide&&!showProjection&&!pace&&<p className="weight-forecast-note">To show the guide, set a lower goal and log a weigh-in within a week of the start date.</p>}
      {guideOpen&&<form onSubmit={async e=>{
        e.preventDefault();
        if(!guideDate||guideDate>today||busy)return;
        if(await save('targets',{...data.targets,weightPaceGuide:{startDate:guideDate,kgPerWeek:1}})){
          setShowProjection(false);setGuideOpen(false);
        }
      }}>
        <p>A fixed reference based on your starting weight. Choose Goal projection to see an estimate based on your recent measurements instead.</p>
        <label>Start date<input type="date" required value={guideDate} max={today} onChange={e=>setGuideDate(e.target.value)}/></label>
        <button type="submit" className="fm-primary" disabled={busy}>Save weekly trend</button>
        {savedGuide&&<button type="button" className="fm-academic-row" disabled={busy} onClick={async()=>{if(await save('targets',{...data.targets,weightPaceGuide:null}))setGuideOpen(false);}}>Remove trend</button>}
      </form>}
    </section>
    <WeightDialog compact open={editing!==null} record={editing&&editing!=='new'?editing:undefined} onClose={()=>setEditing(null)}/>
  </main>;
}

const projectionNotes={
    missing:'Set a goal weight to see an estimate.',
    sparse:'An estimate needs at least six measured days spanning three weeks, including a recent weigh-in.',
    crossed:'A recorded reading has reached or crossed the goal.',
    flat:'Recent readings are too steady for an estimate.',
    away:'Recent readings are moving away from the goal.',
    conflicting:'Recent readings do not agree on a direction toward the goal.',
    distant:'The current trend gives no estimate in the next six months.',
  };
