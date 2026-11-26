/** Existing reads prefer Supabase when IDs occur in both storage systems. */
export const isNutritionUuid=(id:unknown):id is string=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
export function nutritionWriteTarget(legacy:boolean,remote:boolean,action:'save'|'delete'):'d1'|'supabase'|'duplicate-conflict'{
 if(legacy&&remote&&action==='delete')return 'duplicate-conflict';
 return legacy&&!remote?'d1':'supabase';
}
