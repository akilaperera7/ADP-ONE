'use client';
import React, {useRef,useState} from 'react';
import {User, Palette, Bell, Target, Download, Shield, ChevronRight, Globe, LayoutGrid,
  PanelsTopLeft, Dumbbell, Apple, Link2, Search, GraduationCap, Quote, X, type LucideIcon} from 'lucide-react';
import {useFitness} from './store';

type Entry = [label:string, icon:LucideIcon, to:string, detail?:string, keywords?:string];

export default function SettingsHub(){
  const {account,demo,data}=useFitness();
  const [query,setQuery]=useState('');
  const search=useRef<HTMLInputElement>(null);
  const theme=data.targets.theme||'dark';
  const sections: {title:string, rows:Entry[]}[]=[
    {title:'Preferences',rows:[
      ['Appearance',Palette,'settings-preferences',theme==='system'?'System':theme==='dark'?'Dark':'Light','theme motion reduce solid panels'],
      ['Notifications',Bell,'notifications',undefined,'reminders lock screen sound timing quiet hours'],
      ['Home & widgets',LayoutGrid,'settings-layout',undefined,'dashboard cards'],
      ['Daily quote',Quote,'settings-quote'],
      ['App layout',PanelsTopLeft,'settings-app-layout',undefined,'calendar day week month default'],
      ['Units & language',Globe,'settings-units',data.targets.timezone,'time zone currency'],
    ]},
    {title:'Study & training',rows:[
      ['Manage subjects',GraduationCap,'academic-courses?manage=1',undefined,'academics add hide courses'],
      ...(query.trim()?[['Study plans',GraduationCap,'academic-courses?plans=1',undefined,'academics copy copied plan import tasks'] as Entry]:[]),
      ['Training settings',Dumbbell,'settings-training',data.targets.weeklyWorkouts+' / week','plans rest timer exercise workout'],
      ['Nutrition settings',Apple,'settings-nutrition',data.targets.calories+' kcal','macros protein carbs fat fiber'],
      ['Goals & targets',Target,'settings-targets',undefined,'body weight time zone daily calories'],
    ]},
    {title:'Account & data',rows:[
      ['Account & security',User,'settings-account',undefined,'profile sign out'],
      ['Privacy',Shield,'settings-privacy',undefined,'permissions'],
      ['Integrations',Link2,'settings-integrations',undefined,'calendar apple health sync'],
      ['Backup & export data',Download,'settings-data',undefined,'recovery restore sync csv json install'],
    ]},
  ];
  const words=query.trim().toLowerCase().split(/\s+/);
  const groups=sections.map(({title,rows})=>({title,rows:rows.filter(([label,,,detail,keywords])=>
    words.every(word=>[label,detail,keywords].join(' ').toLowerCase().includes(word)) ||
    words.every(word=>title.toLowerCase().includes(word)))})).filter(g=>g.rows.length);
  return <section className="fm-settings preferences" aria-labelledby="prefs-title" data-figma-node="7:1236">
    <header><h1 id="prefs-title">Settings</h1>
      <a className="prefs-profile" href="#settings-account" aria-label="Manage your profile">
        <User size={17} aria-hidden="true"/><span>{demo?'Preview workspace':account?.email||'Your profile'}</span><ChevronRight size={16} aria-hidden="true"/>
      </a>
    </header>
    <div className="prefs-search" role="search">
      <Search size={18} aria-hidden="true"/>
      <input ref={search} aria-label="Search settings" placeholder="Search settings" value={query} autoComplete="off"
        onChange={e=>setQuery(e.currentTarget.value)} onKeyDown={e=>{if(e.key==='Escape')setQuery('')}}/>
      {query&&<button type="button" aria-label="Clear search" onClick={()=>{setQuery('');search.current?.focus();}}><X size={18}/></button>}
    </div>
    {!groups.length&&<p role="status">No settings found. Try “theme”, “calendar” or “backup”.</p>}
    <div className="prefs-groups">{groups.map(({title,rows})=><section key={title}>
      <h2>{title}</h2><div className="prefs-list">
      {rows.map(([label,Icon,to,detail])=><a key={to} href={'#'+to}>
        <Icon size={18} aria-hidden="true"/><span>{label}</span>
        {detail&&<small>{detail}</small>}<ChevronRight className="prefs-arrow" size={16} aria-hidden="true"/>
      </a>)}</div>
    </section>)}</div>
    {demo&&<a className="v2-linkrow" href="/api/staging">Switch test account</a>}
  </section>;
}
