'use client';

import {useState} from 'react';
import {dayKey, shiftDay, formatNumber, shortDate, type Measurement} from '@/lib/fitness/model';
import {useFitness} from './store';
import './body-weight.css';
import {WeightDialog} from './settings';
import {dailyWeights,weightChart} from '@/lib/fitness/weight-forecast';
import {WeightForecastPlot} from './weight-forecast-plot';

export default function BodyWeightView() {
  const {data,busy,save} = useFitness();
  const today = dayKey(new Date(), data.targets.timezone);
  const savedGuide=data.targets.weightPaceGuide;
  const [guideDate,setGuideDate]=useState(savedGuide?.startDate??shiftDay(today,-14));
  const [guidePace,setGuidePace]=useState(String(savedGuide?.kgPerWeek??1));
  const [guideOpen,setGuideOpen]=useState(false);
  const [days, setDays] = useState(14);
  const [editing, setEditing] = useState<Measurement | 'new' | null>(null);
  const records = data.measurements.filter(record => record.weight !== null && record.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date));
  const since=days?shiftDay(today,-days):records.at(-1)?.date??today;
  const daily=dailyWeights(records,today);
  const weights=daily.filter(p=>p.date>=since).map(p=>p.weight);
  const chart=weightChart(daily,today,since,true,data.targets.weight,320,100,savedGuide);
  const forecast=chart.forecast,guide=chart.guide;
  return <main className="fm-home fm-weight-detail" data-figma-node="19:1657">
    <div className="weight-brand"><a href="#home"><img src="/assets/brand/l-prism-dark.svg" alt=""/>ADP One</a><a href="#home">‹ Home</a></div>
    <header className="fm-title"><h1>Body weight</h1><p>Monitor your trend</p></header>
    <section className="fm-card weight-trend">
      <div className="weight-heading"><h2>Latest measurement</h2><small>{days ? `Last ${days} days` : 'All records'}</small></div>
      <strong className="weight-value">{records[0] ? formatNumber(records[0].weight!, 1) : '—'} kg</strong>
      <div className="weight-plot">
        <WeightForecastPlot plot={chart} preserveAspectRatio="none"/>
        {!chart.actual.length && <span>No weight recorded in this period.</span>}
      </div>
      <div className="weight-chart-dates"><span>{shortDate(since)}</span><span>{forecast?`${shortDate(forecast.future)} · ~${formatNumber(forecast.estimated[2].weight,1)} kg`:guide?shortDate(chart.end):'Today'}</span></div>
      <div className="weight-chart-key"><span>Recorded</span>{forecast&&<span className="weight-estimate-key">Estimated trend</span>}{guide&&<span className="weight-guide-key">{formatNumber(guide.kgPerWeek,1)} kg/week guide</span>}</div>
      {forecast?<p className="weight-forecast-note">{forecast.direction&&<strong>{forecast.direction}. </strong>}Dashed estimate based on your recent weigh-ins, not a target pace.</p>:<p className="weight-forecast-note">To show a forecast, log at least 3 weigh-ins on different days spanning a week, including a recent one.</p>}
      {guide&&<p className="weight-forecast-note"><strong>{guide.delta===null?'No weigh-in since guide start':Math.abs(guide.delta)<.05?'At the guide on your latest weigh-in':`${formatNumber(Math.abs(guide.delta),1)} kg ${guide.delta>0?'above':'below'} guide on ${shortDate(guide.comparisonDate!)}`}. </strong>Guide starts {shortDate(guide.start)}, using the {shortDate(guide.anchor.date)} weigh-in.</p>}
      {savedGuide&&!guide&&<p className="weight-forecast-note">To show your guide, set a lower goal and log a weigh-in within a week of the guide start.</p>}
      <div className="weight-periods" aria-label="Weight chart period">{[7,14,30,90,0].map(period =>
        <button key={period} aria-pressed={period === days} onClick={() => setDays(period)}>{period ? period + ' days' : 'All'}</button>)}</div>
    </section>
    <section className="fm-card weight-summary">
      <div><span><strong>Change</strong><small>Selected period</small></span><b>{weights.length > 1 ? formatNumber(weights[weights.length - 1] - weights[0], 1) : '—'} kg</b></div>
      <div><span><strong>Goal weight</strong><small>Your preference</small></span><b>{data.targets.weight === null ? '—' : formatNumber(data.targets.weight, 1)} kg</b></div>
    </section>
    <section className="fm-card weight-guide-settings">
      <button className="fm-academic-row weight-guide-settings-toggle" type="button" aria-expanded={guideOpen} onClick={()=>setGuideOpen(x=>!x)}>{savedGuide?'Edit weekly pace guide':'Set weekly pace guide'} <small>{savedGuide?`${formatNumber(savedGuide.kgPerWeek,1)} kg/week`:'Optional'}</small></button>
      {guideOpen&&<form onSubmit={async e=>{e.preventDefault();const rate=Number(guidePace);if(!guideDate||guideDate>today||rate<.1||rate>1||busy)return;if(await save('targets',{...data.targets,weightPaceGuide:{startDate:guideDate,kgPerWeek:rate}}))setGuideOpen(false);}}>
        <label>Start date<input type="date" value={guideDate} max={today} onChange={e=>setGuideDate(e.target.value)} required/></label>
        <label>Loss pace (kg/week)<input type="number" step=".1" min=".1" max="1" value={guidePace} onChange={e=>setGuidePace(e.target.value)} required/></label>
        <p className="weight-forecast-note">A comparison line you choose, not a prediction or recommendation.</p>
        <button className="fm-primary" disabled={busy}>Save pace guide</button>
        {savedGuide&&<button type="button" className="fm-academic-row" disabled={busy} onClick={async()=>{if(await save('targets',{...data.targets,weightPaceGuide:null}))setGuideOpen(false);}}>Remove guide</button>}
      </form>}
    </section>
    <button className="fm-primary weight-log" onClick={() => setEditing('new')}>+ Log weight</button>
    {records.length > 0 && <details className="fm-card"><summary>Measurement history</summary>{records.map(record =>
      <button className="fm-academic-row fm-plain" key={record.id} onClick={() => setEditing(record)}>
        <span>{shortDate(record.date)}</span><strong>{formatNumber(record.weight!, 1)} kg ›</strong>
      </button>)}</details>}
    <WeightDialog open={editing !== null} record={editing && editing !== 'new' ? editing : undefined} onClose={() => setEditing(null)}/>
  </main>;
}
