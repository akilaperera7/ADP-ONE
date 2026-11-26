import type {Workout} from './model';
/** Completed history only; never mutate stored records or match routines by name. */
export function filterWorkoutHistory(workouts:readonly Workout[],query:string,routineId:string):Workout[]{
 const term=query.trim().toLocaleLowerCase();
 return workouts.filter(w=>w.status==='completed'&&(!routineId||w.templateId===routineId)&&(!term||w.name.toLocaleLowerCase().includes(term))).sort((a,b)=>b.startedAt-a.startedAt||a.id.localeCompare(b.id));
}
