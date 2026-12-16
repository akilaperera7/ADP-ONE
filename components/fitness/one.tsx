'use client';
import {usePreviewDocumentStorage} from './staging-access-gate';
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
import {financeTotals,FinanceState,financeSchema} from '@/lib/fitness/finance';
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
function Ring({icon:Icon,color,progress,label,value,onClick}:{icon:typeof Home;color:string;progress:number;label:string;value:string;onClick:()=>void}){
 return <button className="one-ring-item" onClick={onClick} aria-label={`${label}: ${value}`}><span className="one-ring" style={{'--one-ring':color,'--one-progress':`${Math.max(0,Math.min(100,progress))}%`} as React.CSSProperties}><span><Icon size={25} strokeWidth={1.9}/></span></span><b>{label}</b><small>{value}</small></button>;
}
function Panel({children,className=''}:{children:React.ReactNode;className?:string}){return <section className={`one-panel ${className}`}>{children}</section>;}
function PanelHeading({title,detail,icon:Icon,onClick}:{title:string;detail?:string;icon?:typeof Home;onClick?:()=>void}){return <div className="one-panel-heading"><span>{Icon&&<Icon size={19}/>}<b>{title}</b></span>{detail&&(onClick?<button onClick={onClick}>{detail}<ChevronRight size={15}/></button>:<small>{detail}</small>)}</div>;}
function DayStrip({date,selected,onSelect}:{date:string;selected:string;onSelect:(date:string)=>void}){return <div className="one-day-strip">{weekDates(date).map((day,i)=><button key={day} onClick={()=>onSelect(day)} className={selected===day?'is-selected':''} aria-pressed={selected===day}><small>{weekLabels[i]}</small><b>{Number(day.slice(-2))}</b></button>)}</div>;}

export default function OneApp(){
 useAppUpdates();
 useEffect(()=>{document.documentElement.dataset.solid=localStorage.getItem('adp-solid')||'';document.documentElement.dataset.motion=localStorage.getItem('adp-motion')||'';},[]);
 const {data,demo,ready,online,account,openAuth,error,refresh}=useFitness();
 const [route,setRoute]=useState('home');
 const [page,query]=route.split('?');
 const params=new URLSearchParams(query);
 const trainingOrigin=(params.get('from')==='training'||page==='training-week')&&!!trainingDestination(page);
 const go:Navigate=(id)=>{if(!guardCourseNavigation(id))return;window.location.hash=id;setRoute(id);window.scrollTo({top:0,behavior:'instant'});};
 useEffect(()=>{const sync=()=>{if(!guardCourseHashChange())return;const hash=window.location.hash.slice(1);setRoute(hash||'home');};sync();window.addEventListener('hashchange',sync);return()=>window.removeEventListener('hashchange',sync);},[]);
 useEffect(()=>{const media=matchMedia('(prefers-color-scheme: dark)');const apply=()=>{const dark=data.targets.theme!=='light'&&(data.targets.theme!=='system'||media.matches);document.documentElement.classList.toggle('dark',dark);document.documentElement.classList.toggle('light',!dark);};apply();media.addEventListener('change',apply);return()=>media.removeEventListener('change',apply);},[data.targets.theme]);
 const viewPage=page.startsWith('settings-')?'settings-detail':page.startsWith('career')?'career':page.startsWith('my-tasks')?'my-tasks':page;
 const tab=(trainingOrigin?'training':navigation.some(n=>n.id===viewPage)?viewPage:viewPage==='cardio'||viewPage==='workout'||viewPage==='progress'||viewPage==='training-history'||viewPage==='training-tools'?'training':viewPage.startsWith('academic-')||viewPage==='projects'||viewPage==='course'||viewPage==='career'||viewPage==='habits'?'academics':viewPage==='my-tasks'&&typeof location!=='undefined'&&new URLSearchParams(location.hash.split('?')[1]).get('from')==='academics'?'academics':viewPage==='nutrition'||viewPage==='progress'?'home':'home') as Screen;
 // Agent 06 shared-shell integration: Habit Details is a dockless secondary route.
 const habitDetails=page==='my-tasks-habit-details';
 const backToHabits=()=>go('my-tasks-habits'+(new URLSearchParams(location.hash.split('?')[1]||'').get('from')==='academics'?'?from=academics':''));
 const settingsSurface=viewPage==='settings'||viewPage==='settings-detail'||viewPage==='notifications';
 useEffect(()=>{if(settingsSurface)window.scrollTo({top:0,behavior:'instant'});},[page,settingsSurface]);
 const legacy=['cardio','body-weight','workout','career','my-tasks','habits','nutrition','progress','course','settings','settings-detail','notifications','training-tools','training-history'].includes(viewPage);
 const goTraining:Navigate=id=>go(trainingHref(id));
 const previewBanner = demo&&<div className="one-preview-banner"><span><span className="one-live-dot"/>Preview data — sign in for your records</span><button onClick={openAuth}><LogIn size={13}/>Sign in</button></div>;
 return <div key={JSON.stringify([demo,account?.id])} data-screen={viewPage==='nutrition-log'||viewPage==='nutrition-nutrients'?'nutrition':viewPage} data-subscreen={habitDetails?'habit-details':settingsSurface?page:undefined} className={`one-root ${tab==='training'?'v2-training':''}`}><div className="one-ambient one-ambient-top"/><div className="one-ambient one-ambient-bottom"/><WorkspaceSidebar page={viewPage} go={go}/><div className="one-app-shell"><div className="one-content"><header className="v2-brandbar"><button aria-label="ADP One Home" onClick={()=>go('home')}><img src="/assets/brand/l-prism-dark.svg" alt=""/><strong>ADP <em className="brand-one">One</em></strong></button><div>{habitDetails?<button className="one-habit-details-back" onClick={backToHabits}>‹ Tasks &amp; Habits</button>:settingsSurface?<button className="settings-header-back" onClick={()=>go(page==='settings-notification-timing'?'notifications':viewPage==='settings'?'home':'settings')}>{page==='settings-notification-timing'?'‹ Notifications':viewPage==='settings'?'‹ Home':'‹ Settings'}</button>:<><button aria-label="Notifications" onClick={()=>go('notifications')}><Bell size={20}/></button><button aria-label="Settings" onClick={()=>go('settings')}><Settings size={20}/></button></>}</div></header>
 {!settingsSurface&&previewBanner}
 {!online&&<div className="one-error"><CloudOff size={14}/>Offline — changes cannot sync</div>}
 {error&&!demo&&<div className="one-error">{error}<button onClick={()=>void refresh()}>Retry</button></div>}
 {ready&&trainingOrigin&&<TrainingNavigation page={page}/>}
 {legacy&&(!trainingOrigin||viewPage==='workout')&&!habitDetails&&!settingsSurface&&<button className="one-back" onClick={()=>go(viewPage==='notifications'||viewPage==='settings-detail'?'settings':tab)}><ArrowLeft size={16}/>Back to {viewPage==='notifications'||viewPage==='settings-detail'?'Settings':navigation.find(n=>n.id===tab)?.label}</button>}
 {!ready?<WorkspaceLoading/>:viewPage==='home'?<OneHome go={go} name={account?.name?.split(' ')[0]||'there'}/>:viewPage==='projects'?<Projects key={account?.id}/>:viewPage==='course'?<CourseV2/>:viewPage==='academic-courses'||viewPage==='academic-exams'||viewPage==='academic-study'||viewPage==='academic-tasks'?<AcademicDirectory key={viewPage} page={viewPage} go={go}/>:viewPage==='academics'?<OneAcademics go={go}/>:viewPage==='financials'?<FinanceV2 key={JSON.stringify([demo,account?.id])}/>:viewPage==='training'?<OneTraining go={goTraining}/>:viewPage==='training-week'?<TrainingWeeklyReport group={params.get('muscle')} go={goTraining}/>:viewPage==='calendar'?<div className="one-legacy v2-calendar"><CareerView/></div>:viewPage==='career'?<div className="one-legacy"><CareerView/></div>:viewPage==='my-tasks'?<div className="one-legacy"><TasksHub/></div>:viewPage==='habits'?<div className="one-legacy"><HabitsView/></div>:viewPage==='cardio'?<CardioView/>:viewPage==='body-weight'?<BodyWeightView trainingOrigin={trainingOrigin}/>:viewPage==='nutrition'||viewPage==='nutrition-log'||viewPage==='nutrition-nutrients'?<OneNutrition trainingOrigin={trainingOrigin} key={viewPage+(params.get('view')==='diary'?':diary':'')} openDiary={params.get('view')==='diary'} onCloseDiaryRoute={()=>go(trainingOrigin?trainingHref('nutrition'):'nutrition')} openLog={viewPage==='nutrition-log'} openNutrients={viewPage==='nutrition-nutrients'}/>:viewPage==='workout'?<div className="one-legacy"><WorkoutView go={trainingOrigin?goTraining:go}/></div>:viewPage==='training-tools'||viewPage==='training-history'?<div className="one-legacy"><TrainingView route={route} go={trainingOrigin?goTraining:go}/></div>:viewPage==='progress'?<div className="one-legacy"><ProgressView strengthOnly={trainingOrigin}/></div>:viewPage==='settings'?<SettingsHub/>:viewPage==='notifications'||page==='settings-notification-timing'?<div className="one-legacy"><NotificationsView key={page} timingOnly={page==='settings-notification-timing'}/></div>:<div className="one-legacy settings-detail-host"><SettingsView key={page} page={page}/></div>}
 {settingsSurface&&previewBanner}
 </div>{!habitDetails&&<nav className="one-tabbar" aria-label="Main navigation">{navigation.map(({id,label})=><button key={id} aria-label={label} className={`${tab===id?'is-current':''} ${id==='home'?'v2-home-tab':''}`} aria-current={tab===id?'page':undefined} onClick={()=>go(id)}><span aria-hidden="true"><i className="dock-glyph" style={{maskImage:`url(/assets/nav/${id}-neutral-currentcolor.svg)`}}/></span><small>{label}</small></button>)}</nav>}</div><FocusDock/><NativeReminderSync/><ForegroundReminders/><AuthDialog/><WebMCP/><Toaster position="top-center" theme="dark"/></div>;
}

function OneHome({go,name}:{go:Navigate;name:string}){const previewStorage=usePreviewDocumentStorage();
 const {data,demo,account}=useFitness();const [finance,setFinance]=useState<FinanceState|null>(null);useEffect(()=>{let active=true;setFinance(null);const load=async()=>{if(demo){const saved=readPreviewDocument(previewStorage,previewDocumentKey('finance'),raw=>{const parsed=financeSchema.safeParse(raw);return parsed.success?parsed.data:undefined;});if(active)setFinance(saved??null);return;}try{const r=await fetch('/api/finance',{cache:'no-store'});if(r.ok&&active)setFinance(await r.json() as FinanceState);}catch{}};void load();window.addEventListener('adp-finance-changed',load);return()=>{active=false;window.removeEventListener('adp-finance-changed',load);};},[demo,account?.id]);const today=useProfileDay(data.targets.timezone);
 const overview=useCourseOverview(today);
 const week=monday(today),study=studyStats(data.studySessions,today),sessions=data.workouts.filter(w=>w.status==='completed'&&w.date>=week&&w.date<=today).length;
 const habits=habitProgress(data.habitLogs,today,data.customHabits);
 const agenda=data.studyEvents.flatMap(e=>{const segment=eventDaySegment(e,today,data.targets.timezone);return segment?[segment]:[];}).sort((a,b)=>a.startTime.localeCompare(b.startTime));
 const nutrition=sumNutrients(data.entries.filter(e=>e.date===today));const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:data.targets.timezone,hour:'2-digit',hourCycle:'h23'}).format(new Date()));const greeting=hour<12?'Good morning':hour<18?'Good afternoon':'Good evening';
 return <><FigmaMobileHome go={go} finance={finance} overview={overview}/><div className="fm-desktop-home"><header className="one-page-head one-home-head"><div><p className="one-kicker">{friendlyDate(today,{weekday:'short',month:'long',day:'numeric'})}</p><h1>Today</h1></div><button className="one-circle-button" aria-label="Open settings" onClick={()=>go('settings')}><Settings size={21}/></button></header>
 <section className="one-hero one-home-hero"><div className="one-hero-wave wave-one"/><div className="one-hero-wave wave-two"/><div className="one-hero-copy"><h2>{greeting}, {name}</h2><p>{data.targets.quote||'Small, consistent steps add up.'}</p></div></section>
 <div className="one-rings"><Ring icon={BookOpen} color="#55e5c8" progress={overview.ratio*100} label="Study" value={`${(study.week/3600).toFixed(1)} h this week · ${overview.goal} min goal`} onClick={()=>go('academics')}/><Ring icon={Coins} color="#ab9bfa" progress={finance?.budget?percentage(financeTotals(finance,today).spent,finance.budget):0} label="Budget" value={finance?.budget?`${(financeTotals(finance,today).safe/100).toFixed(0)} € left`:"Set budget"} onClick={()=>go('financials')}/><Ring icon={Dumbbell} color="#40c8ed" progress={percentage(sessions,data.targets.weeklyWorkouts)} label="Workouts" value={`${sessions} / ${data.targets.weeklyWorkouts}`} onClick={()=>go('training')}/>{(data.targets.homeWidgets??'nutrition,weight,habits').split(',').includes('habits')&&<Ring icon={Check} color="#4cebc8" progress={habits.percent} label="Habits" value={`${habits.completed} / ${habits.total}`} onClick={()=>go('my-tasks-habits')}/>}</div>
 <Panel className="one-agenda"><PanelHeading icon={CalendarDays} title="Today’s Agenda" detail={`${agenda.length} event${agenda.length===1?'':'s'}`} onClick={()=>go('calendar')}/>{agenda.length?agenda.slice(0,3).map(e=><button key={e.id} className="one-agenda-row" onClick={()=>go('calendar')}><i className={`tone-${eventColor(e)}`}/><span className="one-agenda-time">{e.startTime} – {e.endTime}</span><span className="one-agenda-title">{e.title}</span><ChevronRight size={16}/></button>):<div className="one-empty-row">Your schedule is clear today. Plan a study block in Calendar.</div>}</Panel>
 <HomeDetails go={go}/>
 <div className="one-actions"><button onClick={()=>go('my-tasks')}><Plus size={22}/>Add Task</button><button onClick={()=>go('nutrition')}><BarChart3 size={21}/>Log Nutrition</button></div></div>
 </>;
}

function OneAcademics({go}:{go:Navigate}){
 const {data,save,busy}=useFitness();const f=useFocus();const today=dayKey(new Date(),data.targets.timezone);const [selected,setSelected]=useState(today);
 const overview=useCourseOverview(today);
 const stats=studyStats(data.studySessions,today),series=studySeries(data.studySessions,today),subjects=new Set([...data.studySessions.map(s=>s.subject),...data.academicTasks.map(t=>t.subject)]).size;
 const events=data.studyEvents.flatMap(e=>eventDaySegment(e,selected,data.targets.timezone)??[]).sort((a,b)=>a.startTime.localeCompare(b.startTime));
 const tasks=[...data.academicTasks].filter(t=>!t.completed).sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999')).slice(0,3);
 const maxStudy=Math.max(60,...series.map(s=>s.minutes));const chartHours=Math.max(1,Math.ceil(maxStudy/60));
 return <><FigmaMobileAcademicsView go={go} index={overview.index}/><div className="fm-desktop-academics"><header className="one-page-head"><h1>Academics</h1><div className="one-head-controls"><button className="one-circle-button" onClick={()=>go('career')} aria-label="Search and manage academics"><Search size={20}/></button><button className="one-circle-button" onClick={()=>go('career')} aria-label="More academic tools"><MoreHorizontal size={21}/></button></div></header>
 <DayStrip date={today} selected={selected} onSelect={setSelected}/>
 <div className="one-three-metrics"><div className="one-metric metric-mint"><BookOpen size={23}/><span>Courses<strong>{subjects}</strong></span></div><div className="one-metric metric-blue"><Clock3 size={24}/><span>Hours<strong>{(stats.week/3600).toFixed(1)} h</strong>Weekly goal {overview.goal} min</span></div><div className="one-metric metric-purple"><Flame size={24}/><span>Streak<strong>{stats.streak} days</strong></span></div></div>
 <Panel className="one-timetable"><PanelHeading icon={CalendarDays} title="Timetable" detail={friendlyDate(selected)} onClick={()=>go('calendar')}/>{events[0]?<button className="one-timetable-row" onClick={()=>go('calendar')}><span className="one-timetable-time">{events[0].startTime}</span><span><b>{events[0].title}</b><small>{events[0].subject}{events[0].location?` · ${events[0].location}`:''}</small></span><ChevronRight size={16}/></button>:<p className="one-muted-in-panel">No sessions scheduled for this day.</p>}</Panel>
 <Panel><PanelHeading title="Next exam"/>{data.studyEvents.filter(e=>e.kind==='Exam'&&(zonedTimestamp(e.date,e.startTime,data.targets.timezone)??0)>Date.now()).sort((a,b)=>a.date.localeCompare(b.date))[0]?(()=>{const e=data.studyEvents.filter(e=>e.kind==='Exam'&&(zonedTimestamp(e.date,e.startTime,data.targets.timezone)??0)>Date.now()).sort((a,b)=>a.date.localeCompare(b.date))[0];return <button className="v2-linkrow" onClick={()=>go(`career?event=${encodeURIComponent(e.id)}&date=${e.date}`)}><span><b>{e.title}</b><small>{friendlyDate(e.date)}</small></span><ChevronRight size={18}/></button>;})():<button className="v2-linkrow" onClick={()=>go('calendar')}>No upcoming exams · Add exam</button>}</Panel>
 <Panel><PanelHeading title="Current courses"/>{Array.from(new Set([...data.academicTasks.map(t=>t.subject),...data.studySessions.map(t=>t.subject),...data.studyEvents.map(t=>t.subject)])).filter(s=>s&&s!=='Other').map(subject=><button key={subject} className="v2-linkrow" onClick={()=>go(`course?subject=${encodeURIComponent(subject)}`)}><BookOpen size={18}/><span>{subject}</span><ChevronRight size={16}/></button>)}</Panel>
 <div className="one-section-title"><h2>Study Progress</h2></div><div className="one-study-grid"><Panel className="one-pomodoro"><div className="one-mini-heading"><Timer size={16}/>Pomodoro <small>Focus</small></div><strong className="one-timer-digits">{clock(f.remaining)}</strong><div className="one-progress-track"><span style={{width:`${percentage(f.draft.duration-f.remaining,f.draft.duration)}%`}}/></div><button className="one-mint-button" onClick={f.toggle} disabled={f.pending}>{f.draft.status==='running'?<Pause size={17}/>:<Play size={17}/>} {f.draft.status==='running'?'Pause':'Start'}</button></Panel>
 <Panel className="one-study-chart"><div className="one-mini-heading"><BarChart3 size={16}/>Study Time <small>This week</small></div><div className="one-bars-with-axis"><div className="one-chart-axis"><small>{chartHours}h</small><small>{Math.round(chartHours/2*10)/10}h</small><small>0h</small></div><div className="one-bars">{series.map((s,i)=><div className="one-bar-group" key={s.date}><div className="one-bar" style={{height:`${Math.max(4,percentage(s.minutes,chartHours*60))}%`}}/><small>{weekLabels[i]}</small></div>)}</div></div></Panel></div>
 <Panel className="one-tasks"><PanelHeading icon={Check} title={`Tasks (${tasks.length})`} detail="View All" onClick={()=>go('my-tasks')}/>{tasks.length?tasks.map(t=><button className="one-task-row" key={t.id} onClick={()=>!busy&&void save('academicTasks',{...t,completed:true})}><span className="one-checkbox"/><span>{t.title}</span><small className={t.dueDate===today?'one-due-today':''}>{!t.dueDate?'No date':t.dueDate===today?'Due Today':friendlyDate(t.dueDate,{month:'short',day:'numeric'})}</small></button>):<div className="one-empty-row">All caught up. Your next task goes here.</div>}</Panel>
 </div></>;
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
 const {data,busy}=useFitness();const today=dayKey(new Date(),data.targets.timezone);const week=monday(today),done=data.workouts.filter(w=>w.status==='completed');
 const {active,start}=useTrainingJourney();const dayIndex=dateObject(today).getUTCDay();const routine=data.routines.find(r=>r.days.includes(dayIndex))||data.routines[0];
 const weekHistory=done.filter(w=>w.date>=week&&w.date<=shiftDay(week,6));const volume=weekHistory.reduce((sum,w)=>sum+workoutVolume(w),0);
 const exercise=active?.exercises.find(e=>e.sets.some(s=>!s.completed))||active?.exercises[0];const exerciseName=data.exercises.find(e=>e.id===exercise?.exerciseId)?.name||active?.name;
 const completed=exercise?.sets.filter(s=>s.completed).length||0;const weights=[...data.measurements].filter(m=>m.weight!==null).sort((a,b)=>a.date.localeCompare(b.date));const latest=weights.at(-1);const startWeight=weights.at(-2);
 const weightSeries=weights.slice(-7).map(m=>m.weight as number);const bottom=weightSeries.length?Math.min(...weightSeries)-.2:0,top=weightSeries.length?Math.max(...weightSeries)+.2:1;
 const weightPoints=weightSeries.map((w,i)=>`${3+154*i/Math.max(1,weightSeries.length-1)},${7+31*(1-(w-bottom)/Math.max(1,top-bottom))}`).join(' ');
 return <><FigmaMobileTraining go={go}/><div className="fm-training-desktop"><header className="one-page-head"><h1>Training</h1><button className="one-circle-button" aria-label="Manage training" onClick={()=>go('training-tools')}><MoreHorizontal size={21}/></button></header>
 <TrainingNavigation page="training"/>
 <div className="one-workout-week">{[1,2,5,6].map((weekday,i)=>{const date=shiftDay(week,weekday===6?5:weekday===5?4:weekday-1);const doneDay=done.some(w=>w.date===date);return <React.Fragment key={weekday}>{i>0&&<span className="one-week-join"/>}<div className="one-week-step"><span className={doneDay?'is-done':''}>{doneDay?<Check size={20}/>:null}</span><small>{['','MON','TUE','','','FRI','SAT'][weekday]}</small></div></React.Fragment>;})}</div>
 <section className="one-workout-hero"><div className="one-workout-glow"/><div className="one-workout-copy"><p>Today’s workout</p><h2>{active?.name||routine?.name||'Your next workout'}</h2><button className="one-mint-button" onClick={async()=>{if(active)go('workout');else if(routine&&await start(routine))go('workout');else go('training-tools');}} disabled={busy}>{active?'Resume workout':'Start workout'}<Play size={17} fill="currentColor"/></button></div><picture aria-hidden="true"><source media="(min-width:768px)" srcSet="/assets/training-dumbbell-v2.png"/><img className="one-workout-art" alt=""/></picture></section>
 <Panel className="one-current-set"><div className="one-mini-heading"><span className="one-in-progress-dot"/> {active?'In progress':'Next session'}</div><div className="one-set-content"><div><h2>{exerciseName||routine?.exercises.map(e=>data.exercises.find(x=>x.id===e.exerciseId)?.name).filter(Boolean)[0]||'Your exercise'}</h2><p>{exercise?`${exercise.sets.length} × ${exercise.sets[0]?.reps||'—'}`:routine?.exercises.length?`${routine.exercises.length} exercises`:'Add a routine to begin'}</p><div className="one-set-checks">{(exercise?.sets||[]).slice(0,5).map(s=><span key={s.id} className={s.completed?'is-complete':''}>{s.completed?<Check size={17}/>:null}</span>)}<small>{active?`${completed} of ${exercise?.sets.length} sets complete`:'Ready when you are'}</small></div></div><button className="one-rest-ring" onClick={()=>go(active?'workout':'training-tools')}><span>Rest</span><b>{exercise?clock(exercise.rest):'—'}</b></button></div></Panel>
 <div className="one-training-stats"><Panel className="one-volume"><div className="one-mini-heading"><BarChart3 size={17}/>Weekly volume</div><strong>{formatNumber(volume)} <small>kg</small></strong><div className="one-volume-bars">{weekDates(today).map((d,i)=>{const v=done.filter(w=>w.date===d).reduce((a,w)=>a+workoutVolume(w),0);const max=Math.max(1,...weekDates(today).map(day=>done.filter(w=>w.date===day).reduce((a,w)=>a+workoutVolume(w),0)));return <div key={d}><span style={{height:`${Math.max(5,percentage(v,max))}%`}} className={v?'is-active':''}/><small>{weekLabels[i].charAt(0)}</small></div>;})}</div></Panel><Panel className="one-weight"><div className="one-mini-heading"><Target size={17}/>Body weight</div><strong>{latest?.weight?.toFixed(1)||'—'} <small>kg</small></strong><p className="one-weight-change">{latest?.weight!=null&&startWeight?.weight!=null?`${latest.weight-startWeight.weight>0?'+':''}${(latest.weight-startWeight.weight).toFixed(1)} kg`:'Track progress'}</p>{weightSeries.length>1?<svg viewBox="0 0 160 45" role="img" aria-label="Recorded body weight trend"><polyline points={weightPoints} fill="none" stroke="#5af0ce" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>:<span className="one-no-weight">Log more weights to see the trend</span>}</Panel></div>
 <HomeDetails go={go} training/>
 <button className="one-manage-link" onClick={()=>go('training-week')}>Weekly report <ChevronRight size={16}/></button>
 <button className="one-manage-link" onClick={()=>go('progress')}>Progress & muscle distribution <ChevronRight size={16}/></button>
 <button className="one-manage-link" onClick={()=>go('training-tools')}>Manage routines, history & exercises <ChevronRight size={16}/></button>
 </div></>;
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

