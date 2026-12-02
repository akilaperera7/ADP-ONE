import {z} from 'zod';
import {dayKey,habitLogId,type HabitId,type FitnessState} from './model';
import {entryInputSchema,habitLogSchema,idSchema,measurementSchema,studyEventSchema,studySessionSchema,todoSchema,workoutSchema} from './validation';
import {hydrationAmount,hydrationDate,type HydrationDay} from './hydration';
import {financeSchema,type FinanceState} from './finance';
import {DOCUMENT_WRITE_HEADERS} from './document-write-version';

export const draftModules = ['nutrition','hydration','training','weight','financials','academics','calendar','tasks','habits'] as const;
export type DraftModule = typeof draftModules[number];
const text = (max:number) => z.string().trim().min(1).max(max);
const instant = z.string().datetime({offset:true}).transform(value => Date.parse(value));
const exercise = z.object({
  exerciseId:idSchema, sets:z.array(z.object({weightKg:z.number(),reps:z.number()}).strict()).min(1).max(10),
}).strict();
const draftSchema = z.object({
  version:z.literal(1), draftId:z.string().uuid(), module:z.enum(draftModules),
  date:z.string(), timezone:text(80), details:z.record(z.unknown()),
}).strict();

export const draftInstructions:Record<DraftModule,string> = {
  nutrition:'meal (Breakfast/Lunch/Dinner/Snacks), foodId or recipeId from the export, and quantity in that item’s unit',
  hydration:'amountMl (whole millilitres)',
  training:'name, startedAt and finishedAt (ISO timestamps with offsets), exercises [{exerciseId,sets:[{weightKg,reps}]}]',
  weight:'weightKg, optional notes',
  financials:'kind (Income or Expense), amountCents, currency EUR, accountId from the export, category, optional note',
  academics:'subject, topic, startedAt and finishedAt (ISO timestamps with offsets), seconds',
  calendar:'title, subject, startTime, endTime (HH:mm local), optional location',
  tasks:'text',
  habits:'habitId from the export, value in the habit’s unit',
};

const collections = {
  nutrition:'entries', training:'workouts', weight:'measurements', academics:'studySessions',
  calendar:'studyEvents', tasks:'todos', habits:'habitLogs',
} as const;

export async function parseDraft(raw:string, timezone:string,owner:string) {
  if (raw.length > 12000) throw new Error('Use one JSON draft under 12,000 characters.');
  const draft = draftSchema.parse(JSON.parse(raw));
  const {module, date, details} = draft;
  hydrationDate(date);
  if (draft.timezone !== timezone) throw new Error('The draft timezone must match your ADP One account.');
  // PostgREST nutrition IDs are globally unique, including across ADP accounts.
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256',
    new TextEncoder().encode(JSON.stringify(['adp-draft-v1',owner,module,draft.draftId.toLowerCase()]))));
  bytes[6] = (bytes[6] & 15) | 128;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes.slice(0,16),byte=>byte.toString(16).padStart(2,'0')).join('');
  const id = [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
  const base = {id,date};
  let value;
  switch (module) {
    case 'nutrition': {
      const fields = z.object({meal:z.string(),foodId:idSchema.optional(),recipeId:idSchema.optional(),quantity:z.number()}).strict().parse(details);
      if (Boolean(fields.foodId) === Boolean(fields.recipeId)) throw new Error('Choose exactly one saved food or recipe.');
      value = entryInputSchema.parse({...base,...fields,foodId:fields.foodId??null,recipeId:fields.recipeId??null});
      break;
    }
    case 'hydration':
      value = {...base,amountMl:hydrationAmount(z.object({amountMl:z.number()}).strict().parse(details).amountMl)};
      break;
    case 'weight': {
      const fields = z.object({weightKg:z.number(),notes:z.string().optional()}).strict().parse(details);
      value = measurementSchema.parse({...base,weight:fields.weightKg,notes:fields.notes??'',
        bodyFat:null,waist:null,chest:null,arms:null,thighs:null,hips:null});
      break;
    }
    case 'academics': {
      const fields = z.object({subject:text(120),topic:text(2000),startedAt:instant,finishedAt:instant,seconds:z.number()}).strict().parse(details);
      if (dayKey(new Date(fields.startedAt),timezone) !== date) throw new Error('Start time must fall on the draft date.');
      value = studySessionSchema.parse({...base,...fields,source:'manual'});
      break;
    }
    case 'calendar': {
      const fields = z.object({title:text(250),subject:text(120),startTime:z.string(),endTime:z.string(),location:z.string().optional()}).strict().parse(details);
      value = studyEventSchema.parse({...base,...fields,kind:'Personal',repeat:'none',repeatUntil:'',notes:''});
      break;
    }
    case 'tasks':
      value = todoSchema.parse({id,text:z.object({text:text(500)}).strict().parse(details).text,completed:false,createdAt:[12,0,23].map(hour=>Date.parse(date+'T00:00:00Z')+hour*3600000).find(time=>dayKey(new Date(time),timezone)===date)});
      break;
    case 'habits': {
      const fields = z.object({habitId:idSchema,value:z.number()}).strict().parse(details);
      value = habitLogSchema.parse({...base,...fields,id:habitLogId(date,fields.habitId as HabitId)});
      break;
    }
    case 'training': {
      const fields = z.object({name:text(100),startedAt:instant,finishedAt:instant,exercises:z.array(exercise).min(1).max(8)}).strict().parse(details);
      if (dayKey(new Date(fields.startedAt),timezone) !== date) throw new Error('Start time must fall on the draft date.');
      value = workoutSchema.parse({...base,...fields,templateId:null,status:'completed',revision:0,
        exercises:fields.exercises.map((item,index)=>({id:id+'-e'+index,exerciseId:item.exerciseId,rest:0,notes:'',
          sets:item.sets.map((set,setIndex)=>({id:id+'-e'+index+'-s'+setIndex,weight:set.weightKg,reps:set.reps,rpe:null,rir:null,completed:true}))}))});
      break;
    }
    case 'financials': {
      const fields = z.object({kind:z.enum(['Income','Expense']),amountCents:z.number().int().positive().max(100000000000),
        currency:z.literal('EUR'),accountId:text(100),category:text(100),note:z.string().max(300).optional()}).strict().parse(details);
      value = {...base,kind:fields.kind,accountId:fields.accountId,amount:fields.amountCents,
        category:fields.category,note:fields.note??'',toAccountId:'',recurringId:''};
      break;
    }
  }
  return {module,date,value,details};
}
export type ReviewedDraft = Awaited<ReturnType<typeof parseDraft>>;

const equal = (actual:Record<string,unknown>, expected:Record<string,unknown>) =>
  Object.entries(expected).every(([key,value])=>actual[key]===value);

async function call<T=unknown>(path:string,owner:string,signal:AbortSignal,body?:unknown) {
  const response = await fetch(path,{signal,cache:'no-store',credentials:'same-origin',redirect:'error',
    headers:{...DOCUMENT_WRITE_HEADERS,'X-ADP-Expected-Account':owner},
    ...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)})});
  const result = await response.json();
  if (!response.ok) {
    const error=z.object({error:z.string()}).safeParse(result);
    throw new Error(error.success?error.data.error:'ADP One could not confirm the request.');
  }
  return result as T;
}

export async function saveDraft(draft:ReviewedDraft,owner:string,signal:AbortSignal) {
  const {module,value,date} = draft;
  let saved: {id:string;date?:string}|undefined;
  if (module === 'financials') {
    const ledger:FinanceState = financeSchema.parse(await call('/api/finance',owner,signal));
    const transaction = value as FinanceState['transactions'][number];
    const existing = ledger.transactions.find(row=>row.id===transaction.id);
    if (existing && !equal(existing,transaction)) throw new Error('This draft ID already belongs to a different transaction.');
    if (existing) saved = existing;
    else {
      const next = financeSchema.parse({...ledger,transactions:[...ledger.transactions,transaction]});
      saved = financeSchema.parse(await call('/api/finance',owner,signal,next)).transactions.find(row=>row.id===transaction.id);
    }
  } else if (module === 'hydration') {
    const day = await call<HydrationDay>('/api/hydration',owner,signal,{action:'save',expectedOwner:owner,value});
    saved = day.entries.find((row:{id:string})=>row.id===value.id);
  } else {
    saved = (await call<{value:{id:string;date?:string}}>('/api/fitness',owner,signal,{action:'save',collection:collections[module],value,createOnly:true})).value;
  }
  if (saved?.id !== value.id || ('date' in saved && saved.date !== date)) {
    throw new Error('ADP One could not confirm the saved record. Retry with the same draft ID.');
  }
  return {id:saved.id,date,summary:saved};
}

export async function draftExport(module:DraftModule,date:string,owner:string,signal:AbortSignal) {
  hydrationDate(date);
  if (module==='hydration') return {records:(await call<HydrationDay>('/api/hydration?'+new URLSearchParams({date,expectedOwner:owner}),owner,signal)).entries.slice(-30)};
  if (module==='financials') {
    const ledger:FinanceState = financeSchema.parse(await call('/api/finance',owner,signal));
    return {currency:ledger.currency,accounts:ledger.accounts.map(({id,name})=>({id,name})),records:ledger.transactions.filter(row=>row.date===date).slice(-30)};
  }
  const {data} = await call<{data:FitnessState}>('/api/fitness',owner,signal);
  switch (module) {
    case 'nutrition':return {records:data.entries.filter(row=>row.date===date).slice(-30),
      foods:data.foods.slice(0,30).map(({id,name,unit,source,confidence})=>({id,name,unit,source,confidence})),
      recipes:data.recipes.slice(0,30).map(({id,name})=>({id,name,unit:'portion'}))};
    case 'training':return {records:data.workouts.filter(row=>row.date===date).slice(-10),
      exercises:data.exercises.slice(0,50).map(({id,name})=>({id,name}))};
    case 'tasks':return {records:data.todos.filter(row=>dayKey(new Date(row.createdAt),data.targets.timezone)===date).slice(-30)};
    case 'habits':return {records:data.habitLogs.filter(row=>row.date===date).slice(-30),
      habits:[...['pushups','pullups','supplements_am','supplements_pm','healthy_eating','steps','prayer_am','prayer_pm'].map(id=>({id})),
        ...data.customHabits.slice(0,30).map(({id,label,unit})=>({id,label,unit}))]};
    default:return {records:data[collections[module]].filter(row=>row.date===date).slice(-30)};
  }
}

export async function reviewReferences(draft:ReviewedDraft,data:FitnessState,owner:string,signal:AbortSignal) {
  function label<T extends {id:string}>(items:T[],id:unknown,name:(item:T)=>string) {
    const item = items.find(row=>row.id===id);
    if (!item) throw new Error('A referenced record was not found in the selected account.');
    return name(item);
  }
  const {details,module} = draft;
  switch(module) {
    case 'financials': {
      const ledger:FinanceState = financeSchema.parse(await call('/api/finance',owner,signal));
      return {account:label(ledger.accounts,details.accountId,row=>row.name)};
    }
    case 'nutrition':
      return details.foodId ? {food:label(data.foods,details.foodId,row=>row.name+' ('+row.unit+', '+row.confidence+', '+row.source+')')}
        : {recipe:label(data.recipes,details.recipeId,row=>row.name+' (portions)')};
    case 'training':
      return {exercises:(details.exercises as {exerciseId:string}[]).map(item=>label(data.exercises,item.exerciseId,row=>row.name))};
    case 'habits':
      return typeof details.habitId==='string' && details.habitId.startsWith('custom-')
        ? {habit:label(data.customHabits,details.habitId,row=>row.label+' ('+row.unit+')')} : {};
    default:return {};
  }
}
