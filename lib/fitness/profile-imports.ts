import {z} from 'zod';
import type {Database} from './repository';
import type {AuthSession} from './server-auth';

const profileSchema=z.object({
 nutrition_target:z.object({revision:z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/),calories:z.number().min(1000).max(20000),protein:z.number().min(1).max(2000),carbs:z.number().min(1).max(2000),fat:z.number().min(1).max(2000),fiber:z.number().min(1).max(2000)}).optional(),
 age:z.number().int().min(1).max(120).optional(),
 sex:z.enum(['female','male','other']).optional(),
 height_cm:z.number().min(50).max(250).optional(),
 nationality:z.string().trim().max(100).optional(),
 goal:z.string().trim().max(500).optional(),
 goal_weight_kg:z.number().min(20).max(500).optional(),
 current_weight_kg:z.number().min(20).max(500).optional(),
 workouts_per_week:z.number().int().min(1).max(14).optional(),
 recorded_on:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v).optional(),
});
export type FitnessProfile=z.infer<typeof profileSchema>;
export type Account={id:string;email:string;name?:string;profile?:FitnessProfile|null};
export function accountProfile(user:NonNullable<AuthSession['user']>):Account{
 const metadata=z.object({full_name:z.string().trim().max(100).optional(),fitness_profile:z.unknown().optional()}).safeParse(user.metadata);
 const profile=profileSchema.safeParse(metadata.success?metadata.data.fitness_profile:null);
 return {id:user.id,email:user.email,...(metadata.success?{name:metadata.data.full_name}:{}),profile:profile.success?profile.data:null};
}
// Metadata provides personal preferences only. The verified auth user ID owns every write.
// A receipt makes this an initial import: later dashboard edits and deletions are preserved.
export async function syncProfileImport(db:Database,user:NonNullable<AuthSession['user']>){
 const profile=accountProfile(user).profile;
 if(!profile||!Object.keys(profile).length)return false;
 const owner=user.id,id='account-fitness-profile-v1';
 const target=profile.nutrition_target;
 if(target){
  const receipt='nutrition-'+target.revision;
  await db.batch([
   db.prepare('UPDATE nutrition_targets SET calories=?,protein=?,carbs=?,fat=?,fiber=? WHERE owner_id=? AND NOT EXISTS (SELECT 1 FROM profile_import_receipts WHERE owner_id=? AND id=?)').bind(target.calories,target.protein,target.carbs,target.fat,target.fiber,owner,owner,receipt),
   db.prepare('INSERT OR IGNORE INTO profile_import_receipts(owner_id,id) VALUES(?,?)').bind(owner,receipt)
  ]);
 }

 if(await db.prepare('SELECT id FROM profile_import_receipts WHERE owner_id=? AND id=?').bind(owner,id).first())return false;
 const guard='NOT EXISTS (SELECT 1 FROM profile_import_receipts WHERE owner_id=? AND id=?)';
 const statements:any[]=[];
 if(profile.goal_weight_kg!==undefined||profile.workouts_per_week!==undefined)statements.push(db.prepare(`UPDATE nutrition_targets SET weight=COALESCE(?,weight),weekly_workouts=COALESCE(?,weekly_workouts) WHERE owner_id=? AND ${guard}`).bind(profile.goal_weight_kg??null,profile.workouts_per_week??null,owner,owner,id));
 // Undated weight metadata must not become a fabricated measurement.
 if(profile.current_weight_kg!==undefined&&profile.recorded_on)statements.push(db.prepare(`INSERT OR IGNORE INTO measurements(owner_id,id,date,weight,notes) SELECT ?,?,?,?,? WHERE ${guard} AND NOT EXISTS (SELECT 1 FROM measurements WHERE owner_id=? AND date=?)`).bind(owner,'account-profile-weight',profile.recorded_on,profile.current_weight_kg,'Starting weight supplied in your fitness profile.',owner,id,owner,profile.recorded_on));
 statements.push(db.prepare('INSERT OR IGNORE INTO profile_import_receipts(owner_id,id) VALUES(?,?)').bind(owner,id));
 await db.batch(statements);return true;
}
