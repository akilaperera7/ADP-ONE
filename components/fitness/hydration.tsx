'use client';
import {useStagingAccess} from './staging-access-gate';
import React,{useEffect,useState,useSyncExternalStore} from 'react';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogTrigger,DialogClose} from '@/components/ui/dialog';
import {HydrationClient,validWaterAmount,WATER_AMOUNTS} from '@/lib/fitness/hydration-client';
import {useFitness} from './store';
import styles from './hydration.module.css';
function sessionJournal(){try{return typeof window==='undefined'?undefined:window.sessionStorage;}catch{return undefined;}}
export default function Hydration({date,quick=false}:{date:string;quick?:boolean}){
 const {account,demo,ready,online}=useFitness();
 if(!ready)return <section className={styles.card} aria-label="Hydration"><h2>Hydration</h2><p>Loading account…</p></section>;
 if(demo||!account)return <section className={styles.card} aria-label="Hydration"><h2>Hydration</h2><p>Preview · water logging is not available in preview.</p></section>;
 return <AccountHydration key={JSON.stringify([account.id,date])} owner={account.id} date={date} online={online} quick={quick}/>;
}
function AccountHydration({owner,date,online,quick}:{owner:string;date:string;online:boolean;quick:boolean}){
 const staging=useStagingAccess();
 const [client]=useState(()=>new HydrationClient(owner,date,(input,init)=>fetch(input,init),staging?undefined:sessionJournal()));
 const state=useSyncExternalStore(client.subscribe,client.getSnapshot,client.getSnapshot);
 const [custom,setCustom]=useState('');
 const [open,setOpen]=useState(false);const [confirm,setConfirm]=useState<string|null>(null);
 useEffect(()=>{client.activate();return ()=>client.deactivate();},[client]);
 const total=state.day?`${state.day.totalMl.toLocaleString('en-US')} ml`:'— ml';
 const locked=state.busy||!online||!!state.pending||!state.day;
 const retry=state.pending?<button type="button" disabled={state.busy||!online} onClick={()=>void client.retry()}>Retry water update</button>:state.error?<button type="button" disabled={state.busy||!online} onClick={()=>void client.load()}>Retry loading water</button>:null;
 return <section className={styles.card} aria-label="Hydration" data-figma-node="142:4411">
  <Dialog open={open} onOpenChange={v=>{setOpen(v);setConfirm(null);}}>
   <div className={styles.heading}><h2>Hydration</h2>{!quick&&<DialogTrigger className={styles.action}>Add water</DialogTrigger>}</div>
   <p className={styles.total} aria-live="polite" data-testid="hydration-total">{total}</p><p className={styles.note}>{date} · Daily goal not set{state.pending?' · Last confirmed total':''}</p>
   {quick&&<div className={styles.quick}>
    {[250,500].map(amount=><button type="button" aria-label={`Add ${amount} mL water`} key={amount} disabled={locked} onClick={()=>void client.add(amount)}>+{amount} mL</button>)}
    <DialogTrigger className={styles.action}>Custom</DialogTrigger>
   </div>}
   {quick&&!open&&!online&&<p role="status">Offline · reconnect to log water.</p>}
   {!open&&(state.error||state.pending)&&<div role="status"><p>{state.error||'Water update awaiting confirmation.'}</p>{retry}</div>}
   <DialogContent className={styles.sheet} data-hydration-sheet="true" placement="responsive-sheet" showCloseButton={false}>
    <div className={styles.handle} aria-hidden="true" />
    <DialogClose className={styles.close}>Close</DialogClose>
    <DialogHeader><DialogTitle>Add water</DialogTitle><DialogDescription>{date} · {total} · Daily goal not set</DialogDescription></DialogHeader>
    <div className={styles.amounts}>{WATER_AMOUNTS.map(amount=><button type="button" key={amount} disabled={locked} onClick={()=>void client.add(amount)}>+ {amount} ml</button>)}</div>
    {quick&&<form className={styles.custom} onSubmit={event=>{
     event.preventDefault();const amount=Number(custom);
     if(!locked&&validWaterAmount(amount))void client.add(amount);
    }}>
     <label>Custom amount (mL)<input type="number" inputMode="numeric" min={1} max={5000} step={1} required value={custom} onChange={event=>setCustom(event.target.value)}/></label>
     <button type="submit" disabled={locked||!validWaterAmount(Number(custom))}>Add custom water</button>
    </form>}
    {!online&&<p role="status">Offline · reconnect to log water.</p>}
    {state.busy&&<p role="status">{state.pending?'Confirming water update…':'Loading water records…'}</p>}
    {(state.error||state.pending&&!state.busy)&&<div role="status"><p>{state.error||'A previous water update is awaiting confirmation.'}</p>{retry}</div>}
    {state.day&&<details className={styles.entries}><summary>Water entries · {state.day.entries.length}</summary>{!state.day.entries.length&&<p>No water logged.</p>}{state.day.entries.map((e,index)=><div className={styles.entry} key={e.id}><span>{e.amountMl} ml</span>{confirm===e.id?<><button type="button" disabled={locked} onClick={()=>{setConfirm(null);void client.remove(e.id);}}>Confirm removal</button><button type="button" onClick={()=>setConfirm(null)}>Cancel</button></>:<button type="button" disabled={locked} aria-label={`Remove water entry ${index+1}, ${e.amountMl} ml`} onClick={()=>setConfirm(e.id)}>Remove</button>}</div>)}</details>}
   </DialogContent>
  </Dialog>
 </section>;
}
