import {getTableColumns,getTableName} from 'drizzle-orm';
import * as schema from '../../db/schema';
import {AppError} from './repository';

// Parent tables precede dependent rows. Delivery endpoints, credentials and
// in-flight push jobs belong to the device/provider, outside a record restore.
const entities=[
  schema.exercises,schema.foods,schema.routines,schema.routineDays,schema.routineExercises,
  schema.workouts,schema.workoutExercises,schema.workoutSets,schema.recipes,schema.recipeIngredients,
  schema.mealEntries,schema.measurements,schema.nutritionTargets,schema.habitLogs,schema.todos,
  schema.academicTasks,schema.studyEvents,schema.studySessions,schema.customHabits,schema.customHabitLogs,
  schema.projectDocuments,schema.hydrationEntries,schema.financeDocuments,schema.courseDocuments,schema.cardioSessions,
  schema.profileImportReceipts,schema.calendarImportReceipts,schema.trainingImportReceipts,
  schema.reminderPreferences,schema.reminderReceipts
];
const tables=entities.map(entity=>({
  name:getTableName(entity),
  columns:Object.values(getTableColumns(entity)).map(column=>column.name).filter(name=>name!=='owner_id')
}));
const quote=(name:string)=>'"'+name+'"';
const sqlJson=tables.map(({name,columns})=>{
  const fields=columns.map(c=>"'"+c+"',"+quote(c)).join(',');
  return "'"+name+"',(SELECT json_group_array(json_object("+fields+")) FROM "+quote(name)+" WHERE owner_id=?1)";
}).join(',');
const snapshot="INSERT INTO recovery_snapshots(owner_id,id,kind,created_at,payload) SELECT ?1,?2,?3,?4,json_object("+sqlJson+")";
const prune=(db:D1Database,owner:string)=>db.prepare('DELETE FROM recovery_snapshots WHERE owner_id=?1 AND id NOT IN (SELECT id FROM recovery_snapshots WHERE owner_id=?1 ORDER BY created_at DESC,id DESC LIMIT 10)').bind(owner);
export async function recoveryList(db:D1Database,owner:string){
  const [snapshots,settings]=await db.batch([
    db.prepare('SELECT id,kind,created_at AS createdAt FROM recovery_snapshots WHERE owner_id=? ORDER BY created_at DESC,id DESC').bind(owner),
    db.prepare('SELECT automatic FROM recovery_settings WHERE owner_id=?').bind(owner)
  ]);
  return {snapshots:snapshots.results,automatic:(settings.results[0] as {automatic?:number}|undefined)?.automatic===1};
}
export async function takeSnapshot(db:D1Database,owner:string,automatic=false){
  const now=Date.now(),id=automatic?'day-'+new Date(now).toISOString().slice(0,10):crypto.randomUUID();
  const condition=automatic?" WHERE EXISTS(SELECT 1 FROM recovery_settings WHERE owner_id=?1 AND automatic=1) AND NOT EXISTS(SELECT 1 FROM recovery_snapshots WHERE owner_id=?1 AND id=?2)":"";
  await db.batch([db.prepare(snapshot+condition).bind(owner,id,automatic?'daily':'manual',now),prune(db,owner)]);
}
export async function restoreSnapshot(db:D1Database,owner:string,id:string){
  const source='(SELECT payload FROM recovery_snapshots WHERE owner_id=?1 AND id=?2)';
  const undo=crypto.randomUUID(),at=Date.now();
  // Every mutation is conditional on the source still existing. The undo point
  // captures the exact database state at the start of this atomic D1 batch.
  const statements=[db.prepare(snapshot+' WHERE EXISTS(SELECT 1 FROM recovery_snapshots WHERE owner_id=?1 AND id=?5)').bind(owner,undo,'before restore',at,id)];
  for(const {name} of [...tables].reverse()){
    statements.push(db.prepare('DELETE FROM '+quote(name)+' WHERE owner_id=?1 AND '+source+" IS NOT NULL AND json_type("+source+", '$."+name+"')='array'").bind(owner,id));
  }
  for(const {name,columns} of tables){
    const jsonPath="'$."+name+"'";
    const versioned=['finance_documents','course_documents','workouts','project_documents'].includes(name);
    const key=name==='course_documents'?'subject':['workouts','project_documents'].includes(name)?'id':null;
    const prev='(SELECT MAX(json_extract(old.value,\'$.revision\')) FROM json_each((SELECT payload FROM recovery_snapshots WHERE owner_id=?1 AND id=?3),'+jsonPath+') old'+(key?' WHERE json_extract(old.value,\'$.'+key+'\')=json_extract(item.value,\'$.'+key+'\')':'')+')';
    const rev="(MAX(json_extract(item.value,'$.revision'),COALESCE("+prev+",0))+1)";
    const values=columns.map(c=>{
      if(versioned&&c==='revision')return rev;
      if(versioned&&c==='value')return "json_set(json_extract(item.value,'$.value'),'$.revision',"+rev+")";
      if(name==='workouts'&&c==='update_token')return 'lower(hex(randomblob(16)))';
      return "json_extract(item.value,'$."+c+"')";
    });
    const query='INSERT INTO '+quote(name)+' (owner_id,'+columns.map(quote).join(',')+') SELECT ?1,'+values.join(',')+' FROM json_each('+source+','+jsonPath+') item';
    statements.push(db.prepare(query).bind(owner,id,...(versioned?[undo]:[])));
  }
  statements.push(prune(db,owner));
  const [savedUndo]=await db.batch(statements);
  if(!savedUndo.meta.changes)throw new AppError('Recovery point is unavailable.',404);
}
