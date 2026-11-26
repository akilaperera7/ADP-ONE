import {z} from 'zod';
import {authConfig,AuthSession} from './server-auth';
import {AppError,Database} from './repository';
import {exerciseSchema,routineSchema} from './validation';

const planSchema=z.object({exercises:z.array(exerciseSchema).max(100),routines:z.array(routineSchema).min(1).max(20)});
export async function importTrainingPlan(db:Database,owner:string,id:string,input:unknown){
 z.string().uuid().parse(id);
 if(await db.prepare('SELECT id FROM training_import_receipts WHERE owner_id=? AND id=?').bind(owner,id).first())return false;
 const plan=planSchema.parse(input);
 const ids=new Set(plan.exercises.map(e=>e.id));
 if(plan.routines.some(r=>r.exercises.some(e=>!ids.has(e.exerciseId))))throw new AppError('Workout plan references a missing exercise.');
 const statements:any[]=[];
 const insert=(table:string,values:Record<string,unknown>)=>{
  const keys=Object.keys(values);statements.push(db.prepare(`INSERT OR IGNORE INTO ${table} (${keys.join(',')}) SELECT ${keys.map(()=>'?').join(',')} WHERE NOT EXISTS (SELECT 1 FROM training_import_receipts WHERE owner_id=? AND id=?)`).bind(...Object.values(values),owner,id));
 };
 for(const e of plan.exercises)insert('exercises',{owner_id:owner,...e});
 for(const r of plan.routines){
  insert('routines',{owner_id:owner,id:r.id,name:r.name,description:r.description,cardio_minutes:r.cardioMinutes});
  for(const day of r.days)insert('routine_days',{owner_id:owner,routine_id:r.id,day});
  r.exercises.forEach((e,position)=>insert('routine_exercises',{owner_id:owner,id:e.id,routine_id:r.id,exercise_id:e.exerciseId,position,sets:e.sets,reps:e.reps,weight:e.weight,rest:e.rest,notes:e.notes,rpe:e.rpe,rir:e.rir}));
 }
 statements.push(db.prepare('INSERT OR IGNORE INTO training_import_receipts(owner_id,id) VALUES(?,?)').bind(owner,id));
 await db.batch(statements);return true;
}

export async function syncTrainingImports(db:Database,auth:AuthSession){
 const config=authConfig();if(!config||!auth.user||!auth.accessToken)throw new AppError('Sign in to load your training plan.',401);
 const query=new URLSearchParams({select:'id,payload',user_id:'eq.'+auth.user.id,order:'created_at.asc,id.asc'});
 const response=await fetch(config.url+'/rest/v1/training_plan_imports?'+query,{headers:{apikey:config.key,Authorization:'Bearer '+auth.accessToken},signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw new AppError('Could not sync your training plan. Please retry.',503);
 const rows=await response.json() as {id:string;payload:unknown}[];
 for(const row of rows)await importTrainingPlan(db,auth.user.id,row.id,row.payload);
}
