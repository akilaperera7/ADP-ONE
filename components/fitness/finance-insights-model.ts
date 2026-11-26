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
 for(const t of expenses){const key=t.category.trim().toLowerCase();byCategory.set(key,(byCategory.get(key)??0)+t.amount);}
 const budgets=(f.categoryBudgets??[]).map(b=>({...b,used:byCategory.get(b.category.trim().toLowerCase())??0}));
 return {spent,income,remaining:f.budget>0?f.budget-spent:null,daily,budgets};
}
export function financeInsightMonths(today:string){const [year,month]=today.split('-').map(Number);return [0,1,2,3,4,5,6,7,8,9,10,11].map(n=>new Date(Date.UTC(year,month-1-n,1)).toISOString().slice(0,7));}
