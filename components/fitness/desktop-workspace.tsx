'use client';

import React, {useEffect, useRef, useState} from 'react';
import {Command} from 'cmdk';
import {toast} from 'sonner';
import {
  ArrowRight, Bell, BookOpen, CalendarDays, CalendarPlus, ChartNoAxesCombined, Check,
  ChevronRight, CircleCheckBig, ClipboardList, CreditCard, Dumbbell, FolderKanban, GraduationCap,
  House, Library, ListChecks, ListPlus, NotebookPen, PanelLeft, Pin, Plus, ReceiptText,
  Repeat, Scale, Search, Settings, SlidersHorizontal, Target, Timer, Utensils,
  Wallet, X, type LucideIcon,
} from 'lucide-react';
import {Dialog, DialogContent, DialogTitle, DialogDescription} from '@/components/ui/dialog';
import {dayKey, uid, type MealType} from '@/lib/fitness/model';
import type {AcademicTask, StudyEvent} from '@/lib/fitness/academics';
import {getDevicePreference, setDevicePreference} from './device-preferences';
import {useDesktop} from './use-desktop';
import {useFitness} from './store';
import {TaskEditor} from './academics';
import CalendarEventEditor from './calendar-event-editor';
import {LogFoodDialog} from './nutrition';
import {WeightDialog} from './settings';

type Go = (id:string)=>void;
type Shortcut = [route:string, title:string, icon:LucideIcon, keywords?:string];
const daily:Shortcut[] = [
  ['home','Home',House,'today dashboard'], ['calendar','Calendar',CalendarDays,'schedule week agenda'],
  ['my-tasks','Tasks & Habits',ListChecks,'todo checklist'], ['projects','Projects',FolderKanban,'milestones'],
];
const areas:Shortcut[] = [
  ['academics','Academics',GraduationCap,'university study focus timer'], ['financials','Financials',Wallet,'money balance'],
  ['training','Training',Dumbbell,'gym fitness'], ['nutrition','Nutrition',Utensils,'food meals macros water'],
];
const tools:Shortcut[] = [
  ['academic-courses?plans=1','Study plans',BookOpen,'next task'],
  ['my-tasks-habits','Habits',CircleCheckBig,'checklist history'],
  ['body-weight?from=training','Body weight',Scale,'measurements projection'],
  ['academic-study','Study hours',Timer,'sessions'],
  ['academic-courses','Subjects',Library,'courses'],
  ['academic-exams','Exams',GraduationCap,'finals dates'],
  ['academic-tasks','Deadlines',NotebookPen],
  ['financials?section=finance-ledger','Transactions',ReceiptText,'ledger spending'],
  ['financials?section=finance-budgets','Budgets',Wallet],
  ['financials?section=finance-recurring','Recurring payments',Repeat,'bills'],
  ['financials?view=insights','Spending insights',ChartNoAxesCombined],
  ['training-tools?from=training','Workout routines',Dumbbell,'exercise library'],
  ['training-week','Training week',ClipboardList,'weekly report'],
  ['progress?from=training','Strength',ChartNoAxesCombined,'muscles progress'],
  ['nutrition?view=diary','Food diary',Utensils,'meals'],
  ['my-tasks-analytics','Daily analytics',ChartNoAxesCombined,'tasks habits'],
  ['settings-targets','Goals & targets',Target],
  ['settings-preferences','Appearance',SlidersHorizontal,'theme motion'],
  ['settings-layout','Home widgets',House,'customize'],
  ['settings-data','Backup & export',FolderKanban,'restore recovery'],
];
const personal:Shortcut[]=[['settings','Settings',Settings],['notifications','Notifications',Bell,'reminders']];
const pages=[...daily,...areas,...tools,...personal];
const defaults=tools.slice(0,3).map(([route])=>route);
const actions:Shortcut[]=[
  ['task','New task',ListPlus,'create add todo'],['event','New event',CalendarPlus,'create add schedule'],
  ['food','Log food',Utensils,'add meal nutrition'],['weight','Log weight',Scale,'measurement'],
  ['transaction','Add transaction',CreditCard,'expense income money'],
];

type Form = {kind:'task'; task:AcademicTask} | {kind:'event'; event:StudyEvent} |
  {kind:'food'; date:string; log:{meal:MealType}} | {kind:'weight'};
type Panel='search'|'add'|'pins';
const desktop='(min-width:1024px)';

function readPins(owner?:string):string[] {
  try {
    const saved=JSON.parse(getDevicePreference('adp-desktop-pins',owner)??'null');
    if(Array.isArray(saved))return [...new Set<string>(saved.filter(path=>tools.some(([id])=>id===path)))].slice(0,5);
  } catch { /* Invalid device preferences fall back to the original shortcuts. */ }
  return defaults;
}

function section(page:string){
  if(page.startsWith('my-tasks')||page==='habits')return 'my-tasks';
  if(page.startsWith('nutrition'))return 'nutrition';
  if(page.startsWith('academic-')||page==='course')return 'academics';
  if(page.startsWith('training-')||['progress','body-weight','workout','cardio'].includes(page))return 'training';
  if(page.startsWith('settings-'))return 'settings';
  return page;
}

function DesktopClock({zone,go}:{zone:string;go:Go}){
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    const update=()=>setNow(Date.now());
    const timer=setInterval(update,15000);
    window.addEventListener('focus',update);
    return ()=>{clearInterval(timer);window.removeEventListener('focus',update);};
  },[]);
  const local=(options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat('en-GB',{timeZone:zone,...options}).format(now);
  return <button className="desk-clock" onClick={()=>go('calendar')} title={zone} aria-label={'Open calendar in '+zone}>
    <CalendarDays size={16}/> <span>{local({weekday:'short',day:'numeric',month:'short'})}</span>
    <time>{local({hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}</time>
  </button>;
}

function WorkspaceSearch({panel,go,add,close}:{panel:'search'|'add';go:Go;add:(route:string)=>void;close:()=>void}){
  const {data,ready,readStatus}=useFitness();
  const [text,setText]=useState('');
  const query=text.trim().toLowerCase().split(/\s+/);
  const match=(value:string)=>query.every(word=>value.toLowerCase().includes(word));
  const options=(list:Shortcut[],onChoose:Go)=>list.filter(([,title,,keywords])=>match(title+' '+(keywords||'')))
    .map(([id,title,Icon])=><Command.Item key={id} value={id} onSelect={()=>onChoose(id)}>
      <Icon aria-hidden="true"/>{title}<ArrowRight aria-hidden="true"/></Command.Item>);
  const searching=panel==='search';
  const actionsList=options(actions,add);
  const routes=searching?options(text.trim()?pages:[...daily,...areas],go):[];
  const records=searching&&text.trim()&&ready;
  const tasks=records?data.academicTasks.filter(t=>match(t.title+' '+t.subject)).slice(0,12):[];
  const events=records?data.studyEvents.filter(e=>match(e.title+' '+e.subject+' '+e.date)).slice(0,12):[];
  return <>
    <DialogTitle className="sr-only">{searching?'Search ADP One':'Quick add'}</DialogTitle>
    <DialogDescription className="sr-only">Use arrow keys to select an item and Enter to open it.</DialogDescription>
    <Command loop shouldFilter={false} label="Workspace commands">
      <div className="desk-query"><Search size={20}/><Command.Input autoFocus value={text} onValueChange={setText}
        placeholder={searching?'Search pages, tasks and events':'What would you like to add?'}/>
        <button aria-label="Close" onClick={close}><X size={18}/></button></div>
      <Command.List>
        {!actionsList.length&&!routes.length&&!tasks.length&&!events.length&&<p role="status">No matches. Try a page name or a shorter search.</p>}
        {actionsList.length>0&&<Command.Group heading="Quick add">{actionsList}</Command.Group>}
        {routes.length>0&&<Command.Group heading="Pages">{routes}</Command.Group>}
        {tasks.length>0&&<Command.Group heading="Tasks">{tasks.map(t=>
          <Command.Item key={t.id} value={'task:'+t.id} onSelect={()=>go('my-tasks?task='+encodeURIComponent(t.id))}>
            <ListChecks/>{t.title}<small>{t.completed?'Done':t.dueDate}</small></Command.Item>)}</Command.Group>}
        {events.length>0&&<Command.Group heading="Calendar">{events.map(e=>
          <Command.Item key={e.id} value={'event:'+e.id} onSelect={()=>go('calendar?'+new URLSearchParams({event:e.id,date:e.date}))}>
            <CalendarDays/>{e.title}<small>{e.repeat==='weekly'?'Weekly':e.date} · {e.startTime}</small></Command.Item>)}</Command.Group>}
        {readStatus==='unavailable'&&<p role="status">Some records are unavailable. Reload your workspace to try again.</p>}
      </Command.List>
      <footer><span><kbd>↑</kbd> <kbd>↓</kbd> Navigate</span><span><kbd>Enter</kbd> Open</span><span><kbd>Esc</kbd> Close</span></footer>
    </Command>
  </>;
}

export default function DesktopWorkspace({route,go}:{route:string;go:Go}){
  const {account,data,ready,readStatus,demo}=useFitness();
  const owner=account?.id;
  const visible=useDesktop();
  const [slim,setSlim]=useState(false);
  const [pins,setPins]=useState(defaults);
  const [panel,setPanel]=useState<Panel|null>(null);
  const [form,setForm]=useState<Form|null>(null);
  const invoker=useRef<HTMLElement|null>(null);
  const [page]=route.split('?');
  const current=pins.includes(route)?route:section(page);
  function openPanel(value:Panel){
    invoker.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    setPanel(value);
  }
  useEffect(()=>{
    const media=matchMedia(desktop);
    const key=(e:KeyboardEvent)=>{
      if(!media.matches||e.defaultPrevented||e.isComposing||e.altKey||e.shiftKey||!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=='k')return;
      if(document.querySelector('[role="dialog"],[role="alertdialog"],[aria-modal="true"]'))return;
      e.preventDefault();
      openPanel('search');
    };
    setSlim(getDevicePreference('adp-desktop-rail',owner)==='slim');
    setPins(readPins(owner));
    window.addEventListener('keydown',key);
    return ()=>{window.removeEventListener('keydown',key);};
  },[owner]);
  function remember(key:'adp-desktop-pins'|'adp-desktop-rail',value:string){
    try{setDevicePreference(key,owner,value);}
    catch{toast.error('This change will last until you reload. Device storage is unavailable.');}
  }
  function togglePin(id:string){
    const next=pins.includes(id)?pins.filter(p=>p!==id):[...pins,id];
    if(next.length>5)return;
    setPins(next);remember('adp-desktop-pins',JSON.stringify(next));
  }
  function add(id:string){
    setPanel(null);
    if(!ready||readStatus==='unavailable'){toast.error('Load your records before adding an entry.');return;}
    const now=new Date(),date=dayKey(now,data.targets.timezone);
    const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:data.targets.timezone,hour:'2-digit',hourCycle:'h23'}).format(now));
    switch(id){
      case 'task':setForm({kind:'task',task:{id:uid(),title:'',subject:'Other',dueDate:date,priority:'Medium',completed:false,createdAt:Date.now()}});break;
      case 'event':setForm({kind:'event',event:{id:uid(),title:'',date,subject:'Other',kind:'Personal',startTime:'09:00',endTime:'10:00',notes:'',repeat:'none',repeatUntil:''}});break;
      case 'food':setForm({kind:'food',date,log:{meal:hour<11?'Breakfast':hour<15?'Lunch':hour<18?'Snacks':'Dinner'}});break;
      case 'weight':setForm({kind:'weight'});break;
      case 'transaction':go('financials?create=transaction');break;
    }
  }
  const link=([id,label,Icon]:Shortcut)=><button type="button" key={id} title={label} aria-label={label}
    aria-current={current===id?'page':undefined} onClick={()=>go(id)}>
    <Icon size={19} aria-hidden="true"/><span>{label}</span>
  </button>;
  if(!visible&&!form&&!panel)return null;
  const name=demo?'Preview':account?.name||'My account';
  const initials=name.trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase();
  const close=()=>{setForm(null);requestAnimationFrame(()=>invoker.current?.focus({preventScroll:true}));};
  return <>
    <nav aria-label="Workspace" className="workspace-sidebar desk-nav" data-slim={slim}>
      <button className="workspace-brand" onClick={()=>go('home')} aria-label="ADP One" title="ADP One">
        <img src="/assets/brand/l-prism-dark.svg" width="32" height="32" alt=""/><span>ADP <b>One</b></span>
      </button>
      <div className="desk-group"><h2>Workspace</h2>{daily.map(link)}</div>
      <div className="desk-group"><h2>Areas</h2>{areas.map(link)}</div>
      <div className="desk-group desk-pinned">
        <div><h2>Pinned</h2><button aria-label="Edit pinned pages" title="Edit pinned pages" onClick={()=>openPanel('pins')}><Pin size={16}/></button></div>
        {pins.map(id=>link(tools.find(t=>t[0]===id)!))}
      </div>
      <div className="desk-bottom">{link(personal[0])}
        <button className="desk-account" aria-label="Account and security" title={name} onClick={()=>go('settings-account')}>
          <i>{initials}</i><span>{name}<small>{demo?'Sample data':'Personal workspace'}</small></span><ChevronRight size={16}/>
        </button>
      </div>
    </nav>
    <header className="desk-bar">
      <button className="desk-icon" aria-label={slim?'Expand sidebar':'Collapse sidebar'} title={slim?'Expand sidebar':'Collapse sidebar'}
        onClick={()=>{setSlim(!slim);remember('adp-desktop-rail',slim?'full':'slim');}}><PanelLeft size={19}/></button>
      <button className="desk-search" aria-label="Search ADP One" aria-keyshortcuts="Control+k Meta+k" onClick={()=>openPanel('search')}>
        <Search size={18}/><span>Search ADP One</span><kbd>{/Mac/.test(navigator.platform)?'⌘ K':'Ctrl K'}</kbd>
      </button>
      <DesktopClock go={go} zone={data.targets.timezone}/>
      <button className="desk-icon" title="Notifications" aria-label="Notifications" onClick={()=>go('notifications')}><Bell size={19}/></button>
      <button className="desk-add" data-pill="teal" onClick={()=>openPanel('add')}><Plus size={17}/>Quick add</button>
    </header>
    <Dialog open={panel!==null} onOpenChange={v=>{if(!v)setPanel(null);}}>
      <DialogContent className="desk-palette" showCloseButton={false}
        onCloseAutoFocus={event=>{event.preventDefault();if(!document.querySelector('[role=dialog][data-state=open]'))invoker.current?.focus({preventScroll:true});}}>
        {panel==='pins'?<>
          <div className="desk-query"><Pin size={19}/><DialogTitle>Pinned pages</DialogTitle><button aria-label="Done" onClick={()=>setPanel(null)}>Done</button></div>
          <DialogDescription>Choose up to five shortcuts for this device. {pins.length} of 5 selected.</DialogDescription>
          <div className="desk-choices">{tools.map(([id,label,Icon])=><button key={id} aria-pressed={pins.includes(id)}
            disabled={!pins.includes(id)&&pins.length>=5} onClick={()=>togglePin(id)}>
            <Icon size={18}/>{label}{pins.includes(id)&&<Check size={17}/>}</button>)}</div>
        </>:panel&&<WorkspaceSearch panel={panel} close={()=>setPanel(null)} go={id=>{setPanel(null);go(id);}} add={add}/>}
      </DialogContent>
    </Dialog>
    {form?.kind==='task'&&<TaskEditor task={form.task} close={close}/>}
    {form?.kind==='event'&&<CalendarEventEditor event={form.event} close={close}/>}
    {form?.kind==='weight'&&<WeightDialog compact open onClose={close}/>}
    {form?.kind==='food'&&<LogFoodDialog compactPortion log={form.log} date={form.date} onClose={close}/>}
  </>;
}
