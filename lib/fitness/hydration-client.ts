/** Account/day scoped transport and retry journal. Never caches server totals. */
export type WaterEntry={id:string;date:string;amountMl:number};
export type WaterDay={date:string;entries:WaterEntry[];totalMl:number};
export type WaterAction={action:'save';expectedOwner:string;value:WaterEntry}|{action:'delete';expectedOwner:string;value:{id:string;date:string}};
export type WaterState={day:WaterDay|null;busy:boolean;error:string|null;pending:WaterAction|null};
export const WATER_AMOUNTS=[250,500,750] as const;
export const validWaterAmount=(value:unknown):value is number=>typeof value==='number'&&Number.isInteger(value)&&value>=1&&value<=5000;
type Journal=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const journalKey=(owner:string,date:string)=>`adp-hydration-pending-v1:${encodeURIComponent(owner)}:${date}`;
function restored(journal:Journal|undefined,owner:string,date:string):WaterAction|null{
 try{const p=JSON.parse(journal?.getItem(journalKey(owner,date))||'null');if(p?.expectedOwner===owner&&p.value?.date===date&&typeof p.value.id==='string'&&p.value.id&&(p.action==='delete'||p.action==='save'&&validWaterAmount(p.value.amountMl)))return p;}catch{}return null;
}
function parseDay(v:unknown,date:string):WaterDay{
 const d=v as WaterDay;
 if(!d||d.date!==date||!Array.isArray(d.entries)||!Number.isFinite(d.totalMl)||d.totalMl<0||d.entries.some(e=>!e||e.date!==date||typeof e.id!=='string'||!Number.isFinite(e.amountMl)||e.amountMl<=0))throw Error('Invalid hydration response.');
 return d;
}
export class HydrationClient{
 private state:WaterState={day:null,busy:false,error:null,pending:null};
 private listeners=new Set<()=>void>();private generation=0;private active=false;
 constructor(private owner:string,private date:string,private request:typeof fetch=fetch,private journal?:Journal,private makeId=()=>crypto.randomUUID()){}
 getSnapshot=()=>this.state;
 subscribe=(listener:()=>void)=>{this.listeners.add(listener);return ()=>{this.listeners.delete(listener);};};
 private update(patch:Partial<WaterState>){this.state={...this.state,...patch};this.listeners.forEach(f=>f());}
 private current(g:number){return this.active&&g===this.generation;}
 activate(){this.active=true;this.generation++;this.update({day:null,busy:false,error:null,pending:this.state.pending??restored(this.journal,this.owner,this.date)});void this.load();}
 deactivate(){this.active=false;this.generation++;}
 private async read(){const q=new URLSearchParams({date:this.date,expectedOwner:this.owner});const response=await this.request(`/api/hydration?${q}`,{cache:'no-store',signal:AbortSignal.timeout(20000)});if(!response.ok)throw Error('Could not load water records.');return parseDay(await response.json(),this.date);}
 async load(){if(!this.active||this.state.busy)return;const g=this.generation;this.update({busy:true,error:null});try{const day=await this.read();if(this.current(g))this.update({day});}catch{if(this.current(g))this.update({error:'Could not load water records. Try again.'});}finally{if(this.current(g))this.update({busy:false});}}
 add(amountMl:number){if(!this.active||this.state.busy||this.state.pending||!this.state.day||!validWaterAmount(amountMl))return;return this.run({action:'save',expectedOwner:this.owner,value:{id:this.makeId(),date:this.date,amountMl}});}
 remove(id:string){if(!this.active||this.state.busy||this.state.pending||!this.state.day?.entries.some(e=>e.id===id))return;return this.run({action:'delete',expectedOwner:this.owner,value:{id,date:this.date}});}
 retry(){if(!this.active||this.state.busy||!this.state.pending)return;return this.run(this.state.pending);}
 private async run(pending:WaterAction){
  const g=this.generation;this.update({pending,busy:true,error:null});
  try{this.journal?.setItem(journalKey(this.owner,this.date),JSON.stringify(pending));}catch{/* Same mounted client still retains the request. */}
  try{const response=await this.request('/api/hydration',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(pending),signal:AbortSignal.timeout(20000)});if(!response.ok)throw Error('Water update not confirmed.');if(!this.current(g))return;
   const day=await this.read();if(!this.current(g))return;
   try{this.journal?.removeItem(journalKey(this.owner,this.date));}catch{}this.update({day,pending:null});
  }catch{if(this.current(g))this.update({error:'Water update not confirmed. Retry the same request.'});}finally{if(this.current(g))this.update({busy:false});}
 }
}
