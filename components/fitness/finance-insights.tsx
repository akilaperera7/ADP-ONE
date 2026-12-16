'use client';
import React,{useState} from 'react';
import type {FinanceState} from '@/lib/fitness/finance';
import {financeInsights,financeInsightMonths} from './finance-insights-model';
import {Categories,money} from './finance-overview';
import styles from './finance-insights.module.css';

const periodFormat = new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'});
const dayFormat = new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
const monthLabel = (month:string) => periodFormat.format(new Date(month+'-01T12:00:00Z'));
const dayLabel = (date:string) => dayFormat.format(new Date(date+'T12:00:00Z'));

type Props = {
  finance: FinanceState; today: string; demo: boolean;
  onBack: ()=>void; onBudgets: ()=>void; onGoals: ()=>void;
};

export function FinanceInsights({finance,today,demo,onBack,onBudgets,onGoals}: Props) {
  const [picked,setPicked]=useState('');
  const periods=financeInsightMonths(today);
  const month=periods.includes(picked)?picked:periods[0];
  const result=financeInsights(finance,month,today);
  const peak=Math.max(1,...result.daily.map(d=>d.amount));
  const entries=result.daily.filter(day=>day.amount>0);
  const savings=finance.goals.filter(g=>g.kind==='Goal');

  return <section className={styles.screen+' finance-insights-screen'} data-figma-node="10:1139">
    <header className={styles.brand}>
      <img src="/assets/brand/l-prism-dark.svg" alt="" width="36" height="36"/>
      <strong>ADP One</strong>
      <button onClick={onBack}>‹ Financials</button>
    </header>
    <h1>Spending insights</h1>
    <div className={styles.heading}>
      <span>{demo?'Demo · ':''}{monthLabel(month)}</span>
      <select aria-label="Spending period" value={month} onChange={event=>setPicked(event.target.value===periods[0]?'':event.target.value)}>
        {periods.map((m,i)=><option key={m} value={m}>{i===0?'This month':monthLabel(m)}</option>)}
      </select>
    </div>

    <section className={styles.card}>
      <div className={styles.kpis}>{([['Income',result.income],['Spent',result.spent],['Remaining',result.remaining]] as const).map(([label,value])=>
        <div key={label}>
          <small>{label}</small>
          <strong data-testid={'insights-'+label.toLowerCase()} data-negative={value!==null && value<0}>
            {value===null?'Not set':money(value)}
          </strong>
        </div>)}
      </div>
      <p className={styles.muted}>Remaining uses your current limit minus recorded expenses, before unpaid bills.</p>
    </section>

    <section className={styles.card}>
      <div className={styles.heading}><h2>Daily spending</h2>
        {entries.length>0&&<small>Peak {money(peak)}</small>}
      </div>
      {result.spent>0?<React.Fragment key={month}>
        <div role="img" className={styles.chart} aria-label={'Daily recorded spending, '+monthLabel(month)+', total '+money(result.spent)+', peak '+money(peak)}>
          {result.daily.map(day=><span key={day.date} title={dayLabel(day.date)+' · '+money(day.amount)}>
            <i style={{height:day.amount/peak*100+'%'}}/>
          </span>)}
        </div>
        <div className={styles.axis}>{result.daily.filter((day,i)=>i===0||i===result.daily.length-1)
          .map(day=><span key={day.date}>{dayLabel(day.date)}</span>)}</div>
        <details><summary>Daily amounts</summary>
          {entries.map(day=><p className={styles.heading} key={day.date}>
            <span>{dayLabel(day.date)}</span><b>{money(day.amount)}</b>
          </p>)}
        </details>
      </React.Fragment>:<p className={styles.muted}>No recorded expenses in this month.</p>}
    </section>
    {!!result.categories.length&&<section className={styles.card}>
      <h2>Spending by category</h2>
      <Categories items={result.categories} spent={result.spent}/>
    </section>}

    <section className={styles.card}>
      <div className={styles.heading}><h2>Budget by category</h2><small>Current limits</small></div>
      {result.budgets.length?result.budgets.map(b=>
        <div key={b.id} className={styles.budget}>
          <div className={styles.heading}><span>{b.category}</span><small>{money(b.used)} / {money(b.limit)}</small></div>
          <div className={styles.track} role="progressbar" aria-label={b.category+' budget used'} aria-valuenow={Math.min(100,Math.round(b.used/b.limit*100))}>
            <i style={{width:Math.min(100,b.used/b.limit*100)+'%'}}/>
          </div>
          {b.used/b.limit*100>=b.alertPercent&&<small>{b.used>=b.limit?'Limit reached':'Spending threshold reached'}</small>}
        </div>):<p className={styles.muted}>No category limits set.</p>}
      <button className={styles.cta} onClick={onBudgets}>View budgets</button>
    </section>
    <button className={styles.card+' '+styles.goals} onClick={onGoals}>
      <b>Savings goals ›</b>
      <span className={styles.muted}>{savings.length?money(savings.reduce((n,g)=>n+g.saved,0))+' saved':'Set savings targets and track progress'}</span>
    </button>
  </section>;
}
