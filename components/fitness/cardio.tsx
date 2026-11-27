'use client';
import {useState,useRef} from 'react';
import {dayKey,shortDate,uid} from '@/lib/fitness/model';
import {cardioFields,cardioDraftRecord,editCardioDraft,freshCardioDraft,type CardioDraft} from '@/lib/fitness/cardio-draft';
import {useFitness} from './store';
import styles from './cardio.module.css';

export default function CardioView() {
  const {data,busy,save,demo}=useFitness();
  const today=dayKey(new Date(),data.targets.timezone);
  const fresh=()=>freshCardioDraft(uid(),today);
  const [draft,setDraft]=useState<CardioDraft>(fresh);
  const [editing,setEditing]=useState(false);
  const [status,setStatus]=useState('');
  const [error,setError]=useState('');
  const submitting=useRef(false);
  const history=[...data.cardioSessions].sort((a,b)=>b.date.localeCompare(a.date));
  function reset(){setDraft(fresh());setEditing(false);setError('');}
  function change(key:keyof CardioDraft,value:string){setDraft(old=>({...old,[key]:value}));setError('');setStatus('');}
  return <main className={`${styles.screen} cardio-detail-screen`} data-figma-node="19:1606"><header className="detail-brand training-detail-brand"><a href="#home"><img src="/assets/brand/l-prism-dark.svg" alt=""/>ADP One</a><a className="training-detail-back" href="#training">‹ Training</a></header>
    <header className={styles.title}><h1>{editing?'Edit cardio session':'Treadmill cardio'}</h1><p>{editing?'Update your recorded session':'Log your session'}</p></header>
    <form className={styles.form} noValidate onSubmit={async event=>{
      event.preventDefault();if(submitting.current||busy)return;
      const result=cardioDraftRecord(draft,today);
      if(!result.record){setError(result.error);setStatus('');return;}
      submitting.current=true;setError('');setStatus('');
      try{if(await save('cardioSessions',result.record)){reset();setStatus(editing?'Cardio session updated':'Cardio session saved');}else setError('Unable to save. Your entries are still here; please retry.');}
      catch{setError('Unable to save. Your entries are still here; please retry.');}
      finally{submitting.current=false;}
    }}>
      <section className={styles.card} aria-label="Cardio session metrics">
        {cardioFields.map(({key,label,unit,min,max})=><label className={styles.row} key={key}><span><b>{label}</b><small>{unit}</small></span><input aria-label={label} type="number" inputMode="decimal" step="any" min={min} max={max} required={key==='minutes'} placeholder={key==='minutes'?'Set min':'Set'} value={draft[key]} onChange={e=>change(key,e.target.value)}/></label>)}
      </section>
      <section className={styles.dateCard}><label className={styles.row}><span><b>Session date</b><small>Today or an earlier date</small></span><input aria-label="Session date" type="date" required max={today} value={draft.date} onChange={e=>change('date',e.target.value)}/></label></section>
      {error&&<p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}><button type="button" className={styles.secondary} disabled={busy} onClick={()=>{reset();setStatus('Changes discarded');}}>Cancel</button><button className={styles.primary} disabled={busy} type="submit">{editing?'Save changes':'Save cardio session'}</button></div>
    </form>
    {demo&&<p className={styles.hint}>Preview data — not saved to an account.</p>}
    {status&&<p className={styles.status} role="status">{status}</p>}
    <section className={styles.history}><h2>Cardio history</h2>{history.length?history.map(record=><button type="button" key={record.id} className={styles.historyRow} disabled={busy} onClick={()=>{setDraft(editCardioDraft(record));setEditing(true);setError('');setStatus('');window.scrollTo(0,0);}}><span><b>{shortDate(record.date)}</b><small>{record.distance!==null?`${record.distance} km`:record.speed!==null?`${record.speed} km/h`:'Treadmill session'}</small></span><span>{record.minutes} min ›</span></button>):<p className={styles.hint}>No cardio sessions recorded.</p>}</section>
  </main>;
}
