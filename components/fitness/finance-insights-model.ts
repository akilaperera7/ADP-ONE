import type {FinanceState} from '@/lib/fitness/finance';

/** Ledger amounts are integer cents. Every dated entry in the selected month counts,
 * exactly like financeTotals; a transfer or unposted recurring forecast never does. */
export function financeInsights(f:FinanceState,month:string,today:string){
 const [year,m]=month.split('-').map(Number);
 const days=new Date(Date.UTC(year,m,0)).getUTCDate();
 const rows=f.transactions.filter(t=>t.date.slice(0,7)===month);
 const expenses=rows.filter(t=>t.kind==='Expense');
 const spent=expenses.reduce((n,t)=>n+t.amount,0);
 const income=rows.filter(t=>t.kind==='Income').reduce((n,t)=>n+t.amount,0);
 const end=month===today.slice(0,7)?Math.max(Number(today.slice(-2)),...rows.map(t=>Number(t.date.slice(-2)))):days;
 const daily=Array.from({length:end},(_,i)=>({date:`${month}-${String(i+1).padStart(2,'0')}`,amount:0}));
 for(const t of expenses)daily[Number(t.date.slice(-2))-1].amount+=t.amount;
 const byCategory=new Map<string,number>();
 const labels=new Map<string,string>();
 for(const t of expenses){const key=t.category.trim().toLowerCase();if(!labels.has(key))labels.set(key,t.category.trim());byCategory.set(key,(byCategory.get(key)??0)+t.amount);}
 const budgets=(f.categoryBudgets??[]).map(b=>({...b,used:byCategory.get(b.category.trim().toLowerCase())??0}));
 const categories=Array.from(byCategory,([key,amount])=>({name:labels.get(key)!,amount})).sort((a,b)=>b.amount-a.amount);
 return {spent,income,remaining:f.budget>0?f.budget-spent:null,daily,budgets,categories};
}
export function financeInsightMonths(today:string){const [year,month]=today.split('-').map(Number);return [0,1,2,3,4,5,6,7,8,9,10,11].map(n=>new Date(Date.UTC(year,month-1-n,1)).toISOString().slice(0,7));}

/** These are profile calendar dates, not instants in the browser's timezone. */
export function spendingWeek(f: FinanceState, today: string) {
  const end = Date.parse(today + 'T12:00:00Z');
  const days = Array.from({length: 7}, (_, index) => ({
    date: new Date(end - (6 - index) * 86400000).toISOString().slice(0, 10),
    amount: 0,
  }));
  const byDate = new Map(days.map(day => [day.date, day]));
  for (const tx of f.transactions) {
    const day = byDate.get(tx.date);
    if (day && tx.kind === 'Expense') day.amount += tx.amount;
  }
  return {days, spent: days.reduce((sum, day) => sum + day.amount, 0)};
}

/** Show the next unposted occurrence, even if overdue or beyond this budget month. */
export function unpaidBills(f: FinanceState) {
  return f.recurring.filter(bill => bill.active && !f.transactions.some(
    tx => tx.recurringId === bill.id && tx.date === bill.nextDate
  )).sort((a, b) => a.nextDate.localeCompare(b.nextDate));
}
