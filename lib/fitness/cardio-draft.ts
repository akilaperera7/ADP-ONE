import type {CardioSession} from './model';

export const cardioFields = [
  {key:'minutes',label:'Duration',unit:'Minutes',min:1,max:1440},
  {key:'speed',label:'Speed',unit:'Kilometres per hour',min:0,max:100},
  {key:'incline',label:'Incline',unit:'Percentage',min:0,max:100},
  {key:'distance',label:'Distance',unit:'Kilometres',min:0,max:1000},
  {key:'calories',label:'Calories',unit:'Optional machine estimate (kcal)',min:0,max:20000},
] as const;
export type CardioMetric=typeof cardioFields[number]['key'];
export type CardioDraft={id:string;date:string}&Record<CardioMetric,string>;

export function freshCardioDraft(id:string,today:string):CardioDraft {
  return {id,date:today,minutes:'',speed:'',incline:'',distance:'',calories:''};
}
export function editCardioDraft(record:CardioSession):CardioDraft {
  return {id:record.id,date:record.date,minutes:String(record.minutes),speed:record.speed===null?'':String(record.speed),incline:record.incline===null?'':String(record.incline),distance:record.distance===null?'':String(record.distance),calories:record.calories===null?'':String(record.calories)};
}
export function cardioDraftRecord(draft:CardioDraft,today:string):{record:CardioSession;error?:never}|{record?:never;error:string} {
  const date=Date.parse(draft.date);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)||!Number.isFinite(date)||new Date(date).toISOString().slice(0,10)!==draft.date||draft.date>today)return {error:'Choose a valid session date, no later than today.'};
  const values:Record<CardioMetric,number|null>={minutes:null,speed:null,incline:null,distance:null,calories:null};
  for(const field of cardioFields){
    const raw=draft[field.key].trim();
    if(!raw&&field.key!=='minutes')continue;
    const value=raw?Number(raw):NaN;
    if(!Number.isFinite(value)||value<field.min||value>field.max)return {error:`${field.label} must be between ${field.min} and ${field.max}.`};
    values[field.key]=value;
  }
  return {record:{id:draft.id,date:draft.date,...values,minutes:values.minutes!}};
}
