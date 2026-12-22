'use client';
import React, {useMemo, useState} from 'react';
import {ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ChevronRight, Plus, ReceiptText} from 'lucide-react';
import type {FinanceState, financeTotals} from '@/lib/fitness/finance';
import {accountSummary, includesSpending} from '@/lib/fitness/finance-accounts';
import {goalProgress} from '@/lib/fitness/finance-workflows';
import {financeInsights, spendingWeek, unpaidBills} from './finance-insights-model';
import s from './finance-overview.module.css';

const euros = new Intl.NumberFormat('it-IT', {style:'currency', currency:'EUR'});
export const money = (cents: number) => euros.format(cents / 100);
const dateLabel = new Intl.DateTimeFormat('en-GB', {day:'numeric', month:'short', timeZone:'UTC'});
const monthLabel = new Intl.DateTimeFormat('en-GB', {month:'long', year:'numeric', timeZone:'UTC'});
const weekday = new Intl.DateTimeFormat('en-GB', {weekday:'short', timeZone:'UTC'});
const date = (key: string) => new Date(key + 'T12:00:00Z');
const short = (key: string) => dateLabel.format(date(key));
const rate = (n: number, limit: number) => Math.min(100, n / Math.max(limit, 1) * 100) + '%';

type Tx = FinanceState['transactions'][number];
type Rows = {finance: FinanceState; editTransaction: (id: string) => void; recent?: boolean};

export function FinanceLedger({finance, editTransaction, recent=false}: Rows) {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(50);
  const accounts = useMemo(() => new Map(finance.accounts.map(a => [a.id, a.name])), [finance.accounts]);
  const ordered = useMemo(() => [...finance.transactions].reverse().sort((a,b) => b.date.localeCompare(a.date)), [finance.transactions]);
  const filter = query.trim().toLowerCase();
  const matches = (t: Tx) => [t.note,t.category,t.kind,t.date,accounts.get(t.accountId),accounts.get(t.toAccountId)]
    .some(field => field?.toLowerCase().includes(filter));
  const rows = recent ? ordered.slice(0,3) : filter ? ordered.filter(matches) : ordered;
  return <div className={s.ledger}>
    {!recent && ordered.length>0 && <input aria-label="Search transactions" type="search" value={query}
      placeholder="Find a note, account or category" onChange={event => {setLimit(50);setQuery(event.target.value);}} />}
    {!rows.length && <p role="status">{filter?'No matching transactions.':'No transactions yet.'}</p>}
    {rows.slice(0,limit).map(t => {
      const transfer = t.kind==='Transfer';
      const Icon = transfer ? ArrowLeftRight : t.kind==='Expense' ? ArrowUpRight : ArrowDownLeft;
      const title = t.note.trim() || t.category;
      const amount = (transfer ? '' : t.kind==='Expense' ? '−' : '+') + money(t.amount);
      return <button key={t.id} className={s.entry} data-kind={t.kind} aria-label={title}
        aria-describedby={'ledger-' + encodeURIComponent(t.id)} onClick={() => editTransaction(t.id)}>
        <Icon size={17} aria-hidden="true"/>
        <span><b>{title}</b><small id={'ledger-' + encodeURIComponent(t.id)}>
          <span className={s.reader}>{t.kind} {amount} · </span>
          {recent?short(t.date):t.date} · {accounts.get(t.accountId)}
          {transfer ? ' → ' + accounts.get(t.toAccountId) : t.note.trim() ? ' · ' + t.category : ''}
        </small></span>
        <strong>{amount}</strong>
      </button>;
    })}
    {rows.length>limit && <button className={s.link} onClick={()=>setLimit(n=>n+50)}>Show more · {rows.length-limit} left</button>}
  </div>;
}

export function Categories({items, spent}: {items: {name:string; amount:number}[]; spent:number}) {
  return <span className={s.categories}>
    {items.map(row => <span key={row.name}>
      <span>{row.name}</span>
      <span className={s.track} aria-hidden="true"><i style={{width:rate(row.amount, spent)}}/></span>
      <b>{money(row.amount)}</b>
    </span>)}
  </span>;
}

type OverviewProps = {
  finance: FinanceState; today: string; totals: ReturnType<typeof financeTotals>;
  navigate: (id:string)=>void; setBudget: ()=>void; addTransaction: (transfer:boolean)=>void;
  editTransaction: (id:string)=>void; openAuth: ()=>void; demo: boolean; locked: boolean;
};

export function FinanceOverview({finance:f, today, totals, navigate, setBudget, addTransaction,
  editTransaction, openAuth, demo, locked}: OverviewProps) {
  const summary = accountSummary(f.accounts, totals.balances);
  const included = f.accounts.filter(includesSpending).length;
  const goals = f.goals.filter(g => g.kind==='Goal');
  const debts = f.goals.filter(g => g.kind==='Debt');
  const savings = goalProgress(goals);
  const week = spendingWeek(f, today);
  const peak = Math.max(1,...week.days.map(day=>day.amount));
  const {categories} = financeInsights(f,today.slice(0,7),today);
  const [next] = unpaidBills(f);
  const month = monthLabel.format(date(today));
  const accounts = () => navigate('finance-accounts');
  const noAccounts = !f.accounts.length;

  return <div className={'fm-finance ' + s.overview} data-figma-node="3:263">
    <header className={s.heading}><h1>Financials</h1><span>{month}</span></header>
    {demo && <div className={s.demo}>Demo · sample balances<button onClick={openAuth}>Sign in ›</button></div>}
    <div className={s.columns}>
      <div className={s.column}>
        <section className={s.summary} aria-label="Monthly balance and budget">
          <div className={s.pair}>
            <button onClick={accounts} aria-label="Accounts ›" aria-describedby="spending-summary">
              <span id="spending-summary">
                <span>Spending balance <ChevronRight size={14} aria-hidden="true"/></span>
                <strong data-negative={summary.spending<0}>{included?money(summary.spending):'—'}</strong>
                <small>{included?included + (included===1?' account':' accounts') + ' included':noAccounts?'Add an account':'All excluded'}</small>
              </span>
            </button>
            <button onClick={setBudget} className="fm-safe" disabled={locked}
                    aria-label="Set monthly budget" aria-describedby="budget-summary">
              <span id="budget-summary">
                <span className={s.reader}>{month}</span>
                <span>Budget left <ChevronRight size={14} aria-hidden="true"/></span>
                <strong data-negative={f.budget>0 && totals.safe<0}>{f.budget?money(totals.safe):'Not set'}</strong>
                <small>{f.budget?(totals.safe<0?'Over limit':'After bills'):'Set monthly limit'}</small>
              </span>
            </button>
          </div>
          {f.budget>0 && <div className={s.track} aria-hidden="true">
            <i style={{width:rate(totals.spent,f.budget)}}/>
            <i style={{width:rate(totals.committed,f.budget)}}/>
          </div>}
          <div className={s.breakdown}>
            <span>Spent<b>{money(totals.spent)}</b></span>
            <span>Unpaid bills<b>{money(totals.committed)}</b></span>
            <span>Income<b>{money(totals.income)}</b></span>
          </div>
        </section>

        {noAccounts && <section className={s.card}>
          <p>Start with your opening balance. Transfers need two accounts.</p>
          <button className={s.link} onClick={accounts}>Add first account ›</button>
        </section>}
        <div className={s.actions}>
          <button data-pill="teal" disabled={locked || noAccounts} onClick={()=>addTransaction(false)}>
            <Plus size={18} aria-hidden="true"/>Add transaction
          </button>
          <button data-pill="slate" disabled={locked || f.accounts.length<2} onClick={()=>addTransaction(true)}>
            <ArrowLeftRight size={16} aria-hidden="true"/>Transfer
          </button>
        </div>

        <section className={s.card} aria-label="Monthly plan">
          <button className={s.bill} onClick={()=>navigate('finance-recurring')}
                  aria-label="Recurring payments ›" aria-describedby="finance-bill">
            <ReceiptText size={18} aria-hidden="true"/>
            <span id="finance-bill">
              <span><b>{next?'Next bill':'Recurring payments'}</b>
                <small data-negative={!!next && next.nextDate<today}>
                  {next ? (next.nextDate<today?'Overdue · ':next.nextDate===today?'Due today · ':'') + short(next.nextDate) : 'No upcoming bills'}
                </small></span>
              {next && <span><b>{next.title}</b><strong>{money(next.amount)}</strong></span>}
            </span>
            <ChevronRight size={16} aria-hidden="true"/>
          </button>
          <div className={s.limit}>
            <span>Monthly limit <b>{f.budget?money(f.budget):'Not set'}</b></span>
            <button className={s.link} onClick={()=>navigate('finance-budgets')}>Budgets ›</button>
          </div>
        </section>
      </div>

      <div className={s.column}>
        <button className={s.trend} onClick={()=>navigate('Insights')}>
          <span className={s.line}><b>Last 7 days</b><span>{short(week.days[0].date)} – {short(today)}</span></span>
          <span className={s.chart}>
            <span><strong>{money(week.spent)}</strong><small>{week.spent?'Recorded spend':'No expenses'}</small></span>
            <span className={s.bars}>
              {week.days.map(day=><span key={day.date} title={short(day.date)+' · '+money(day.amount)}>
                <span className={s.reader}>{short(day.date)} {money(day.amount)}</span>
                <span className={s.bar} aria-hidden="true"><i style={{height:rate(day.amount,peak)}}/></span>
                <span aria-hidden="true">{weekday.format(date(day.date)).slice(0,2)}</span>
              </span>)}
            </span>
          </span>
          <span className={s.line}><b>Spending by category</b><span className={s.link}>Insights ›</span></span>
          <small>{month} · {money(totals.spent)} spent</small>
          <Categories items={categories.slice(0,3)} spent={totals.spent}/>
        </button>

        <section className={s.card}>
          <div className={s.line}><h2>Recent transactions</h2>
            <button className={s.link} onClick={()=>navigate('finance-ledger')}>Ledger ›</button>
          </div>
          <FinanceLedger finance={f} editTransaction={editTransaction} recent/>
        </section>
      </div>

      <section className={s.assets} aria-label="Balances and goals">
        <div className={s.kinds}>
          {(['Cash','Card','Savings'] as const).map(kind=>{
            const rows=f.accounts.filter(a=>a.kind===kind);
            const balance=rows.reduce((n,a)=>n+totals.balances[a.id],0);
            return <button key={kind} onClick={accounts}>
              {kind==='Card'?'Bank':kind}<b data-negative={balance<0}>{rows.length?money(balance):'—'}</b>
            </button>;
          })}
        </div>
        <div className={s.goals}>
          <button onClick={()=>navigate('finance-savings-section')}>
            <span>Savings goal</span><b>{goals.length?money(savings.saved)+' / '+money(savings.target):'Set a goal'}</b>
          </button>
          <button onClick={()=>navigate('finance-debt-section')}>
            <span>Outstanding debt</span><b>{debts.length?money(goalProgress(debts).remaining):'Track debt'}</b>
          </button>
        </div>
      </section>
    </div>
  </div>;
}
