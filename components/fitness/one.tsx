'use client';
import {usePreviewDocumentStorage} from './staging-access-gate';
import {getDevicePreference} from './device-preferences';
import {NativeReminderSync} from './native-reminders';
import CardioView from './cardio';
import BodyWeightView from './body-weight';
import React,{useEffect,useState} from 'react';
import {Activity,ArrowLeft,ArrowRight,BarChart3,BookOpen,CalendarDays,Check,ChevronRight,Clock3,Coins,CreditCard,Dumbbell,Flame,GraduationCap,Home,Layers,LogIn,MoreHorizontal,Pause,Play,Plus,Search,Settings,ShoppingBag,Target,Timer,Utensils,Wallet,Wifi,CloudOff,Bell} from 'lucide-react';
import {Toaster} from '@/components/ui/sonner';
import {useFitness} from './store';
import {useCourseOverview} from './use-course-overview';
import {useProfileDay} from './use-profile-day';
import {eventDaySegment} from '@/lib/fitness/calendar';
import {FocusDock,useFocus,clock} from './focus';
import {useAppUpdates} from './app-update';
import AuthDialog from './auth';
import WebMCP from './webmcp';
import {WorkspaceLoading} from './workspace-loading';
import CareerView from './career';
import TrainingView from './training';
import MyTasksView from './my-tasks';
import HabitsView from './habits';
import WorkoutView from './workout';
import {useTrainingJourney} from './workout-state';
import {FinanceState,financeSchema} from '@/lib/fitness/finance';
import {previewDocumentKey,readPreviewDocument} from '@/lib/fitness/preview-documents';
import Projects from './projects';
import CourseV2 from './course-v2';
import FinanceV2 from './finance-v2';
import OneNutrition from './one-nutrition';
import ProgressView from './progress';
import SettingsHub from './settings-hub';
import SettingsView from './settings';
import NotificationsView from './notifications';
import {ForegroundReminders} from './foreground-reminders';
import {HomeDetails,TasksHub} from './redesign-panels';
import FigmaMobileHome from './figma-mobile-home';
import {guardCourseHashChange,guardCourseNavigation} from '@/lib/fitness/course-navigation';
import {FigmaMobileAcademicsView} from './figma-mobile-academics';
import {AcademicDirectory} from './academic-directory';
import FigmaMobileTraining from './figma-mobile-training';
import TrainingWeeklyReport from './training-weekly-report';
import {TrainingNavigation,trainingDestination,trainingHref} from './training-navigation';
import {habitProgress,dayKey,monday,shiftDay,formatNumber,sumNutrients,workoutVolume,completeSets} from '@/lib/fitness/model';
import {studyStats,studySeries,durationLabel,eventOnDate,subjectColor} from '@/lib/fitness/academics';
import {zonedTimestamp} from '@/lib/fitness/reminders';
import type {StudyEvent} from '@/lib/fitness/academics';

type Navigate=(id:string)=>void;
type Screen='home'|'academics'|'financials'|'training'|'calendar';
const navigation=[{id:'academics' as Screen,label:'Academics',icon:GraduationCap},{id:'financials' as Screen,label:'Financials',icon:Coins},{id:'home' as Screen,label:'Home',icon:Home},{id:'training' as Screen,label:'Training',icon:Dumbbell},{id:'calendar' as Screen,label:'Calendar',icon:CalendarDays}];
const sidebarItems = [
  {id: 'home', label: 'Home'}, ...navigation.filter(item => item.id !== 'home'),
  {id: 'nutrition', label: 'Nutrition'}, {id: 'my-tasks', label: 'Tasks & Habits'},
  {id: 'settings', label: 'Settings'},
];
function WorkspaceSidebar({page, go}: {page: string; go: Navigate}) {
  return <nav className="workspace-sidebar" aria-label="Workspace">
    <button className="workspace-brand" onClick={() => go('home')}>
      <img src="/assets/brand/l-prism-dark.svg" alt="" />ADP One
    </button>
    <small>WORKSPACE</small>
    {sidebarItems.map(({id, label}) => <button key={id}
      aria-current={page === id ? 'page' : undefined} onClick={() => go(id)}>
      {navigation.some(item => item.id === id) && <span><i className="dock-glyph" style={{maskImage:`url(/assets/nav/${id}-neutral-currentcolor.svg)`}}/></span>}
      {label}
    </button>)}
  </nav>;
}
const weekLabels=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
function dateObject(date:string){return new Date(`${date}T12:00:00Z`);}
function friendlyDate(date:string,options:Intl.DateTimeFormatOptions={weekday:'short',month:'short',day:'numeric'}){return dateObject(date).toLocaleDateString('en-GB',{...options,timeZone:'UTC'});}
function weekDates(date:string){const first=monday(date);return Array.from({length:7},(_,i)=>shiftDay(first,i));}
function eventColor(event:StudyEvent){return event.kind==='Gym'?'mint':event.kind==='Lab'?'lavender':event.kind==='Exam'?'orange':event.kind==='Lecture'?'cyan':event.kind==='Deadline'?'orange':'blue';}
function percentage(value:number,total:number){return total?Math.min(100,Math.max(0,value/total*100)):0;}
function Panel({children,className=''}:{children:React.ReactNode;className?:string}){return <section className={`one-panel ${className}`}>{children}</section>;}
function PanelHeading({title,detail,icon:Icon,onClick}:{title:string;detail?:string;icon?:typeof Home;onClick?:()=>void}){return <div className="one-panel-heading"><span>{Icon&&<Icon size={19}/>}<b>{title}</b></span>{detail&&(onClick?<button onClick={onClick}>{detail}<ChevronRight size={15}/></button>:<small>{detail}</small>)}</div>;}
function DayStrip({date,selected,onSelect}:{date:string;selected:string;onSelect:(date:string)=>void}){return <div className="one-day-strip">{weekDates(date).map((day,i)=><button key={day} onClick={()=>onSelect(day)} className={selected===day?'is-selected':''} aria-pressed={selected===day}><small>{weekLabels[i]}</small><b>{Number(day.slice(-2))}</b></button>)}</div>;}

export default function OneApp(){
 useAppUpdates();
 const {data,demo,ready,online,account,openAuth,error,refresh,readStatus}=useFitness();
 useEffect(()=>{
   const root=document.documentElement;
   root.dataset.solid=getDevicePreference('adp-solid',account?.id)??'';
   root.dataset.motion=getDevicePreference('adp-motion',account?.id)??'';
 },[account?.id]);
 const [route,setRoute]=useState('home');
 const [page,query]=route.split('?');
 const params=new URLSearchParams(query);
 const trainingOrigin=(params.get('from')==='training'||page==='training-week')&&!!trainingDestination(page);
 const go:Navigate=(id)=>{if(!guardCourseNavigation(id))return;window.location.hash=id;setRoute(id);window.scrollTo({top:0,behavior:'instant'});};
 useEffect(()=>{const sync=()=>{if(!guardCourseHashChange())return;const hash=window.location.hash.slice(1);setRoute(hash||'home');};sync();window.addEventListener('hashchange',sync);return()=>window.removeEventListener('hashchange',sync);},[]);
 useEffect(()=>{const media=matchMedia('(prefers-color-scheme: dark)');const apply=()=>{const dark=data.targets.theme!=='light'&&(data.targets.theme!=='system'||media.matches);document.documentElement.classList.toggle('dark',dark);document.documentElement.classList.toggle('light',!dark);document.querySelector('meta[name=theme-color]')?.setAttribute('content',dark?'#10121b':'#f3f6fb');};apply();media.addEventListener('change',apply);return()=>media.removeEventListener('change',apply);},[data.targets.theme]);
 const viewPage=page.startsWith('settings-')?'settings-detail':page.startsWith('career')?'career':page.startsWith('my-tasks')?'my-tasks':page;
 const tab=(trainingOrigin?'training':navigation.some(n=>n.id===viewPage)?viewPage:viewPage==='cardio'||viewPage==='workout'||viewPage==='progress'||viewPage==='training-history'||viewPage==='training-tools'?'training':viewPage.startsWith('academic-')||viewPage==='projects'||viewPage==='course'||viewPage==='career'||viewPage==='habits'?'academics':viewPage==='my-tasks'&&typeof location!=='undefined'&&new URLSearchParams(location.hash.split('?')[1]).get('from')==='academics'?'academics':viewPage==='nutrition'||viewPage==='progress'?'home':'home') as Screen;
 // Agent 06 shared-shell integration: Habit Details is a dockless secondary route.
 const habitDetails=page==='my-tasks-habit-details';
 const backToHabits=()=>go('my-tasks-habits'+(new URLSearchParams(location.hash.split('?')[1]||'').get('from')==='academics'?'?from=academics':''));
 const lastMain=React.useRef<Screen>('home');
 useEffect(()=>{if(navigation.some(n=>n.id===page))lastMain.current=page as Screen;},[page]);
 const settingsSurface=viewPage==='settings'||viewPage==='settings-detail'||viewPage==='notifications';
 useEffect(()=>{if(settingsSurface)window.scrollTo({top:0,behavior:'instant'});},[page,settingsSurface]);
 const legacy=['cardio','body-weight','workout','career','my-tasks','habits','nutrition','progress','course','settings','settings-detail','notifications','training-tools','training-history'].includes(viewPage);
 const goTraining:Navigate=id=>go(trainingHref(id));
 const firstReadFailed=demo&&readStatus==='unavailable'&&viewPage!=='training';
 const previewBanner = demo&&!firstReadFailed&&<div className="one-preview-banner"><span><span className="one-live-dot"/>Preview data — sign in for your records</span><button onClick={openAuth}><LogIn size={13}/>Sign in</button></div>;
 return <div key={JSON.stringify([demo,account?.id])} data-screen={viewPage==='nutrition-log'||viewPage==='nutrition-nutrients'?'nutrition':viewPage} data-subscreen={habitDetails?'habit-details':settingsSurface?page:undefined} className={`one-root ${tab==='training'?'v2-training':''}`}><div className="one-ambient one-ambient-top"/><div className="one-ambient one-ambient-bottom"/><WorkspaceSidebar page={settingsSurface?'settings':viewPage} go={go}/><div className="one-app-shell"><div className="one-content"><header className="v2-brandbar"><button aria-label="ADP One Home" onClick={()=>go('home')}><img src="/assets/brand/l-prism-dark.svg" alt=""/><strong>ADP <em className="brand-one">One</em></strong></button><div>{habitDetails?<button className="one-habit-details-back" onClick={backToHabits}>‹ Tasks &amp; Habits</button>:settingsSurface?<button className="settings-header-back" onClick={()=>go(page==='settings-notification-timing'?'notifications':viewPage==='settings'?lastMain.current:'settings')}>{page==='settings-notification-timing'?'‹ Notifications':viewPage==='settings'?'‹ '+navigation.find(n=>n.id===lastMain.current)?.label:'‹ Settings'}</button>:<><button aria-label="Notifications" onClick={()=>go('notifications')}><Bell size={20}/></button><button aria-label="Settings" onClick={()=>go('settings')}><Settings size={20}/></button></>}</div></header>
 {!settingsSurface&&previewBanner}
 {!online&&<div className="one-error" role="status"><CloudOff size={14}/>Offline — changes cannot sync</div>}
 {error&&!demo&&<div className="one-error" role="alert">{error}<button onClick={()=>void refresh()}>Retry</button></div>}
 {ready&&trainingOrigin&&<TrainingNavigation page={page}/>}
 {legacy&&(!trainingOrigin||viewPage==='workout')&&!habitDetails&&!settingsSurface&&<button className="one-back" onClick={()=>go(viewPage==='notifications'||viewPage==='settings-detail'?'settings':tab)}><ArrowLeft size={16}/>Back to {viewPage==='notifications'||viewPage==='settings-detail'?'Settings':navigation.find(n=>n.id===tab)?.label}</button>}
 {!ready?<WorkspaceLoading/>:firstReadFailed?
 <section className="read-failure" role="alert"><CloudOff size={26}/><h1>Unable to load your workspace</h1>
 <p>{error||'Check your connection and try again.'}</p>
 <button onClick={()=>void refresh()}>Retry loading</button></section>:viewPage==='home'?<OneHome go={go} name={account?.name?.split(' ')[0]||'there'}/>:viewPage==='projects'?<Projects key={account?.id}/>:viewPage==='course'?<CourseV2/>:viewPage==='academic-courses'||viewPage==='academic-exams'||viewPage==='academic-study'||viewPage==='academic-tasks'?<AcademicDirectory key={viewPage} page={viewPage} go={go}/>:viewPage==='academics'?<OneAcademics go={go}/>:viewPage==='financials'?<FinanceV2 key={JSON.stringify([demo,account?.id])}/>:viewPage==='training'?<OneTraining go={goTraining}/>:viewPage==='training-week'?<TrainingWeeklyReport group={params.get('muscle')} go={goTraining}/>:viewPage==='calendar'?<div className="one-legacy v2-calendar"><CareerView/></div>:viewPage==='career'?<div className="one-legacy"><CareerView/></div>:viewPage==='my-tasks'?<div className="one-legacy"><TasksHub/></div>:viewPage==='habits'?<div className="one-legacy"><HabitsView/></div>:viewPage==='cardio'?<CardioView/>:viewPage==='body-weight'?<BodyWeightView trainingOrigin={trainingOrigin}/>:viewPage==='nutrition'||viewPage==='nutrition-log'||viewPage==='nutrition-nutrients'?<OneNutrition trainingOrigin={trainingOrigin} key={viewPage+(params.get('view')==='diary'?':diary':'')} openDiary={params.get('view')==='diary'} onCloseDiaryRoute={()=>go(trainingOrigin?trainingHref('nutrition'):'nutrition')} openLog={viewPage==='nutrition-log'} openNutrients={viewPage==='nutrition-nutrients'}/>:viewPage==='workout'?<div className="one-legacy"><WorkoutView go={trainingOrigin?goTraining:go}/></div>:viewPage==='training-tools'||viewPage==='training-history'?<div className="one-legacy"><TrainingView route={route} go={trainingOrigin?goTraining:go}/></div>:viewPage==='progress'?<div className="one-legacy"><ProgressView strengthOnly={trainingOrigin}/></div>:viewPage==='settings'?<SettingsHub/>:viewPage==='notifications'||page==='settings-notification-timing'?<div className="one-legacy"><NotificationsView key={page} timingOnly={page==='settings-notification-timing'}/></div>:<div className="one-legacy settings-detail-host"><SettingsView key={page} page={page}/></div>}
 {settingsSurface&&previewBanner}
 </div>{!habitDetails&&<nav className="one-tabbar" aria-label="Main navigation">{navigation.map(({id,label})=><button key={id} aria-label={label} className={`${tab===id?'is-current':''} ${id==='home'?'v2-home-tab':''}`} aria-current={tab===id?'page':undefined} onClick={()=>go(id)}><span aria-hidden="true"><i className="dock-glyph" style={{maskImage:`url(/assets/nav/${id}-neutral-currentcolor.svg)`}}/></span><small>{label}</small></button>)}</nav>}</div><FocusDock/><NativeReminderSync/><ForegroundReminders/><AuthDialog/><WebMCP/><Toaster position="top-center" theme="dark"/></div>;
}

function OneHome({go,name}:{go:Navigate;name:string}){
 const previewStorage=usePreviewDocumentStorage();
 const {data,demo,account}=useFitness();
 const owner=account?.id;
 const today=useProfileDay(data.targets.timezone);
 const overview=useCourseOverview(today);
 const [finance,setFinance]=useState<FinanceState|null>(null);
 const [failed,setFailed]=useState(false);
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let request:AbortController|undefined;
  async function load(){
   request?.abort();
   const controller=new AbortController();
   request=controller;
   setFailed(false);
   setFinance(null);
   if(demo){
    const saved=readPreviewDocument(previewStorage,previewDocumentKey('finance'),raw=>financeSchema.safeParse(raw).data);
    setFinance(saved??null);
    return;
   }
   if(!owner)return;
   try{
    const response=await fetch('/api/finance',{cache:'no-store',headers:{'X-ADP-Expected-Account':owner},
     signal:AbortSignal.any([controller.signal,AbortSignal.timeout(20000)])});
    if(!response.ok)throw Error('Budget unavailable');
    const value=financeSchema.parse(await response.json());
    if(!controller.signal.aborted)setFinance(value);
   }catch{if(!controller.signal.aborted)setFailed(true);}
  }
  void load();
  window.addEventListener('adp-finance-changed',load);
  return ()=>{request?.abort();window.removeEventListener('adp-finance-changed',load);};
 },[demo,owner,previewStorage,attempt]);
 return <FigmaMobileHome go={go} name={name} finance={finance} overview={overview} today={today}
  retryBudget={failed?()=>setAttempt(n=>n+1):undefined}/>;
}

function OneAcademics({go}:{go:Navigate}){
 const {data}=useFitness();
 const today=useProfileDay(data.targets.timezone);
 const overview=useCourseOverview(today);
 const [selectedDay,setSelected]=useState<string>();
 const selected=selectedDay&&weekDates(today).includes(selectedDay)?selectedDay:today;
 return <FigmaMobileAcademicsView go={go} index={overview.index} selectedDay={selected}
   dayStrip={<DayStrip date={today} selected={selected} onSelect={setSelected}/>}/>;
}

function OneFinancials(){
 // ADP Fitness has no financial collection. These are intentional unknown states, never simulated balances.
 return <><header className="one-page-head"><h1>Financials</h1><span className="one-currency">EUR €</span></header>
 <div className="one-accounts"><div className="one-account"><CreditCard size={22}/><span>Card<strong>—</strong></span></div><div className="one-account"><Wallet size={22}/><span>Cash<strong>—</strong></span></div><div className="one-account"><Coins size={22}/><span>Savings<strong>—</strong></span></div></div>
 <section className="one-finance-hero"><div><p>Safe to spend this week</p><strong>€ —</strong><small>Waiting for your budget data</small></div><div className="one-finance-ring"><Wallet size={26}/></div></section>
 <div className="one-finance-twins"><Panel><div className="one-mini-heading"><Layers size={18}/>Debts</div><strong>€ —</strong><div className="one-progress-track track-orange"><span style={{width:'0%'}}/></div><small>Not yet connected</small></Panel><Panel><div className="one-mini-heading"><Target size={18}/>Goals</div><strong>€ —</strong><div className="one-progress-track"><span style={{width:'0%'}}/></div><small>Not yet connected</small></Panel></div>
 <Panel className="one-spending"><PanelHeading title="Spending by category" detail="This week"/><div className="one-category-track"><span/><span/><span/><span/></div><div className="one-category-labels"><span><i className="one-dot-mint"/>Food</span><span><i className="one-dot-blue"/>Transport</span><span><i className="one-dot-purple"/>Study</span><span><i className="one-dot-orange"/>Bills</span></div></Panel>
 <Panel className="one-recent"><PanelHeading icon={Clock3} title="Subscriptions & Recent"/><div className="one-finance-empty"><span className="one-finance-empty-icon"><Wallet size={24}/></span><strong>Ready for your real numbers</strong><p>Your finance records haven’t been connected to ADP One. We’ll integrate your existing finance system here without replacing or inventing balances.</p></div></Panel>
 </>;
}

function OneTraining({go}:{go:Navigate}){
 return <FigmaMobileTraining go={go}/>;
}

function OneCalendar({go}:{go:Navigate}){
 const {data}=useFitness();const today=dayKey(new Date(),data.targets.timezone);const [selected,setSelected]=useState(today);const [view,setView]=useState<'week'|'day'>('week');const dates=weekDates(selected);
 const events=data.studyEvents.flatMap(e=>eventDaySegment(e,selected,data.targets.timezone)??[]).sort((a,b)=>a.startTime.localeCompare(b.startTime));const upcoming=[...data.academicTasks].filter(t=>!t.completed&&t.dueDate>=selected).sort((a,b)=>a.dueDate.localeCompare(b.dueDate)).slice(0,2);
 const month=friendlyDate(selected,{month:'long',year:'numeric'});
 return <><header className="one-page-head"><div><h1>Calendar</h1><p className="one-subtitle">Your week, at a glance</p></div><button className="one-circle-button" aria-label="Add calendar event" onClick={()=>go('career')}><Plus size={23}/></button></header>
 <div className="one-calendar-controls"><button className="one-month" onClick={()=>setSelected(today)}><CalendarDays size={19}/>{month}<ChevronRight size={14}/></button><div className="one-segment"><button className={view==='day'?'active':''} onClick={()=>setView('day')}>Day</button><button className={view==='week'?'active':''} onClick={()=>setView('week')}>Week</button></div></div>
 <div className="one-week-nav"><button aria-label="Previous week" onClick={()=>setSelected(shiftDay(selected,-7))}><ArrowLeft size={18}/></button><DayStrip date={selected} selected={selected} onSelect={setSelected}/><button aria-label="Next week" onClick={()=>setSelected(shiftDay(selected,7))}><ArrowRight size={18}/></button></div>
 {view==='week'&&<Panel className="one-week-calendar"><div className="one-grid-times">{['08:00','10:00','12:00','14:00','16:00','18:00','20:00'].map(t=><small key={t}>{t}</small>)}</div><div className="one-calendar-cols">{dates.map(date=><button key={date} className={`one-grid-day ${selected===date?'is-selected':''}`} onClick={()=>setSelected(date)} aria-label={`View ${friendlyDate(date)}`}><small>{friendlyDate(date,{weekday:'short',day:'numeric'})}</small><div className="one-hour-lines"/>{data.studyEvents.filter(e=>eventOnDate(e,date)).map(event=>{const [h,m]=event.startTime.split(':').map(Number);const [endHour,endMinute]=event.endTime.split(':').map(Number);const from=Math.max(0,Math.min(720,(h-8)*60+m));const length=Math.max(18,Math.min(720-from,(endHour-h)*60+endMinute-m));return <span key={event.id} title={`${event.title} ${event.startTime}–${event.endTime}`} className={`one-event-block tone-${eventColor(event)}`} style={{top:`${percentage(from,720)}%`,height:`${percentage(length,720)}%`}}/>;})}</button>)}</div></Panel>}
 <div className="one-section-title one-calendar-day-heading"><h2>{friendlyDate(selected,{weekday:'short',month:'short',day:'numeric'})}</h2><button onClick={()=>go('career')}>Edit schedule <ChevronRight size={14}/></button></div>
 <div className="one-timeline">{events.length?events.slice(0,6).map(event=><div key={event.id} className="one-timeline-row"><span className="one-timeline-hour">{event.startTime}</span><span className={`one-timeline-pin tone-${eventColor(event)}`}/><button className={`one-timeline-event tone-${eventColor(event)}`} onClick={()=>go('career')}><span className="one-event-icon">{event.kind==='Gym'?<Dumbbell size={21}/>:event.kind==='Lab'?<Layers size={20}/>:<BookOpen size={22}/>}</span><span className="one-event-description"><b>{event.title}</b><small>{event.startTime} – {event.endTime}{event.location?` · ${event.location}`:''}</small></span><em>{event.kind}</em></button></div>):<div className="one-calendar-empty">Nothing scheduled for this day. <button onClick={()=>go('career')}>Add an event</button></div>}</div>
 <Panel className="one-upcoming"><PanelHeading title="Upcoming" detail="Tasks" onClick={()=>go('my-tasks')}/>{upcoming.length?upcoming.map(t=><button key={t.id} className="one-upcoming-task" onClick={()=>go('my-tasks')}><span className="one-checkbox"/><span><b>{t.title}</b><small>Due {friendlyDate(t.dueDate)}</small></span><ChevronRight size={15}/></button>):<p className="one-muted-in-panel">No upcoming deadlines.</p>}</Panel>
 </>;
}
