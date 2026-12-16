'use client';
import React,{useState} from 'react';
import {getDevicePreference,setDevicePreference} from './device-preferences';
import {RecoveryPanel} from './recovery-panel';
import {Download,Cloud,User,LogOut,Scale,Target,Plus} from 'lucide-react';
import {toast} from 'sonner';
import {useFitness} from './store';
import {Panel,PanelHead,Button,Modal,Field,NumberField,Pick} from './common';
import {Measurement,Targets,dayKey,uid,DEFAULT_QUOTE} from '@/lib/fitness/model';
export function WeightDialog({open, onClose, record, compact = false}: {open: boolean; onClose: () => void; record?: Measurement; compact?: boolean}) {
  const {data, save, busy, demo} = useFitness();
  const timezone = data.targets.timezone;
  const today = dayKey(new Date(), timezone);
  const [form, setForm] = useState<Measurement | null>(null);
  const measurements=React.useRef(data.measurements);
  measurements.current=data.measurements;
  function forDate(date:string): Measurement {
    const existing=measurements.current.find(item=>item.date===date);
    return existing ? {...existing} : {
      id: uid(), date, weight: null, bodyFat: null, waist: null, chest: null,
      arms: null, thighs: null, hips: null, notes: '',
    };
  }
  React.useEffect(() => {
    if (open) setForm(record ? {...record} : forDate(dayKey(new Date(),timezone)));
  }, [open, record, timezone]);

  function update<K extends keyof Measurement>(key: K, value: Measurement[K]) {
    setForm(current => current ? {...current, [key]: value} : current);
  }

  const optionalFields=form&&<>
    <div className="form-grid">
      <NumberField label="Body fat" value={form.bodyFat} onChange={value => update('bodyFat', value)} optional max={70} unit="%"/>
      {(['waist', 'chest', 'arms', 'thighs', 'hips'] as const).map(key =>
        <NumberField key={key} label={key.charAt(0).toUpperCase() + key.slice(1)} value={form[key]}
          onChange={value => update(key, value)} optional min={1} max={300} unit="cm"/>
      )}
    </div>
    <Field label="Notes (optional)">
      <input maxLength={500} value={form.notes} onChange={event => update('notes', event.target.value)} placeholder="Morning, before breakfast"/>
    </Field>
  </>;

  return <Modal open={open} onClose={() => { if (!busy) onClose(); }} fixedActions
    detail="standard" figmaNode="19:1702" parentLabel="Body weight"
    title={record ? 'Edit measurement' : 'Log weight'}
    description="Use consistent conditions to make your trend easier to compare.">
    {form && <form className="fitness-modal-form" onSubmit={async event => {
      event.preventDefault();
      if ((['weight', 'bodyFat', 'waist', 'chest', 'arms', 'thighs', 'hips'] as const).every(key => form[key] === null)) {
        toast.error('Enter at least one measurement.');
        return;
      }
      const existing = data.measurements.find(measurement => measurement.date === form.date);
      if (existing && existing.id!==form.id) {
        toast.error('A measurement already exists for this date. Reopen it to edit.');
        return;
      }
      if (await save('measurements',form)) {
        toast.success(demo ? 'Measurement added to preview' : 'Measurement saved');
        onClose();
      }
    }}>
      <div className="fitness-modal-fields">
        <div className="form-grid">
          <Field label="Date">
            <input type="date" required value={form.date} max={today} onChange={event => record ? update('date',event.target.value) : setForm(forDate(event.target.value))}/>
          </Field>
          <NumberField label="Body weight" value={form.weight} onChange={value => update('weight', value)} optional min={20} max={500} unit="kg"/>
        </div>
        {compact ? <details key={form.date} className="fitness-optional-measurements"
          onInvalidCapture={event=>{event.currentTarget.open=true;}}>
          <summary>Optional measurements</summary>{optionalFields}
        </details> : optionalFields}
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
export default function SettingsView({page="settings"}:{page?:string}={}){const {data,save,busy,demo,account,openAuth,refresh}=useFitness();const [targets,setTargets]=useState<Targets>({...data.targets});const [targetBase,setTargetBase]=useState<Targets>({...data.targets});const targetKeys=['calories','protein','carbs','fat','fiber','weight','weeklyWorkouts','timezone'] as const;const changedTargets=targetKeys.filter(k=>targets[k]!==targetBase[k]);const [quote,setQuote]=useState(data.targets.quote??DEFAULT_QUOTE);const [exportKind,setExportKind]=useState('entries');const [installPrompt,setInstallPrompt]=useState<any>(null);React.useEffect(()=>{const capture=(e:Event)=>{e.preventDefault();setInstallPrompt(e);};window.addEventListener('beforeinstallprompt',capture);return()=>window.removeEventListener('beforeinstallprompt',capture);},[]);
 async function exportAll(){try{let extra={};if(!demo){const responses=await Promise.all([...['finance','courses','projects','hydration?scope=export&expectedOwner='+encodeURIComponent(account!.id)].map(path=>fetch('/api/'+path,{cache:'no-store',headers:{'X-ADP-Expected-Account':account!.id}}))]);if(responses.some(r=>!r.ok))throw Error('Some records could not be exported. Retry when connected.');const [finance,courses,projects,hydration]=await Promise.all(responses.map(r=>r.json()));extra={finance,courses,projects,hydration,ownerId:account!.id};}download('adp-one-backup-'+dayKey()+'.json',JSON.stringify({schemaVersion:3,exportedAt:new Date().toISOString(),sampleData:demo,...data,...extra},null,2),'application/json');}catch(e){toast.error((e as Error).message);}}
 function exportCsv(){const rows=exportKind==='sets'?data.workouts.flatMap(w=>w.exercises.flatMap(e=>e.sets.map((s,i)=>({workout:w.name,date:w.date,status:w.status,exercise:data.exercises.find(x=>x.id===e.exerciseId)?.name,set:i+1,...s})))):data[exportKind as 'entries'];download(`adp-${exportKind}-${dayKey()}.csv`,csv(rows),'text/csv');}
 const targetPanel=(<Panel><PanelHead title="Daily targets" kicker="NUTRITION & TRAINING"/><p className="muted form-intro">Use your own targets for tracking.</p><form onSubmit={async e=>{e.preventDefault();if(busy||!changedTargets.length)return;const next={...data.targets,...Object.fromEntries(changedTargets.map(k=>[k,targets[k]]))};if(await save('targets',next)){setTargetBase(next);setTargets(next);toast.success(demo?'Targets updated in preview':'Targets saved');}}}><div className="form-grid">{(['calories','protein','carbs','fat','fiber'] as const).map(k=><NumberField key={k} label={k.charAt(0).toUpperCase()+k.slice(1)} value={targets[k]} min={1} max={k==='calories'?20000:2000} unit={k==='calories'?'kcal':'g'} onChange={v=>setTargets(t=>({...t,[k]:v??0}))}/>)}<NumberField label="Goal weight" optional value={targets.weight} min={20} max={500} unit="kg" onChange={v=>setTargets(t=>({...t,weight:v}))}/><NumberField label="Sessions per week" value={targets.weeklyWorkouts} min={1} max={14} step={1} onChange={v=>setTargets(t=>({...t,weeklyWorkouts:v??4}))}/><Field label="Time zone"><Pick label="Time zone" value={targets.timezone} onChange={v=>setTargets(t=>({...t,timezone:v}))} options={[{value:'Europe/Rome',label:'Rome'},{value:'Asia/Colombo',label:'Colombo'},{value:'Europe/London',label:'London'},{value:'America/New_York',label:'New York'},{value:'UTC',label:'UTC'}]}/></Field></div><div className="form-actions"><Button secondary type="button" disabled={busy||!changedTargets.length} onClick={()=>{setTargets({...data.targets});setTargetBase({...data.targets});}}>Cancel changes</Button><Button disabled={busy||!changedTargets.length} type="submit">Save targets</Button></div></form></Panel>);
 const widgetPanel=(<><section className="settings-theme-card"><div className="settings-option-row"><span>Today’s agenda</span><span>Always shown</span></div>{(['nutrition','weight','habits'] as const).map(k=>{const selected=(data.targets.homeWidgets??'nutrition,weight,habits').split(',');const shown=selected.includes(k);return <button type="button" className="settings-option-row" key={k} aria-pressed={shown} disabled={busy} onClick={()=>void save('targets',{...data.targets,homeWidgets:['nutrition','weight','habits'].filter(v=>v===k?!shown:selected.includes(v)).join(',')})}><span>{{nutrition:'Nutrition summary',weight:'Body weight',habits:'Tasks & habits'}[k]}</span><span className="pref-switch" aria-hidden="true"/></button>;})}</section><a href="#settings-quote" className="settings-data-row"><span><strong>Daily quote</strong><small>Change the text next to Today</small></span><b>Edit ›</b></a><p className="settings-caption">These settings control the Home tab. iOS widgets require the native app.</p></>);
 const notificationPanel=(<Panel><PanelHead title="Notifications"/><p className="muted">Permissions, in-app pop-ups, quiet hours and lock-screen reminders.</p><a className="v2-linkrow" href="#notifications">Manage notifications</a></Panel>);
 const quotePanel=(<Panel><PanelHead title="Daily quote" kicker="MAKE IT YOURS"/><form onSubmit={async e=>{e.preventDefault();if(!busy&&await save('targets',{...data.targets,quote:quote.trim()})){setQuote(quote.trim());toast.success(demo?'Quote updated in preview':'Quote saved');}}}><Field label="Quote on Home" hint="Up to 300 characters. Leave blank to hide it."><textarea maxLength={300} value={quote} onChange={e=>setQuote(e.target.value)} placeholder={DEFAULT_QUOTE}/></Field><div className="form-actions"><Button secondary type="button" disabled={busy} onClick={()=>setQuote(data.targets.quote??DEFAULT_QUOTE)}>Cancel changes</Button><Button type="submit" disabled={busy}>Save quote</Button></div></form></Panel>);
 const accountPanel=(<Panel><PanelHead title="Your account" action={<User size={18}/>}/><h3>{demo?'Preview workspace':account?.email}</h3>{!demo&&account?.profile&&<div className="form-intro"><h3>{account.name||'Your profile'}</h3><p className="muted">{[account.profile.age?`${account.profile.age} years`:null,account.profile.sex,account.profile.height_cm?`${account.profile.height_cm} cm`:null,account.profile.nationality].filter(Boolean).join(' · ')}</p><p>{account.profile.goal}</p></div>}<p className="muted">{demo?'You are exploring sample data. Preview changes are temporary.':'Records are linked to your ADP account.'}</p><Button secondary onClick={demo?openAuth:async()=>{try{const r=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'logout'})});if(r.ok){try{localStorage.setItem('adp-auth-change',crypto.randomUUID());}catch{}location.reload();}else toast.error('Could not sign out. Try again.');}catch(e){if((e as Error).name!=='AbortError')toast.error('Could not sign out. Try again.');}}}>{demo?'Set up email account':'Sign out'}</Button></Panel>);
 const exportPanel=(<Panel><PanelHead title="Your data, to keep" action={<Download size={18}/>}/><p className="muted">Export all your records as JSON, or choose a table for CSV.</p>{demo&&<p className="notice">Exports contain sample data while you are in preview mode.</p>}<Button secondary onClick={()=>void exportAll()}><Download size={16}/>Export all data · JSON</Button><RecoveryPanel/><div className="export-row"><Pick label="CSV data" value={exportKind} onChange={setExportKind} options={[['entries','Nutrition entries'],['sets','Workout sets'],['measurements','Body measurements'],['foods','Saved foods'],['routines','Routines'],['recipes','Recipes'],['exercises','Exercises'],['habitLogs','Habit history'],['todos','To-do list'],['academicTasks','Academic tasks'],['studyEvents','Study schedule'],['studySessions','Study sessions']].map(([value,label])=>({value,label}))}/><Button secondary onClick={exportCsv}>CSV</Button></div></Panel>);
 const installPanel=(<Panel><PanelHead title="Take it with you"/><p className="muted">Add ADP to your phone’s home screen from your browser’s menu. Saving records requires an internet connection.</p>{installPrompt&&<Button secondary onClick={async()=>{await installPrompt.prompt();setInstallPrompt(null);}}>Install app</Button>}</Panel>);
 switch(page){
  case 'settings-targets': return <SettingsDetail title="Goals & targets" subtitle="Daily nutrition, weight, training and time zone" node="10:1747">{targetPanel}</SettingsDetail>;
  case 'settings-preferences': return <SettingsDetail title="Appearance" subtitle="Theme follows your account. Display options stay on this device." node="16:1702"><Appearance/></SettingsDetail>;
  case 'settings-layout': return <SettingsDetail title="Home & widgets" subtitle="Choose what appears on Home" node="16:1739">{widgetPanel}</SettingsDetail>;
  case 'settings-app-layout': return <SettingsDetail title="App layout" subtitle="Customize the workspace" node="19:1799"><section className="settings-theme-card"><SettingsRow label="Navigation" detail="Five persistent tabs" value="Fixed"/><SettingsRow label="Home cards" detail="Choose visible cards" value="Manage ›" to="settings-layout"/><CalendarDefaultRow/></section></SettingsDetail>;
  case 'settings-training': return <SettingsDetail title="Training settings" subtitle="Workout defaults" node="19:1836"><section className="settings-theme-card"><SettingsRow label="Weight unit" detail="Workout weight measurements" value="kg"/><SettingsRow label="Rest timer" detail="Set per exercise in your workout plan" value="Manage ›" to="training-tools"/><SettingsRow label="Workout plans" detail="Manage exercises" value="View ›" to="training-tools"/><SettingsRow label="Weekly sessions" detail="Training target" value={String(data.targets.weeklyWorkouts)+' ›'} to="settings-targets"/></section></SettingsDetail>;
  case 'settings-nutrition': return <SettingsDetail title="Nutrition settings" subtitle="Daily nutrition defaults" node="19:1873"><section className="settings-theme-card">{(['calories','protein','carbs','fat','fiber'] as const).map(k=><SettingsRow key={k} label={{calories:'Energy target',protein:'Protein target',carbs:'Carbohydrate target',fat:'Fat target',fiber:'Fiber target'}[k]} detail={k==='calories'?'Daily calories':'Grams per day'} value={String(data.targets[k])+' ›'} to="settings-targets"/>)}</section></SettingsDetail>;
  case 'settings-integrations': return <SettingsDetail title="Integrations" subtitle="Services and connection status" node="19:1915"><section className="settings-theme-card"><SettingsRow label="Calendar" detail="ADP calendar" value="Open ›" to="calendar"/><SettingsRow label="Google Calendar" detail="External calendar" value="Not connected"/><SettingsRow label="Study plans" detail="Copy from ChatGPT manually" value="Review ›" to="academic-courses"/><SettingsRow label="Apple Health" detail="Requires native device integration" value="Not connected"/><SettingsRow label="ADP data sync" detail="Current account status" value={demo?'Preview':'Account ›'} to="settings-account"/></section></SettingsDetail>;
  case 'settings-units': return <SettingsDetail title="Units & language" subtitle="Regional preferences"><section className="settings-theme-card"><SettingsRow label="Language" detail="Interface language" value="English"/><SettingsRow label="Time zone" detail="Local scheduling" value={data.targets.timezone+' ›'} to="settings-targets"/><SettingsRow label="Weight" detail="Measurement units" value="kg"/><SettingsRow label="Food weight" detail="Nutrition measurements" value="g"/><SettingsRow label="Currency" detail="Financial tracking" value="EUR"/></section></SettingsDetail>;
  case 'settings-privacy': return <SettingsDetail title="Privacy" subtitle="Permissions and security"><section className="settings-theme-card"><SettingsRow label="Account" detail="Records are account-scoped" value="Manage ›" to="settings-account"/><SettingsRow label="Lock-screen previews" detail="Reminder privacy" value="Manage ›" to="notifications"/><SettingsRow label="Export your records" detail="Download your own data" value="Export ›" to="settings-data"/></section></SettingsDetail>;
  case 'settings-quote': return <SettingsDetail title="Daily quote" subtitle="Make your workspace your own">{quotePanel}</SettingsDetail>;
  case 'settings-account': return <SettingsDetail title="Account & security" subtitle="Your profile and sign-in" node="19:1952">{accountPanel}<section className="settings-related"><a className="v2-linkrow" href="#settings-data">Export data &amp; recovery ›</a></section></SettingsDetail>;
  case 'settings-data': return <SettingsDetail title="Backup & export" subtitle="Save a copy or recover an earlier version" node="19:1952">{exportPanel}{installPanel}</SettingsDetail>;
  default: return <SettingsDetail title="Settings" subtitle="Customize ADP One">{targetPanel}<Appearance/>{widgetPanel}{notificationPanel}{quotePanel}{accountPanel}{exportPanel}{installPanel}</SettingsDetail>;
 }
}

function SettingsRow({label,detail,value,to}:{label:string;detail:string;value:string;to?:string}){const content=<><span><strong>{label}</strong><small>{detail}</small></span><b>{value}</b></>;return to?<a className="settings-data-row" href={'#'+to}>{content}</a>:<div className="settings-data-row">{content}</div>;}
function CalendarDefaultRow(){const {account}=useFitness();const [value,setValue]=useState('Week');React.useEffect(()=>{try{const v=getDevicePreference('adp-calendar-default',account?.id);if(v==='Day'||v==='Week'||v==='Month')setValue(v);}catch{}},[]);return <label className="settings-data-row"><span><strong>Calendar default</strong><small>Day / Week / Month · this device</small></span><select aria-label="Calendar default view" value={value} onChange={e=>{const next=e.target.value;try{setDevicePreference('adp-calendar-default',account?.id,next);setValue(next);}catch{toast.error('Calendar default could not be saved on this device.');}}}>{['Day','Week','Month'].map(v=><option key={v}>{v}</option>)}</select></label>;}

function SettingsDetail({title,subtitle,node,children}:{title:string;subtitle:string;node?:string;children:React.ReactNode}){return <section className="settings-detail-page" data-figma-node={node}><header className="settings-detail-title"><h1>{title}</h1><p>{subtitle}</p></header><div className="settings-detail-content">{children}</div><a className="settings-detail-done" href="#settings">Done</a></section>;}

function Appearance(){
 const {data,save,busy,account}=useFitness();
 const [solid,setSolid]=useState(false),[motion,setMotion]=useState(false);
 React.useEffect(()=>{const frame=requestAnimationFrame(()=>{try{setSolid(getDevicePreference('adp-solid',account?.id)==='true');setMotion(getDevicePreference('adp-motion',account?.id)==='reduce');}catch{/* Browser storage may be unavailable. */}});return()=>cancelAnimationFrame(frame);},[]);
 const theme=data.targets.theme||'dark';
 return <><section className="settings-theme-card" aria-label="Theme">{(['dark','light','system'] as const).map(value=><button key={value} type="button" className="settings-option-row" aria-pressed={theme===value} disabled={busy} onClick={()=>{if(theme!==value)void save('targets',{...data.targets,theme:value});}}><span>{value==='system'?'Follow system':value==='dark'?'Dark':'Light'}</span><span aria-hidden="true" className="theme-choice">{theme===value?'✓':''}</span></button>)}</section><section className="settings-theme-card" aria-label="Accessibility"><button type="button" className="settings-option-row" aria-pressed={motion} onClick={()=>{const next=!motion;try{setDevicePreference('adp-motion',account?.id,next?'reduce':'');setMotion(next);document.documentElement.dataset.motion=next?'reduce':'';}catch{toast.error('Motion preference could not be saved on this device.');}}}><span>Reduce motion</span><span className="pref-switch" aria-hidden="true"/></button><button type="button" className="settings-option-row" aria-pressed={solid} onClick={()=>{const next=!solid;try{setDevicePreference('adp-solid',account?.id,String(next));setSolid(next);document.documentElement.dataset.solid=String(next);}catch{toast.error('Panel preference could not be saved on this device.');}}}><span>Solid panels</span><span className="pref-switch" aria-hidden="true"/></button></section></>;
}
