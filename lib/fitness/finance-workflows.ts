import type {FinanceState} from './finance';
type Tx=FinanceState['transactions'][number];
type Goal=FinanceState['goals'][number];
export const categoryKey=(value:string)=>value.trim().toLowerCase();
export function cents(value:string,allowZero=false){
 const s=value.trim().replace(',','.');if(!/^\d+(?:\.\d{1,2})?$/.test(s))throw Error('Enter a valid amount with at most two decimal places.');
 const [whole,fraction='']=s.split('.'),n=Number(whole)*100+Number(fraction.padEnd(2,'0'));if(!Number.isSafeInteger(n)||n>100000000000||(!allowZero&&n===0))throw Error('Amount is out of range.');return n;
}
export function replaceRecord<T extends {id:string}>(rows:T[],record:T,editId=''):T[]{
 if(editId){if(!rows.some(r=>r.id===editId))throw Error('Record no longer exists. Reload and try again.');return rows.map(r=>r.id===editId?{...record,id:editId}:r);}
 if(rows.some(r=>r.id===record.id))throw Error('Duplicate record.');return [...rows,record];
}
export function destinationChoices(f:FinanceState,from:string){return f.accounts.filter(a=>a.id!==from);}
export function upsertTransaction(f:FinanceState,tx:Tx,editId=''):FinanceState{
 if(!f.accounts.some(a=>a.id===tx.accountId)||tx.kind==='Transfer'&&!destinationChoices(f,tx.accountId).some(a=>a.id===tx.toAccountId))throw Error('Choose valid, different accounts.');
 if(!Number.isSafeInteger(tx.amount)||tx.amount<=0||tx.amount>100000000000)throw Error('Enter a positive amount.');
 const old=f.transactions.find(t=>t.id===editId);if(old?.receivableId){const claim=f.receivables?.find(r=>r.id===old.receivableId);if(!claim||tx.kind!=='Income'||tx.amount+f.transactions.filter(t=>t.id!==old.id&&t.receivableId===claim.id).reduce((n,t)=>n+t.amount,0)>claim.amount)throw Error('Repayment must remain income and cannot exceed the outstanding amount.');}
 if(old?.recurringId&&(tx.date!==old.date||tx.kind!==old.kind))throw Error('Posted recurring entries must retain their original date and type.');
 return {...f,transactions:replaceRecord(f.transactions,{...tx,toAccountId:tx.kind==='Transfer'?tx.toAccountId:'',recurringId:old?.recurringId??'',...(old?.receivableId?{receivableId:old.receivableId}:{})},editId)};
}
export function recurringEligible(f:FinanceState,id:string,expectedDate:string,today:string){
 const r=f.recurring.find(x=>x.id===id);return !!r&&r.active&&r.nextDate===expectedDate&&expectedDate<=today&&!f.transactions.some(t=>t.id===`recurring:${id}:${expectedDate}`||(t.recurringId===id&&t.date===expectedDate));
}
export function advanceMonthly(date:string,anchor:number){const [y,m]=date.split('-').map(Number),last=new Date(Date.UTC(y,m+1,0)).getUTCDate();return new Date(Date.UTC(y,m,Math.min(anchor,last))).toISOString().slice(0,10);}
export function markRecurringPaid(f:FinanceState,id:string,expectedDate:string,today:string):FinanceState{
 if(!recurringEligible(f,id,expectedDate,today))throw Error('Payment is not due, is paused, or was already posted. Reload if needed.');
 const r=f.recurring.find(x=>x.id===id)!;const anchor=r.anchorDay??Number(r.nextDate.slice(-2));
 return {...f,transactions:[...f.transactions,{id:`recurring:${id}:${expectedDate}`,accountId:r.accountId,toAccountId:'',kind:'Expense',amount:r.amount,date:expectedDate,category:r.category,note:r.title,recurringId:id}],recurring:f.recurring.map(x=>x.id===id?{...x,anchorDay:anchor,nextDate:advanceMonthly(expectedDate,anchor)}:x)};
}
export function applyGoalContribution(f:FinanceState,id:string,amount:number):FinanceState{
 const goal=f.goals.find(g=>g.id===id);if(!goal)throw Error('Goal no longer exists.');if(!Number.isSafeInteger(amount)||amount<=0||amount>goal.target-goal.saved)throw Error('Enter a positive amount no greater than the remaining amount.');
 return {...f,goals:f.goals.map(g=>g.id===id?{...g,saved:g.saved+amount}:g)};
}
export function goalProgress(goals:Goal[]){const target=goals.reduce((s,g)=>s+g.target,0),saved=goals.reduce((s,g)=>s+Math.min(g.target,g.saved),0);return {target,saved,remaining:target-saved};}
export function monthlyCategoryUsage(f:FinanceState,today:string,category:string){return f.transactions.filter(t=>t.kind==='Expense'&&t.date.slice(0,7)===today.slice(0,7)&&categoryKey(t.category)===categoryKey(category)).reduce((n,t)=>n+t.amount,0);}
export function spendingTrend(f:FinanceState,today:string){const count=Number(today.slice(-2));let cumulative=0;return Array.from({length:count},(_,i)=>{const date=today.slice(0,7)+'-'+String(i+1).padStart(2,'0');cumulative+=f.transactions.filter(t=>t.kind==='Expense'&&t.date===date).reduce((n,t)=>n+t.amount,0);return {date,cumulative};});}

export type Receivable=NonNullable<FinanceState['receivables']>[number];
export const receivedFor=(f:FinanceState,id:string)=>f.transactions.filter(t=>t.receivableId===id).reduce((n,t)=>n+t.amount,0);
export const outstandingReceivables=(f:FinanceState)=>(f.receivables??[]).reduce((n,r)=>n+Math.max(0,r.amount-receivedFor(f,r.id)),0);
export function upsertReceivable(f:FinanceState,r:Receivable,editId=''):FinanceState{if(!r.person.trim()||!Number.isSafeInteger(r.amount)||r.amount<=0||r.amount<receivedFor(f,editId||r.id))throw Error('Enter a person and an amount not below recorded repayments.');return {...f,receivables:replaceRecord(f.receivables??[],r,editId)};}
export function receiveRepayment(f:FinanceState,id:string,accountId:string,amount:number,date:string,transactionId:string):FinanceState{const r=f.receivables?.find(x=>x.id===id);if(!r||!f.accounts.some(a=>a.id===accountId)||!Number.isSafeInteger(amount)||amount<=0||amount>r.amount-receivedFor(f,id))throw Error('Select an account and enter a positive amount within the outstanding balance.');const tx:Tx={id:transactionId,accountId,toAccountId:'',kind:'Income',amount,date,category:'Receivable repayment',note:('Repayment from '+r.person).slice(0,300),recurringId:'',receivableId:id};return {...f,transactions:replaceRecord(f.transactions,tx)};}
