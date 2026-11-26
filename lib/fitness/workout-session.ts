import type {Workout,SetRecord} from './model';
import {parseNumeric} from './numeric';
import {workoutSchema,sameWorkout} from './validation';
export {sameWorkout} from './validation';

export type SetField='weight'|'reps'|'rpe'|'rir';
export type SaveWorkoutResult={value?:Workout;error?:string;status?:number;busy?:boolean};
export type WorkoutJournal={version:1;workout:Workout;raw:Record<string,string>;restEnd:number|null;dirty:boolean;pending:Workout|null};
export const fieldKey=(id:string,field:SetField)=>`${id}:${field}`;
export const setRules=(field:SetField)=>({min:field==='reps'?1:0,max:field==='rpe'||field==='rir'?10:1000,integer:field==='reps',optional:field==='rpe'||field==='rir'});
export function readJournal(text:string|null):WorkoutJournal|null{
  try{const v=JSON.parse(text||'null');if(v?.version!==1||!workoutSchema.safeParse(v.workout).success||!v.raw||Array.isArray(v.raw)||Object.values(v.raw).some(t=>typeof t!=='string'||t.length>100)||typeof v.dirty!=='boolean'||(v.restEnd!==null&&!Number.isFinite(v.restEnd))||(v.pending!==null&&(!workoutSchema.safeParse(v.pending).success||v.pending.id!==v.workout.id||v.pending.revision!==v.workout.revision)))return null;return v;}catch{return null;}
}

/** Serial, durable outbox. The in-flight snapshot is retained until acknowledged,
 * so retrying a lost response cannot overwrite newer keystrokes or duplicate a session. */
export class WorkoutSession {
  value:WorkoutJournal|null=null;
  saving=false;
  error='';
  conflict=false;
  storageError=false;
  private running:Promise<boolean>|null=null;
  constructor(private persist:(v:WorkoutJournal|null)=>void,private transport:(w:Workout)=>Promise<SaveWorkoutResult>,private notify:()=>void){}
  private emit(){try{this.persist(this.value);this.storageError=false;}catch{this.storageError=true;}this.notify();}
  restore(value:WorkoutJournal){this.value=value;this.notify();}
  open(w:Workout){this.value={version:1,workout:structuredClone(w),raw:{},restEnd:null,dirty:false,pending:null};this.error='';this.conflict=false;this.emit();}
  /** Journal a new revision-zero workout before the first network request. */
  begin(w:Workout){if(this.value&&(this.value.workout.status==='active'||this.value.dirty||this.value.pending))return this.value.workout;this.value={version:1,workout:structuredClone(w),raw:{},restEnd:null,dirty:true,pending:null};this.error='';this.conflict=false;this.emit();return this.value.workout;}
  text(set:SetRecord,field:SetField){return this.value?.raw[fieldKey(set.id,field)]??(set[field]===null?'':String(set[field]));}
  invalid(){return this.value?.workout.exercises.some(e=>e.sets.some(s=>(['weight','reps','rpe','rir'] as SetField[]).some(f=>!!parseNumeric(this.text(s,f),setRules(f)).error)))??false;}
  edit(setId:string,field:SetField,text:string){
    if(!this.value||this.value.workout.status!=='active'||this.conflict)return;
    this.value.raw[fieldKey(setId,field)]=text;
    const parsed=parseNumeric(text,setRules(field));
    if(!parsed.error)this.value.workout={...this.value.workout,exercises:this.value.workout.exercises.map(e=>({...e,sets:e.sets.map(s=>s.id===setId?{...s,[field]:parsed.value}:s)}))};
    this.value.dirty=true;this.error='';this.emit();
  }
  change(update:(w:Workout)=>Workout){if(!this.value||this.value.workout.status!=='active'||this.conflict)return;this.value.workout=update(this.value.workout);this.value.dirty=true;this.error='';this.emit();}
  rest(end:number|null){if(!this.value)return;this.value.restEnd=end;this.emit();}
  clear(){this.value=null;this.error='';this.conflict=false;this.emit();}
  markConflict(message='This workout changed elsewhere. Your device copy is kept. Review the saved version before continuing.'){this.conflict=true;this.error=message;this.notify();}
  reconcile(remote:Workout|undefined){
    if(!this.value||this.saving)return;
    if(!remote&&this.value.workout.revision===0&&(this.value.dirty||this.value.pending))return;
    if(!remote){this.markConflict('This workout is no longer in your account. Your device copy is kept.');return;}
    if(remote.revision===this.value.workout.revision)return;
    if(this.value.pending&&sameWorkout(remote,this.value.pending)){
      const newer:boolean=!sameWorkout(this.value.workout,this.value.pending);
      this.value={...this.value,workout:{...this.value.workout,revision:remote.revision},pending:null,dirty:newer};this.emit();
    }else if(!this.value.dirty&&!this.value.pending){this.value={...this.value,workout:structuredClone(remote),raw:{}};this.emit();}
    else this.markConflict();
  }
  flush():Promise<boolean>{
    if(this.running)return this.running;
    this.running=this.drain().finally(()=>{this.running=null;});return this.running;
  }
  private async drain(){
    if(!this.value||this.conflict||this.invalid())return false;
    if(!this.value.dirty&&!this.value.pending)return true;
    this.saving=true;this.notify();
    try{
      while(this.value&&(this.value.dirty||this.value.pending)){
        if(this.invalid()||this.conflict)return false;
        const sent:Workout=this.value.pending??structuredClone(this.value.workout);
        this.value.pending=sent;this.emit();
        let result:SaveWorkoutResult;
        try{result=await this.transport(sent);}catch{result={error:'Connection lost. Your edits are kept on this device.'};}
        if(!result.value){this.error=result.error||(result.busy?'Waiting for another update…':'Could not save. Your edits are kept on this device.');this.conflict=result.status===409;return false;}
        // An account switch/discard must not resurrect an old draft.
        if(!this.value||this.value.workout.id!==sent.id)return false;
        const newer:boolean=!sameWorkout(this.value.workout,sent);
        this.value={...this.value,workout:{...this.value.workout,revision:result.value.revision},pending:null,dirty:newer};
        this.error='';this.emit();
      }
      return true;
    }finally{this.saving=false;this.notify();}
  }
  async finish(){
    if(!this.value||this.invalid()||this.conflict)return null;
    if(!this.value.workout.exercises.some(e=>e.sets.some(s=>s.completed)))return null;
    // Fix the finish timestamp before sending. Repeated taps reuse this snapshot.
    if(this.value.workout.status==='active'){
      this.value.workout={...this.value.workout,status:'completed',finishedAt:Date.now()};this.value.restEnd=null;this.value.dirty=true;this.emit();
    }
    return await this.flush()?this.value?.workout??null:null;
  }
}
