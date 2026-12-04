'use client';

import {useState} from 'react';
import {dayKey, shiftDay, formatNumber, shortDate, type Measurement} from '@/lib/fitness/model';
import {useFitness} from './store';
import './body-weight.css';
import {WeightDialog} from './settings';
import {dailyWeights,weightChart} from '@/lib/fitness/weight-forecast';
import {WeightForecastPlot} from './weight-forecast-plot';

export default function BodyWeightView() {
  const {data} = useFitness();
  const today = dayKey(new Date(), data.targets.timezone);
  const [days, setDays] = useState(14);
  const [editing, setEditing] = useState<Measurement | 'new' | null>(null);
  const records = data.measurements.filter(record => record.weight !== null && record.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date));
  const since=days?shiftDay(today,-days):records.at(-1)?.date??today;
  const daily=dailyWeights(records,today);
  const weights=daily.filter(p=>p.date>=since).map(p=>p.weight);
  const chart=weightChart(daily,today,since,true,data.targets.weight);
  const forecast=chart.forecast;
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
      <div className="weight-chart-dates"><span>{shortDate(since)}</span><span>{forecast?`${shortDate(forecast.future)} · ~${formatNumber(forecast.estimated[2].weight,1)} kg`:'Today'}</span></div>
      <div className="weight-chart-key"><span>Recorded</span>{forecast&&<span>Estimated trend</span>}</div>
      {forecast?<p className="weight-forecast-note">{forecast.direction&&<strong>{forecast.direction}. </strong>}Dashed estimate based on your recent weigh-ins, not a target pace.</p>:<p className="weight-forecast-note">To show a forecast, log at least 3 weigh-ins on different days spanning a week, including a recent one.</p>}
      <div className="weight-periods" aria-label="Weight chart period">{[7,14,30,90,0].map(period =>
        <button key={period} aria-pressed={period === days} onClick={() => setDays(period)}>{period ? period + ' days' : 'All'}</button>)}</div>
    </section>
    <section className="fm-card weight-summary">
      <div><span><strong>Change</strong><small>Selected period</small></span><b>{weights.length > 1 ? formatNumber(weights[weights.length - 1] - weights[0], 1) : '—'} kg</b></div>
      <div><span><strong>Goal weight</strong><small>Your preference</small></span><b>{data.targets.weight === null ? '—' : formatNumber(data.targets.weight, 1)} kg</b></div>
    </section>
    <button className="fm-primary weight-log" onClick={() => setEditing('new')}>+ Log weight</button>
    {records.length > 0 && <details className="fm-card"><summary>Measurement history</summary>{records.map(record =>
      <button className="fm-academic-row fm-plain" key={record.id} onClick={() => setEditing(record)}>
        <span>{shortDate(record.date)}</span><strong>{formatNumber(record.weight!, 1)} kg ›</strong>
      </button>)}</details>}
    <WeightDialog open={editing !== null} record={editing && editing !== 'new' ? editing : undefined} onClose={() => setEditing(null)}/>
  </main>;
}
