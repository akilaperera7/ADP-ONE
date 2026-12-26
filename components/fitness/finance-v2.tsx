'use client';
import {usePreviewDocumentStorage,useStagingAccess} from './staging-access-gate';
import React,{useEffect,useRef,useState} from 'react';
import {FinanceLedger, FinanceOverview, money} from './finance-overview';
import {useProfileDay} from './use-profile-day';
import styles from './finance-overview.module.css';
import {toast} from 'sonner';
import {useFitness} from './store';
import {uid} from '@/lib/fitness/model';
import {DOCUMENT_WRITE_HEADERS} from '@/lib/fitness/document-write-version';
import {FinanceState,emptyFinance,financeTotals,financeSchema} from '@/lib/fitness/finance';
import {cents,replaceRecord,upsertTransaction,markRecurringPaid,recurringEligible,applyGoalContribution,monthlyCategoryUsage,categoryKey,destinationChoices} from '@/lib/fitness/finance-workflows';
import {accountSummary,includesSpending,upsertAccount} from '@/lib/fitness/finance-accounts';
import {Button,Field,Modal} from './common';
import {FinanceInsights} from './finance-insights';
import {previewDocumentKey,readPreviewDocument,writePreviewDocument} from '@/lib/fitness/preview-documents';
export default function FinanceV2({createTransaction,onHandled}:{createTransaction?:boolean;onHandled?:()=>void}){const previewStorage=usePreviewDocumentStorage(),staging=useStagingAccess();const {demo,account,openAuth,data,readStatus,refresh}=useFitness();const [f,setF]=useState<FinanceState>(emptyFinance),[busy,setBusy]=useState(false),[error,setError]=useState(''),[mode,setMode]=useState(''),[view,setView]=useState('Overview'),[editId,setEditId]=useState(''),[loaded,setLoaded]=useState(false);const [transferDefault,setTransferDefault]=useState(false),[txKind,setTxKind]=useState('Expense'),[from,setFrom]=useState(''),[conflict,setConflict]=useState(false),[goalDefault,setGoalDefault]=useState('Goal');const writeLock=useRef(false),generation=useRef(0);const today=useProfileDay(data.targets.timezone);const totals=financeTotals(f,today);
 const debts=f.goals.filter(goal=>goal.kind==='Debt');
 const accountsPage=view==='finance-accounts';
 const load=async()=>{const token=++generation.current;setLoaded(false);setError('');setConflict(false);try{if(demo){const value=readPreviewDocument(previewStorage,previewDocumentKey('finance'),raw=>{const parsed=financeSchema.safeParse(raw);return parsed.success?parsed.data:undefined;});if(token===generation.current){setF(value??emptyFinance());setLoaded(true);}return;}if(!account)throw Error('Sign in to load financial records.');const r=await fetch('/api/finance',{cache:'no-store',signal:AbortSignal.timeout(20000)}),v=await r.json() as FinanceState&{error?:string};if(!r.ok)throw Error(v.error||'Financials could not be loaded.');const checked=financeSchema.safeParse(v);
 if(!checked.success)throw Error('Financial records could not be read. Reload to try again.');
 if(token===generation.current){setF(checked.data);setLoaded(true);}}catch(e){if(token===generation.current)setError((e as Error).message);}};
 useEffect(()=>{setMode('');setEditId('');setF(emptyFinance());void load();return()=>{generation.current++;};},[demo,account?.id]);
 useEffect(()=>{
   const sync=()=>{
     const params=new URLSearchParams(location.hash.split('?')[1]||'');
     const section=params.get('section');
     const sections=['finance-accounts','finance-budgets','finance-recurring','finance-savings-section','finance-debt-section','finance-ledger'];
     setView(params.get('view')==='insights'?'Insights':section&&sections.includes(section)?section:'Overview');
   };
   sync();
   window.addEventListener('hashchange',sync);
   return ()=>window.removeEventListener('hashchange',sync);
 },[]);
 const navigateView=(next:string)=>{
   const params=new URLSearchParams(location.hash.split('?')[1]||'');
   params.delete('section');
   params.delete('payment');
   params.delete('view');
   if(next==='Insights')params.set('view','insights');
   if(next.startsWith('finance-'))params.set('section',next);
   const hash='#financials'+(params.size?'?'+params.toString():'');
   if(location.hash!==hash)location.hash=hash;
   setView(next);
 };
 useEffect(()=>{
   if(!accountsPage && mode==='Account'){setMode('');setEditId('');}
   window.scrollTo(0,0);
 },[view]);
 const save=async(next:FinanceState)=>{if(!loaded||writeLock.current||conflict)return false;const token=generation.current;let uncertain=false;writeLock.current=true;setBusy(true);try{const checked=financeSchema.safeParse(next);if(!checked.success)throw Error(checked.error.issues.map(issue=>issue.message).slice(0,3).join(" · "));next=checked.data;if(demo){const saved={...next,revision:next.revision+1};const durable=writePreviewDocument(previewStorage,previewDocumentKey('finance'),saved);setF(saved);setError('');toast(staging?'Updated temporary workspace (memory only)':durable?'Updated sample workspace':'Updated sample workspace; browser storage unavailable');window.dispatchEvent(new Event('adp-finance-changed'));return true;}uncertain=true;const r=await fetch('/api/finance',{method:'POST',signal:AbortSignal.timeout(20000),headers:{...DOCUMENT_WRITE_HEADERS,'X-ADP-Expected-Account':account!.id},body:JSON.stringify(next)}),v=await r.json() as FinanceState&{error?:string};if(!r.ok){// The API also returns 400 for unexpected exceptions; that status does not prove a write was rejected.
 if([401,403,428].includes(r.status))uncertain=false;throw Error(v.error||'Financials could not be saved.');}if(token!==generation.current)return false;const confirmed=financeSchema.parse(v);if(confirmed.revision!==next.revision+1)throw Error('Unexpected financial document revision.');setF(confirmed);uncertain=false;setError('');window.dispatchEvent(new Event('adp-finance-changed'));return true;}catch(e){if(token===generation.current){if(uncertain){setConflict(true);setError('The save could not be confirmed. Reload records before trying again. '+(e as Error).message);}else setError((e as Error).message);}return false;}finally{writeLock.current=false;setBusy(false);}};
 const edit=(type:string,id:string)=>{setTransferDefault(false);if(!loaded||busy||conflict)return;setError('');setEditId(id);setMode(type);};
 const showAccounts=()=>{if(conflict)return;setError('');setMode('');setEditId('');navigateView('finance-accounts');};
 const closeAccountEditor=()=>{if(!busy){if(!conflict)setError('');setMode('');setEditId('');}};
 const accountEditor=mode==='Account';
 useEffect(()=>{if(accountsPage)window.scrollTo(0,0);},[accountsPage,accountEditor]);
 const selected=mode==='Transaction'?f.transactions.find(x=>x.id===editId):mode==='Recurring payment'?f.recurring.find(x=>x.id===editId):['Goal or debt','Contribution'].includes(mode)?f.goals.find(x=>x.id===editId):mode==='Category budget'?f.categoryBudgets?.find(x=>x.id===editId):mode==='Account'?f.accounts.find(x=>x.id===editId):undefined;
 const field=(k:string,fallback:string|number='')=>{const value=(selected as Record<string,unknown>|undefined)?.[k];return value==null?fallback:String(value);};
 const reminderHandled=useRef('');
 useEffect(()=>{const id=new URLSearchParams(window.location.hash.split('?')[1]||'').get('payment');if(id&&id!==reminderHandled.current&&f.recurring.some(x=>x.id===id)){reminderHandled.current=id;setEditId(id);setMode('Recurring payment');}},[f.revision]);
 useEffect(()=>{if(mode==='Transaction'){const t=f.transactions.find(x=>x.id===editId);setTxKind(t?.kind??(transferDefault?'Transfer':'Expense'));setFrom(t?.accountId??f.accounts[0]?.id??'');}},[mode,editId,transferDefault]);
 useEffect(()=>{
   if(!createTransaction||!loaded||busy||conflict||mode||view!=='Overview')return;
   onHandled?.();
   if(!f.accounts.length){toast.info('Add an account before recording a transaction.');showAccounts();return;}
   setTransferDefault(false);
   setEditId('');
   setMode('Transaction');
 },[createTransaction,loaded,busy,conflict,mode,view,f.accounts.length]);
 const discardReload=()=>{setMode('');setEditId('');void load();};
 const deletion = mode === 'Delete transaction' ? f.transactions.find(row => row.id === editId) : undefined;
 const deleteTransaction = async () => {
   if (!deletion || busy) return;
   if (await save({...f, transactions: f.transactions.filter(row => row.id !== deletion.id)})) {
     setMode('');
     setEditId('');
   }
 };
 const submit=async(e:React.FormEvent<HTMLFormElement>)=>{
  e.preventDefault();if(!loaded||writeLock.current||conflict)return;const q=new FormData(e.currentTarget),get=(k:string)=>String(q.get(k)||''),amount=(k:string,zero=false)=>cents(get(k),zero);let next=f;
  try{
   if(mode==='Account'){next=upsertAccount(f,{id:editId||uid(),name:get('name'),kind:get('kind') as FinanceState['accounts'][number]['kind'],opening:(get('amount').startsWith('-')?-1:1)*cents(get('amount').replace(/^-/,'')||'0',true),includeInSpendingBalance:q.has('includeInSpendingBalance')},editId);}
   if(mode==='Transaction')next=upsertTransaction(f,{id:editId||uid(),accountId:get('account'),toAccountId:get('to'),kind:get('kind') as FinanceState['transactions'][number]['kind'],amount:amount('amount'),date:get('date'),category:get('category'),note:get('note'),recurringId:''},editId);
   if(mode==='Recurring payment'){const old=f.recurring.find(r=>r.id===editId);const date=get('date');next={...f,recurring:replaceRecord(f.recurring,{...old,id:editId||uid(),title:get('name'),accountId:get('account'),amount:amount('amount'),category:get('category'),nextDate:date,active:old?.active??true,anchorDay:old?.nextDate===date?old.anchorDay??Number(date.slice(-2)):Number(date.slice(-2))},editId)};}
   if(mode==='Budget')next={...f,budget:amount('amount',true)};
   if(mode==='Category budget'){const category=get('category').trim();if((f.categoryBudgets??[]).some(b=>b.id!==editId&&categoryKey(b.category)===categoryKey(category)))throw Error('A budget for that category already exists.');next={...f,categoryBudgets:replaceRecord(f.categoryBudgets??[],{id:editId||uid(),category,limit:amount('amount'),alertPercent:Number(get('alertPercent'))},editId)};}
   if(mode==='Goal or debt'){const old=f.goals.find(g=>g.id===editId),target=amount('amount',!!old&&old.target===0),saved=amount('saved',true);if((target===0&&old?.target!==0)||saved>target&&!(old&&old.saved===saved&&old.target===target))throw Error('Saved or repaid cannot exceed the target.');const kind=get('kind') as FinanceState['goals'][number]['kind'];next={...f,goals:replaceRecord(f.goals,{...old,id:editId||uid(),title:get('name'),kind,target,saved,targetDate:get('targetDate')||undefined,linkedAccountId:get('linkedAccountId')||undefined,scheduledPayment:get('scheduledPayment')?amount('scheduledPayment',true):undefined},editId)};}
   if(mode==='Contribution')next=applyGoalContribution(f,editId,amount('amount'));
   if(await save(next)){setMode('');setEditId('');}
  }catch(e){setError((e as Error).message);}
 };
 const markPaid=(id:string,date:string)=>{if(writeLock.current||conflict)return;try{void save(markRecurringPaid(f,id,date,today));}catch(e){setError((e as Error).message);}};

 if(demo && readStatus==='unavailable')return <>
   <header className="one-page-head"><h1>Financials</h1></header>
   <section className="one-panel" role="alert">
     <p>Financial records unavailable. Check your connection.</p>
     <Button onClick={()=>void refresh()}>Retry</Button>
   </section>
 </>;
 if(!loaded)return <><header className="one-page-head"><h1>Financials</h1></header><section className="one-panel" role={error?'alert':'status'}><p>{error||'Loading financial records…'}</p>{error&&<Button onClick={()=>void load()}>Retry</Button>}</section></>;
 const savings=f.goals.filter(g=>g.kind==='Goal');
 const open=(m:string,transfer=false)=>{
   if(conflict||busy)return;
   setError('');
   setTransferDefault(transfer);
   setEditId('');
   setMode(m);
 };
 const summary=accountSummary(f.accounts,totals.balances);
 const editTransaction=(id:string)=>edit('Transaction',id);
 const hasBudget=f.budget>0;
 const detailMeta:Record<string,{title:string;sub:string;node:string}>={"finance-budgets":{"title":"Budgets","sub":"Plan monthly spending limits","node":"3:403"},"finance-recurring":{"title":"Recurring payments","sub":"Subscriptions and scheduled expenses","node":"3:454"},"finance-savings-section":{"title":"Savings goals","sub":"Track savings towards your goals","node":"21:1926"},"finance-debt-section":{"title":"Debt tracking","sub":"Track outstanding balances","node":"21:2003"},"finance-ledger":{"title":"Transactions","sub":"Your manual transaction history","node":"16:1602"}};
 const detail=detailMeta[view];
 const isDebt=view==='finance-debt-section';
 const goals=isDebt?debts:savings;
 const management = view==='finance-budgets'?(
   <section id={view} className="one-panel">
     <Button secondary onClick={()=>open('Budget')}>Edit overall limit</Button>
     <h2>Category limits</h2>
     {!f.categoryBudgets?.length && <p>No category limits yet.</p>}
     {(f.categoryBudgets??[]).map(b=>{
       const used=monthlyCategoryUsage(f,today,b.category);
       const ratio=used/b.limit*100;
       return <div className="v2-task" key={b.id}>
         <span>
           <b>{b.category}</b>
           <small>{money(used)} / {money(b.limit)} · {money(b.limit-used)} remaining</small>
           <div className="v2-track"><i style={{width:Math.min(100,ratio)+'%'}}/></div>
           {ratio>=b.alertPercent && <small role="status">{ratio>=100?'Limit reached':'Spending threshold reached'}</small>}
         </span>
         <Button secondary onClick={()=>edit('Category budget',b.id)}>Edit</Button>
       </div>;
     })}
     <Button secondary onClick={()=>open('Category budget')}>Add category budget</Button>
   </section>
 ):view==='finance-recurring'?(
   <section id={view} className="one-panel">
     <h2>Payment schedule</h2>
     <p>Marking a bill paid records an expense. Active monthly total · {money(f.recurring.filter(r=>r.active).reduce((n,r)=>n+r.amount,0))}</p>
     {[...f.recurring].sort((a,b)=>a.nextDate.localeCompare(b.nextDate)).map(r=>
       <div className="v2-task" key={r.id}>
         <span>
           <button onClick={()=>edit('Recurring payment',r.id)}><b>{r.title}</b></button>
           <small>{r.nextDate} · {money(r.amount)}</small>
         </span>
         <Button secondary disabled={busy||conflict||!recurringEligible(f,r.id,r.nextDate,today)}
                 onClick={()=>markPaid(r.id,r.nextDate)}>Mark paid</Button>
         <button aria-label={(r.active?'Pause ':'Resume ')+r.title} disabled={busy||conflict}
                 onClick={()=>void save({...f,recurring:f.recurring.map(v=>v.id===r.id?{...v,active:!v.active}:v)})}>
           {r.active?'Pause':'Resume'}
         </button>
       </div>)}
     {!f.recurring.some(r=>r.active)&&<p>No active recurring payments.</p>}
   </section>
 ):isDebt||view==='finance-savings-section'?(
   <section id={view} className="one-panel">
     <h2>{isDebt?'Repayments':'Progress'}</h2>
     {goals.map(g=><div key={g.id} className={styles.goalProgress}>
       <button onClick={()=>edit('Goal or debt',g.id)}>{g.title} · Edit</button>
       <b>{money(g.saved)} / {money(g.target)}</b>
       <div className="v2-track"><i style={{width:Math.min(100,g.target?g.saved/g.target*100:0)+'%'}}/></div>
       <p>{money(Math.max(0,g.target-g.saved))} remaining{g.targetDate?' · '+g.targetDate:''}</p>
       <Button secondary disabled={busy||conflict||g.saved>=g.target} onClick={()=>edit('Contribution',g.id)}>
         {isDebt?'Record repayment':'Add savings'}
       </Button>
     </div>)}
     {!goals.length && <p>{isDebt?'No debts yet.':'No savings goals yet.'}</p>}
     <Button secondary onClick={()=>{setGoalDefault(isDebt?'Debt':'Goal');open('Goal or debt');}}>
       {isDebt?'Add debt':'Add savings goal'}
     </Button>
   </section>
 ):view==='finance-ledger'?(
   <section id={view} className="one-panel">
     <h2>All transactions</h2>
     <FinanceLedger finance={f} editTransaction={editTransaction}/>
   </section>
 ):null;

 return <>{view==='Insights'?<FinanceInsights finance={f} today={today} demo={demo} onBack={()=>navigateView('Overview')} onBudgets={()=>navigateView('finance-budgets')} onGoals={()=>navigateView('finance-savings-section')}/>:accountsPage?<section className={styles.details+" finance-account-screen"} data-figma-node={accountEditor?'21:1881':'21:1835'}>
 <header className="finance-account-heading"><img src="/assets/brand/l-prism-dark.svg" alt=""/><strong>ADP One</strong><button disabled={busy} onClick={()=>accountEditor?closeAccountEditor():navigateView('Overview')}>{accountEditor?'‹ Accounts':'‹ Financials'}</button></header>
 <h1>{accountEditor?'Account details':'Accounts'}</h1><p className="finance-account-muted">{accountEditor?'Create or edit a manual account':'Manual balances in EUR'}</p>
 {!accountEditor&&demo&&<p className="finance-account-demo">DEMO • isolated sample workspace</p>}
 {error&&<p role="alert">{error}{conflict&&<Button secondary type="button" onClick={discardReload}>Discard draft and reload</Button>}</p>}
 {accountEditor?<form key={editId||'new'} onSubmit={submit} className="finance-account-form">
 <div className="finance-account-card"><Field label="Account name"><input name="name" defaultValue={field('name')} required maxLength={100}/></Field><Field label="Account type"><select name="kind" defaultValue={field('kind','Card')}><option value="Card">Bank</option><option>Cash</option><option>Savings</option></select></Field><Field label="Opening balance" hint="Manual opening balance in EUR"><input name="amount" type="number" step="0.01" min={-1000000000} max={1000000000} defaultValue={Number(field('opening',0))/100} required/></Field><Field label="Currency"><input value={f.currency} readOnly aria-label="Currency (EUR only)"/></Field></div>
 <label className="finance-account-card finance-account-toggle"><span><b>Include in spending balance</b><small>Turn off for reserved funds</small></span><input type="checkbox" name="includeInSpendingBalance" role="switch" defaultChecked={selected?includesSpending(selected as FinanceState['accounts'][number]):true}/></label>
 <button className="finance-account-primary" type="submit" disabled={busy||conflict}>Save account</button><button type="button" className="finance-account-cancel" disabled={busy} onClick={closeAccountEditor}>Cancel</button><p className="finance-account-muted">{demo?(staging?'Demo • changes are temporary and discarded on lock.':'Demo • changes are saved in this browser tab only.'):'Changes are saved to your account.'}</p></form>:<>
 <div className="finance-account-card finance-account-assets"><small>TOTAL ASSETS</small><strong>{money(summary.assets)}</strong><p className="finance-account-muted">Cash + bank + savings</p><p className="finance-account-muted">Spending balance: {money(summary.spending)}</p></div>
 <div className="finance-account-card"><div className="finance-account-list-heading"><h2>Your accounts</h2></div>{f.accounts.length?f.accounts.map(a=><button key={a.id} className="finance-account-row" aria-label={`Edit ${a.name}`} onClick={()=>edit('Account',a.id)}><span><b>{a.name}</b><small>{(a.kind==='Card'?'Bank':a.kind)+(includesSpending(a)?' · Included':' · Excluded')}</small></span><strong>{money(totals.balances[a.id])}</strong></button>):<p className="finance-account-muted">No accounts yet. Add your first manual account.</p>}</div>
 <button className="finance-account-primary" onClick={()=>edit('Account','')}>+ Add account</button><button className="finance-account-primary" disabled={f.accounts.length<2} onClick={()=>open('Transaction',true)}>Transfer between accounts</button></>}
 </section>:detail?<section className={styles.details+" finance-detail-screen"} data-figma-node={detail.node}><header className="finance-account-heading"><img src="/assets/brand/l-prism-dark.svg" alt=""/><strong>ADP One</strong><button onClick={()=>navigateView('Overview')}>‹ Financials</button></header><h1>{detail.title}</h1><p className="finance-account-muted">{detail.sub}</p>{demo&&<p className="finance-account-demo">DEMO · sample workspace</p>}{error&&<p role="alert">{error}{conflict&&<Button secondary onClick={discardReload}>Reload records</Button>}</p>}{view==='finance-budgets'&&<section className="finance-account-card finance-detail-hero"><small>MONTHLY SPENDING</small>
   <strong>{money(totals.spent)}{hasBudget?' / '+money(f.budget):' posted'}</strong>
   {hasBudget&&<div className="v2-track"><i style={{width:Math.min(100,totals.spent/f.budget*100)+'%'}}/></div>}
   <p>{hasBudget?'Budget left after unpaid bills · '+money(totals.safe):'No overall limit set'}</p>
   <p>Unpaid bills due this month · {money(totals.committed)}</p>
 </section>}{view==='finance-recurring'&&<section className="finance-account-card finance-detail-hero"><small>UNPAID THIS MONTH</small><strong>{money(totals.committed)}</strong><p>{f.recurring.filter(r=>r.active).length} active recurring payments</p></section>}{view==='finance-recurring'&&<Button disabled={!f.accounts.length||busy||conflict} onClick={()=>open('Recurring payment')}>+ Recurring payment</Button>}{view==='finance-ledger'&&<Button disabled={!f.accounts.length||busy||conflict} onClick={()=>open('Transaction')}>+ Transaction</Button>}{['finance-recurring','finance-ledger'].includes(view)&&!f.accounts.length&&<button className="finance-account-cancel" onClick={showAccounts}>Add an account first ›</button>}
   {management}
 </section>:<>
   {error&&<p role="alert">{error} <Button disabled={busy||!!mode} onClick={discardReload}>Reload records</Button></p>}
   <FinanceOverview finance={f} today={today} totals={totals}
     navigate={navigateView} setBudget={()=>open('Budget')}
     addTransaction={transfer=>open('Transaction',transfer)} editTransaction={editTransaction}
     demo={demo} openAuth={openAuth} locked={busy||conflict}/>
 </>}
 <Modal detail={mode==='Delete transaction'?undefined:'finance'} figmaNode={mode==='Transaction'?(editId?'21:2068':transferDefault?'10:1522':'3:346'):mode==='Category budget'||mode==='Budget'?'10:1567':mode==='Recurring payment'?'10:1607':mode==='Goal or debt'?(goalDefault==='Debt'?'21:2030':'21:1965'):undefined} parentLabel="Financials" open={!!mode&&!accountEditor} onClose={()=>{if(!busy){if(!conflict)setError('');setMode('');setEditId('');}}} title={mode==='Transaction'?(editId?'Edit transaction':transferDefault?'New transfer':'New transaction'):mode==='Contribution'?(f.goals.find(g=>g.id===editId)?.kind==='Debt'?'Record repayment':'Add savings'):mode} description={demo?'Preview changes remain in this browser tab and are not saved to an account.':'Entries are saved to your account; no bank connection is required.'}>{mode === 'Delete transaction' ? <section className="transaction-confirmation">
 <h3>{deletion?.category}</h3>
 {deletion && <p>{money(deletion.amount)} · {deletion.date} · {f.accounts.find(a=>a.id===deletion.accountId)?.name}</p>}
 <p>Removing this entry will update the account balance.</p>
 {error && <p role="alert">{error}{conflict&&<Button secondary type="button" onClick={discardReload}>Discard draft and reload</Button>}</p>}
 <Button secondary disabled={busy} onClick={()=>setMode('Transaction')}>Cancel</Button>
 <Button disabled={busy || conflict || !deletion} onClick={()=>void deleteTransaction()}>Delete transaction</Button>
 </section> : <form key={mode+editId} onSubmit={submit} className={mode==='Transaction'?'finance-transaction-form':undefined}>{error&&<p role="alert">{error}{conflict&&<Button secondary type="button" onClick={discardReload}>Discard draft and reload</Button>}</p>}{['Recurring payment','Goal or debt'].includes(mode)&&<Field label="Name"><input name="name" defaultValue={field('title')} required maxLength={100}/></Field>}{mode==='Goal or debt'&&<Field label="Type"><select name="kind" defaultValue={field('kind',goalDefault)}><option>Goal</option><option>Debt</option></select></Field>}{mode==='Transaction'&&<Field label="Type"><select name="kind" value={txKind} onChange={e=>setTxKind(e.target.value)}><option>Expense</option><option>Income</option><option disabled={f.accounts.length<2}>Transfer</option></select></Field>}<Field label={mode==='Budget'?'Monthly budget (€)':'Amount (€)'}><input name="amount" inputMode="decimal" placeholder="0.00" defaultValue={mode==='Transaction'&&!editId?'':Number(field(mode==='Goal or debt'?'target':mode==='Category budget'?'limit':'amount',mode==='Budget'?f.budget:0))/100} type="number" step="0.01" min={(['Transaction','Recurring payment','Contribution','Category budget'].includes(mode)||mode==='Goal or debt'&&Number(field('target',1))!==0)?0.01:0} required/></Field>{mode==='Goal or debt'&&<Field label="Saved or repaid (€)"><input name="saved" type="number" step="0.01" min="0" defaultValue={Number(field('saved',0))/100} required/></Field>}{mode==='Category budget'&&<><Field label="Category"><input name="category" required maxLength={100} defaultValue={field('category')}/></Field><Field label="In-app spending threshold (%)"><input name="alertPercent" type="number" min="1" max="100" step="1" defaultValue={field('alertPercent',80)} required/></Field></>}{mode==='Goal or debt'&&<><Field label="Target / repayment date (optional)"><input type="date" name="targetDate" defaultValue={field('targetDate')}/></Field><Field label="Linked account (reference only)"><select name="linkedAccountId" defaultValue={field('linkedAccountId')}><option value="">None</option>{f.accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></Field><Field label="Scheduled repayment amount (€; optional)"><input name="scheduledPayment" type="number" min="0" step="0.01" defaultValue={field('scheduledPayment')===''?'':Number(field('scheduledPayment'))/100}/></Field></>}{mode==='Contribution'&&<p>Manual tracking only. This does not change account balances or create a transaction. Remaining: {money(Math.max(0,Number(field('target'))-Number(field('saved'))))}</p>}{['Transaction','Recurring payment'].includes(mode)&&<><Field label="Account"><select name="account" {...(mode==='Transaction'?{value:from,onChange:(e:React.ChangeEvent<HTMLSelectElement>)=>setFrom(e.target.value)}:{defaultValue:field('accountId')})} required>{f.accounts.map(a=><option value={a.id} key={a.id}>{a.name}</option>)}</select></Field>{mode==='Transaction'&&txKind==='Transfer'&&<Field label="Destination account"><select key={from} name="to" required defaultValue={field('toAccountId')}><option value="">Choose destination</option>{destinationChoices(f,from).map(a=><option value={a.id} key={a.id}>{a.name}</option>)}</select></Field>}<Field label="Date"><input type="date" name="date" required defaultValue={field(mode==='Recurring payment'?'nextDate':'date',today)}/></Field><Field label="Category"><input name="category" required maxLength={100} defaultValue={field('category','Other')}
 onFocus={event=>{if(!editId&&event.currentTarget.value==='Other')event.currentTarget.select();}} list="finance-categories"/>
 <datalist id="finance-categories">{[...new Set([...(f.categoryBudgets??[]).map(b=>b.category),...f.transactions.map(t=>t.category)])].map(category=><option key={category} value={category}/>)}</datalist></Field>{mode==='Transaction'&&<Field label="Note"><input name="note" defaultValue={field('note')} maxLength={300}/></Field>}</>}<Button type="submit" disabled={busy||conflict}>{busy?'Saving…':'Save'}</Button><Button secondary type="button" disabled={busy} onClick={()=>{if(!conflict)setError('');setMode('');}}>Cancel</Button>{mode==='Transaction' && editId && <Button type="button" secondary disabled={busy} onClick={()=>setMode('Delete transaction')}>Delete transaction…</Button>}</form>}</Modal></>;
}
