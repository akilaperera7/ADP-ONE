'use client';
import React,{useId,useState} from 'react';
import type {FinanceState} from '@/lib/fitness/finance';
import {financeInsights,financeInsightMonths} from './finance-insights-model';
import styles from './finance-insights.module.css';
const money=(n:number)=>new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'}).format(n/100);
const monthLabel=(month:string)=>new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T12:00:00Z'));
export function FinanceInsights({finance,today,demo,onBack,onBudgets,onGoals}:{finance:FinanceState;today:string;demo:boolean;onBack:()=>void;onBudgets:()=>void;onGoals:()=>void}){
 const [month,setMonth]=useState(today.slice(0,7));
 const id=useId();const result=financeInsights(finance,month,today);
 const max=Math.max(1,...result.daily.map(d=>d.amount));
 const points=result.daily.map((d,i)=>[i*322/Math.max(1,result.daily.length-1),82-d.amount/max*74]);
 const path=points.map(([x,y],i)=>`${i?'L':'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');
 const area=path+` L${points.at(-1)?.[0]??0} 90 L0 90 Z`;
 const ticks=[...new Set([0,Math.round((points.length-1)/3),Math.round((points.length-1)*2/3),points.length-1])];
 const savings=finance.goals.filter(g=>g.kind==='Goal');
 return <section className={`${styles.screen} finance-insights-screen`} data-figma-node="10:1139">
 <header className={styles.brand}><img src="/assets/brand/l-prism-dark.svg" alt="" width="36" height="36"/><strong>ADP One</strong><button onClick={onBack}>‹ Financials</button></header>
 <h1>Spending insights</h1><p className={styles.muted}>Understand your money</p>
 <p className={styles.context}>{demo?'DEMO · isolated sample workspace':'YOUR LEDGER · EUR'}</p>
 <div className={styles.kpis}>{([['Income',result.income],['Spent',result.spent],['Remaining',result.remaining]] as const).map(([label,value])=><div key={label}><small>{label}</small><strong data-testid={`insights-${label.toLowerCase()}`}>{value===null?'Not set':money(value)}</strong></div>)}</div>
 <section className={styles.card}><div className={styles.heading}><h2>Spending trend</h2><select aria-label="Spending period" value={month} onChange={e=>setMonth(e.target.value)}>{financeInsightMonths(today).map(m=><option key={m} value={m}>{m===today.slice(0,7)?'This month':monthLabel(m)}</option>)}</select></div>
 {result.spent>0?<><svg className={styles.chart} viewBox="0 0 322 90" role="img" aria-label={`Daily recorded spending, ${monthLabel(month)}, total ${money(result.spent)}`} preserveAspectRatio="none"><defs><linearGradient id={id} x1="0%" x2="0%" y1="0%" y2="100%"><stop offset="0" stopColor="#7fe2e5" stopOpacity=".3"/><stop offset="1" stopColor="#7fe2e5" stopOpacity="0"/></linearGradient></defs><path d={area} fill={`url(#${id})`}/><path d={path} fill="none" stroke="#7fe2e5" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round"/>{points.length===1&&<circle cx="0" cy={points[0][1]} r="3" fill="#7fe2e5"/>}</svg><div className={styles.axis}>{ticks.map(i=><span key={i}>{new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(result.daily[i].date+'T12:00:00Z'))}</span>)}</div></>:<p className={styles.empty}>No recorded expenses in this month.</p>}
 </section>
 <section className={styles.card}><div className={styles.heading}><h2>Budget by category</h2><small>{month===today.slice(0,7)?'Monthly':'Current limits'}</small></div>{result.budgets.length?result.budgets.map(b=><div key={b.id} className={styles.budget}><div><span>{b.category}</span><small>{money(b.used)} / {money(b.limit)}</small></div><div className={styles.track} role="progressbar" aria-label={`${b.category} budget used`} aria-valuenow={Math.min(100,Math.round(b.used/b.limit*100))}><i style={{width:`${Math.min(100,b.used/b.limit*100)}%`}}/></div>{b.used/b.limit*100>=b.alertPercent&&<small>{b.used>=b.limit?'Limit reached':'Spending threshold reached'}</small>}</div>):<p className={styles.muted}>No category limits set. Set a budget to track spending.</p>}</section>
 <button className={`${styles.card} ${styles.goals}`} onClick={onGoals}><h2>Your goals</h2><p className={styles.muted}>{savings.length?`${money(savings.reduce((n,g)=>n+g.saved,0))} saved across ${savings.length} ${savings.length===1?'goal':'goals'}`:'Set savings targets and track progress'}</p></button>
 <button className={styles.cta} onClick={onBudgets}>View budgets</button>
 </section>;
}
