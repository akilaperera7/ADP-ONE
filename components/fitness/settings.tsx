'use client';
import React,{useState} from 'react';
import {RecoveryPanel} from './recovery-panel';
import NotificationsView from './notifications';
import {Download,Cloud,User,LogOut,Scale,Target,Plus} from 'lucide-react';
import {toast} from 'sonner';
import {useFitness} from './store';
import {Panel,PanelHead,Button,Modal,Field,NumberField,Pick} from './common';
import {Measurement,Targets,dayKey,uid,DEFAULT_QUOTE} from '@/lib/fitness/model';
export function WeightDialog({open, onClose, record}: {open: boolean; onClose: () => void; record?: Measurement}) {
  const {data, save, busy, demo} = useFitness();
  const timezone = data.targets.timezone;
  const today = dayKey(new Date(), timezone);
  const [form, setForm] = useState<Measurement | null>(null);
  React.useEffect(() => {
    if (open) setForm(record ? {...record} : {
      id: uid(), date: dayKey(new Date(), timezone), weight: null, bodyFat: null, waist: null, chest: null,
      arms: null, thighs: null, hips: null, notes: '',
    });
  }, [open, record, timezone]);

  function update<K extends keyof Measurement>(key: K, value: Measurement[K]) {
    setForm(current => current ? {...current, [key]: value} : current);
  }

  return <Modal open={open} onClose={onClose} fixedActions
    title={record ? 'Edit measurement' : 'Log body measurements'}
    description="Use consistent conditions to make your trend easier to compare.">
    {form && <form className="fitness-modal-form" onSubmit={async event => {
      event.preventDefault();
      if ((['weight', 'bodyFat', 'waist', 'chest', 'arms', 'thighs', 'hips'] as const).every(key => form[key] === null)) {
        toast.error('Enter at least one measurement.');
        return;
      }
      const existing = data.measurements.find(measurement => measurement.date === form.date);
      if (await save('measurements', {...form, id: existing?.id || form.id})) {
        toast.success(demo ? 'Measurement added to preview' : 'Measurement saved');
        onClose();
      }
    }}>
      <div className="fitness-modal-fields">
        <div className="form-grid">
          <Field label="Date">
            <input type="date" required value={form.date} max={today} onChange={event => update('date', event.target.value)}/>
          </Field>
          <NumberField label="Body weight" value={form.weight} onChange={value => update('weight', value)} optional min={20} max={500} unit="kg"/>
          <NumberField label="Body fat" value={form.bodyFat} onChange={value => update('bodyFat', value)} optional max={70} unit="%"/>
          {(['waist', 'chest', 'arms', 'thighs', 'hips'] as const).map(key =>
            <NumberField key={key} label={key.charAt(0).toUpperCase() + key.slice(1)} value={form[key]}
              onChange={value => update(key, value)} optional min={1} max={300} unit="cm"/>
          )}
        </div>
        <Field label="Notes (optional)">
          <input maxLength={500} value={form.notes} onChange={event => update('notes', event.target.value)} placeholder="Morning, before breakfast"/>
        </Field>
      </div>
      <div className="form-actions">
        <Button type="button" secondary onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={busy}>Save measurement</Button>
      </div>
    </form>}
  </Modal>;
}

function download(name:string,text:string,type:string){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function csv(rows:any[]){if(!rows.length)return 'No records';const headers=Object.keys(rows[0]);const cell=(v:any)=>{let s=v===null||v===undefined?'':typeof v==='object'?JSON.stringify(v):String(v);if(typeof v==='string'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};return [headers,...rows.map(r=>headers.map(k=>r[k]))].map(row=>row.map(cell).join(',')).join('\r\n');}
export default function SettingsView(){const {data,save,busy,demo,account,openAuth,refresh}=useFitness();const [targets,setTargets]=useState<Targets>({...data.targets});const [targetBase,setTargetBase]=useState<Targets>({...data.targets});const targetKeys=['calories','protein','carbs','fat','fiber','weight','weeklyWorkouts','timezone'] as const;const changedTargets=targetKeys.filter(k=>targets[k]!==targetBase[k]);const [quote,setQuote]=useState(data.targets.quote??DEFAULT_QUOTE);const [exportKind,setExportKind]=useState('entries');const [weightOpen,setWeightOpen]=useState(false);const [installPrompt,setInstallPrompt]=useState<any>(null);React.useEffect(()=>{const scroll=()=>{const hash=location.hash;const title=hash==='#settings-layout'?'Home & layout':hash==='#settings-preferences'?'Appearance & accessibility':hash==='#settings-account'?'Your account':hash==='#settings-data'?'Your data, to keep':'Daily targets';requestAnimationFrame(()=>Array.from(document.querySelectorAll('.panel h2,.panel h3')).find(e=>e.textContent===title)?.scrollIntoView({block:'start'}));};scroll();window.addEventListener('hashchange',scroll);return()=>window.removeEventListener('hashchange',scroll);},[]);React.useEffect(()=>{const capture=(e:Event)=>{e.preventDefault();setInstallPrompt(e);};window.addEventListener('beforeinstallprompt',capture);return()=>window.removeEventListener('beforeinstallprompt',capture);},[]);
 async function exportAll(){try{let extra={};if(!demo){const responses=await Promise.all([...['finance','courses','projects','hydration?scope=export&expectedOwner='+encodeURIComponent(account!.id)].map(path=>fetch('/api/'+path,{cache:'no-store',headers:{'X-ADP-Expected-Account':account!.id}}))]);if(responses.some(r=>!r.ok))throw Error('Some records could not be exported. Retry when connected.');const [finance,courses,projects,hydration]=await Promise.all(responses.map(r=>r.json()));extra={finance,courses,projects,hydration,ownerId:account!.id};}download('adp-one-backup-'+dayKey()+'.json',JSON.stringify({schemaVersion:3,exportedAt:new Date().toISOString(),sampleData:demo,...data,...extra},null,2),'application/json');}catch(e){toast.error((e as Error).message);}}
 function exportCsv(){const rows=exportKind==='sets'?data.workouts.flatMap(w=>w.exercises.flatMap(e=>e.sets.map((s,i)=>({workout:w.name,date:w.date,status:w.status,exercise:data.exercises.find(x=>x.id===e.exerciseId)?.name,set:i+1,...s})))):data[exportKind as 'entries'];download(`adp-${exportKind}-${dayKey()}.csv`,csv(rows),'text/csv');}
 return <><div className="page-title"><div><p className="eyebrow">YOUR SPACE</p><h1>Settings<span className="title-dot">.</span></h1></div></div><div className="settings-grid" id="settings-targets"><Panel><PanelHead title="Daily targets" kicker="NUTRITION & TRAINING"/><p className="muted form-intro">Set your own targets. These are tracking preferences, not dietary recommendations.</p><form onSubmit={async e=>{e.preventDefault();if(busy||!changedTargets.length)return;const next={...data.targets,...Object.fromEntries(changedTargets.map(k=>[k,targets[k]]))};if(await save('targets',next)){setTargetBase(next);setTargets(next);toast.success(demo?'Targets updated in preview':'Targets saved');}}}><div className="form-grid">{(['calories','protein','carbs','fat','fiber'] as const).map(k=><NumberField key={k} label={k.charAt(0).toUpperCase()+k.slice(1)} value={targets[k]} min={1} max={k==='calories'?20000:2000} unit={k==='calories'?'kcal':'g'} onChange={v=>setTargets(t=>({...t,[k]:v??0}))}/>)}<NumberField label="Goal weight" optional value={targets.weight} min={20} max={500} unit="kg" onChange={v=>setTargets(t=>({...t,weight:v}))}/><NumberField label="Sessions per week" value={targets.weeklyWorkouts} min={1} max={14} step={1} onChange={v=>setTargets(t=>({...t,weeklyWorkouts:v??4}))}/><Field label="Time zone"><Pick label="Time zone" value={targets.timezone} onChange={v=>setTargets(t=>({...t,timezone:v}))} options={[{value:'Europe/Rome',label:'Rome'},{value:'Asia/Colombo',label:'Colombo'},{value:'Europe/London',label:'London'},{value:'America/New_York',label:'New York'},{value:'UTC',label:'UTC'}]}/></Field></div><div className="form-actions"><Button secondary type="button" disabled={busy} onClick={()=>{setTargets({...data.targets});setTargetBase({...data.targets});}}>Cancel changes</Button><Button disabled={busy||!changedTargets.length} type="submit">Save targets</Button></div></form></Panel><div className="settings-secondary"><Appearance/><Panel><PanelHead title="Home & layout"/><p className="muted">Choose the cards on Home. These preferences are saved to your account.</p>{['nutrition','weight','habits'].map(k=><label className="v2-linkrow" key={k}><input type="checkbox" checked={(data.targets.homeWidgets??'nutrition,weight,habits').split(',').includes(k)} disabled={busy} onChange={e=>{const selected=(data.targets.homeWidgets??'nutrition,weight,habits').split(',');void save('targets',{...data.targets,homeWidgets:['nutrition','weight','habits'].filter(v=>v===k?e.target.checked:selected.includes(v)).join(',')});}}/>{k.charAt(0).toUpperCase()+k.slice(1)}</label>)}</Panel><Panel><PanelHead title="Notifications"/><p className="muted">Permissions, in-app pop-ups, quiet hours and lock-screen reminders.</p><a className="v2-linkrow" href="#notifications">Manage notifications</a></Panel><Panel><PanelHead title="Your daily quote" kicker="MAKE IT YOURS"/><form onSubmit={async e=>{e.preventDefault();if(!busy&&await save('targets',{...data.targets,quote:quote.trim()})){setQuote(quote.trim());toast.success(demo?'Quote updated in preview':'Quote saved');}}}><Field label="Quote on Overview" hint="Up to 300 characters. Leave blank to hide it."><textarea maxLength={300} value={quote} onChange={e=>setQuote(e.target.value)} placeholder={DEFAULT_QUOTE}/></Field><div className="form-actions"><Button secondary type="button" disabled={busy} onClick={()=>setQuote(data.targets.quote??DEFAULT_QUOTE)}>Cancel changes</Button><Button type="submit" disabled={busy}>Save quote</Button></div></form></Panel><Panel><PanelHead title="Your account" action={<User size={18}/>}/><h3>{demo?'Preview workspace':account?.email}</h3>{!demo&&account?.profile&&<div className="form-intro"><h3>{account.name||'Your profile'}</h3><p className="muted">{[account.profile.age?`${account.profile.age} years`:null,account.profile.sex,account.profile.height_cm?`${account.profile.height_cm} cm`:null,account.profile.nationality].filter(Boolean).join(' · ')}</p><p>{account.profile.goal}</p></div>}<p className="muted">{demo?'You are exploring sample data. Preview changes are temporary.':'Records are linked to your ADP account.'}</p><Button secondary onClick={demo?openAuth:async()=>{const r=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'logout'})});if(r.ok){try{localStorage.setItem('adp-auth-change',crypto.randomUUID());}catch{}location.reload();}else toast.error('Could not sign out. Try again.');}}>{demo?'Set up email account':'Sign out'}</Button></Panel><Panel><PanelHead title="Your data, to keep" action={<Download size={18}/>}/><p className="muted">Export all your records as JSON, or choose a table for CSV.</p>{demo&&<p className="notice">Exports contain sample data while you are in preview mode.</p>}<Button secondary onClick={()=>void exportAll()}><Download size={16}/>Export all data · JSON</Button><RecoveryPanel/><div className="export-row"><Pick label="CSV data" value={exportKind} onChange={setExportKind} options={[['entries','Nutrition entries'],['sets','Workout sets'],['measurements','Body measurements'],['foods','Saved foods'],['routines','Routines'],['recipes','Recipes'],['exercises','Exercises'],['habitLogs','Habit history'],['todos','To-do list'],['academicTasks','Academic tasks'],['studyEvents','Study schedule'],['studySessions','Study sessions']].map(([value,label])=>({value,label}))}/><Button secondary onClick={exportCsv}>CSV</Button></div></Panel><Panel><PanelHead title="Take it with you"/><p className="muted">Add ADP to your phone’s home screen from your browser’s menu. Saving records requires an internet connection.</p>{installPrompt&&<Button secondary onClick={async()=>{await installPrompt.prompt();setInstallPrompt(null);}}>Install app</Button>}</Panel></div></div></>;
}

function Appearance(){const {data,save,busy}=useFitness();const [solid,setSolid]=useState(false),[motion,setMotion]=useState(false);React.useEffect(()=>{const frame=requestAnimationFrame(()=>{setSolid(localStorage.getItem('adp-solid')==='true');setMotion(localStorage.getItem('adp-motion')==='reduce');});return()=>cancelAnimationFrame(frame);},[]);return <Panel><PanelHead title="Appearance & accessibility"/><Field label="Theme"><select aria-label="Theme" disabled={busy} value={data.targets.theme||'dark'} onChange={e=>void save('targets',{...data.targets,theme:e.target.value})}><option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option></select></Field><div className="notification-controls"><label><input type="checkbox" checked={solid} onChange={e=>{setSolid(e.target.checked);document.documentElement.dataset.solid=String(e.target.checked);localStorage.setItem('adp-solid',String(e.target.checked));}}/> Solid panels (this device)</label><label><input type="checkbox" checked={motion} onChange={e=>{setMotion(e.target.checked);document.documentElement.dataset.motion=e.target.checked?'reduce':'';localStorage.setItem('adp-motion',e.target.checked?'reduce':'');}}/> Reduce motion (this device)</label></div></Panel>;}
