'use client';
import {useEffect,useState} from 'react';
import {useFitness} from './store';
import {Button} from './common';
type RecoveryState={automatic:boolean;snapshots:{id:string;kind:string;createdAt:number}[]};

export function RecoveryPanel(){
  const {account,refresh}=useFitness();
  const [state,setState]=useState<RecoveryState>(),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const owner=account?.id;
  useEffect(()=>{
    if(!owner)return;
    const controller=new AbortController();
    fetch('/api/recovery',{headers:{'X-ADP-Expected-Account':owner},signal:controller.signal,cache:'no-store'})
      .then(async r=>{if(!r.ok)throw Error('Recovery points are unavailable.');const value=await r.json() as RecoveryState;if(!controller.signal.aborted)setState(value);})
      .catch(e=>{if(!controller.signal.aborted)setMessage(e.message);});
    return ()=>controller.abort();
  },[owner]);
  if(!owner)return null;
  async function act(action:string,extra:Record<string,unknown>={}){
    if(!owner||busy)return;
    if(action==='restore'&&!window.confirm('Restore these workspace records? A recovery point will keep the current version.'))return;
    setBusy(true);setMessage('');
    try{
      const r=await fetch('/api/recovery',{method:'POST',headers:{'Content-Type':'application/json','X-ADP-Expected-Account':owner},body:JSON.stringify({action,...extra})});
      if(!r.ok)throw Error('Could not complete recovery. Refresh and try again.');
      setState(await r.json() as RecoveryState);
      if(action==='restore'){await refresh();window.dispatchEvent(new Event('adp-course-changed'));window.dispatchEvent(new Event('adp-finance-changed'));}
      setMessage(action==='restore'?'Workspace records restored.':action==='create'?'Recovery point saved.':'Backup preference saved.');
    }catch(e){setMessage((e as Error).message);}finally{setBusy(false);}
  }
  return <section className="workspace-recovery"><h3>Workspace recovery</h3><p>Keep up to ten recovery points for training, calendar, tasks, hydration, courses, finance and other workspace database records. Supabase account details and cloud nutrition logs use their provider backup.</p>
    <Button secondary disabled={busy} onClick={()=>void act('create')}>Create recovery point</Button>
    {state&&<><label><input type="checkbox" checked={state.automatic} disabled={busy} onChange={e=>void act('schedule',{enabled:e.target.checked})}/>Daily backup while ADP One is open</label>
    {state.snapshots.map(s=><div className="recovery-point" key={s.id}>
      <span id={'point-'+s.id}>{new Date(s.createdAt).toLocaleString()} · {s.kind}</span>
      <Button secondary aria-describedby={'point-'+s.id} disabled={busy} onClick={()=>void act('restore',{id:s.id})}>Restore</Button>
    </div>)}</>}
    {message&&<p role="status">{message}</p>}</section>;
}
