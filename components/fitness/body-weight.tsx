'use client';

import {useState} from 'react';
import {dayKey, formatNumber, shortDate, type Measurement} from '@/lib/fitness/model';
import {useFitness} from './store';
import './body-weight.css';
import {WeightDialog} from './settings';

export default function BodyWeightView() {
  const {data} = useFitness();
  const today = dayKey(new Date(), data.targets.timezone);
  const [days, setDays] = useState(30);
  const [editing, setEditing] = useState<Measurement | 'new' | null>(null);
  const records = data.measurements.filter(record => record.weight !== null && record.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date));
  const end = Date.parse(today);
  const since = days ? end - (days - 1) * 86400000 : Date.parse(records.at(-1)?.date ?? today);
  const series = records.filter(record => Date.parse(record.date) >= since).reverse();
  const weights = series.map(record => record.weight!);
  const min = Math.min(...weights), max = Math.max(...weights);
  const points = series.map(record => {
    const x = 4 + 312 * (Date.parse(record.date) - since) / Math.max(86400000, end - since);
    const y = max === min ? 50 : 94 - 88 * (record.weight! - min) / (max - min);
    return {x, y, id:record.id};
  });
  return <main className="fm-home fm-weight-detail" data-figma-node="19:1657">
    <div className="weight-brand"><a href="#home"><img src="/assets/brand/l-prism-dark.svg" alt=""/>ADP One</a><a href="#home">‹ Home</a></div>
    <header className="fm-title"><h1>Body weight</h1><p>Monitor your trend</p></header>
    <section className="fm-card weight-trend">
      <div className="weight-heading"><h2>Latest measurement</h2><small>{days ? `Last ${days} days` : 'All records'}</small></div>
      <strong className="weight-value">{records[0] ? formatNumber(records[0].weight!, 1) : '—'} kg</strong>
      <div className="weight-plot">
        <svg viewBox="0 0 320 100" preserveAspectRatio="none" role="img" aria-label={days ? 'Recorded weight over ' + days + ' days' : 'All recorded weights'}>
          {[20,50,80].map(y => <line key={y} x1="0" x2="320" y1={y} y2={y} stroke="currentColor" opacity=".15"/>)}
          <polyline points={points.map(point => point.x + ',' + point.y).join(' ')} fill="none" stroke="var(--fm-cyan)" strokeWidth="2.5"/>
          {points.map(point => <circle key={point.id} cx={point.x} cy={point.y} r="2.5" fill="var(--fm-cyan)"/>)}
        </svg>
        {!points.length && <span>No weight recorded in this period.</span>}
      </div>
      <div className="weight-periods" aria-label="Weight chart period">{[7,30,90,0].map(period =>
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
