import type {Exercise, Workout} from './model';

export function completedWorkoutExercises(workouts: readonly Workout[], start: string, end: string) {
 return workouts.filter(workout=>workout.status==='completed'&&workout.date>=start&&workout.date<=end)
  .flatMap(workout=>workout.exercises.flatMap(exercise=>{
   const sets=exercise.sets.filter(set=>set.completed);
   return sets.length?[{workout,exercise,sets}]:[];
  }));
}

/** Count only completed sets in completed sessions within the inclusive date window. */
export function muscleSetCounts(workouts: readonly Workout[], exercises: readonly Exercise[], start: string, end: string): Record<string, number> {
 const muscles = new Map(exercises.map(e => [e.id, e.muscle]));
 const counts: Record<string, number> = {};
 for (const {exercise,sets} of completedWorkoutExercises(workouts,start,end)) {
  const muscle = muscles.get(exercise.exerciseId) ?? 'Other';
  counts[muscle] = (counts[muscle] ?? 0) + sets.length;
 }
 return counts;
}

/** New estimated 1RM highs per exercise, including first positive recorded high.
 * Include earlier sessions in the comparison baseline, never count future dates or ties. */
export function countProgressRecords(seriesByExercise: readonly (readonly {date:string;e1rm:number}[])[],start:string,end:string):number {
 let count=0;
 for(const points of seriesByExercise){let best=0;for(const point of points){if(point.date>end||!Number.isFinite(point.e1rm)||point.e1rm<=best)continue;best=point.e1rm;if(point.date>=start)count++;}}
 return count;
}
/** First-to-last percentage change. An empty/single-point series is not a trend. */
export function progressTrendPercent(values:readonly number[]):number|null {
 const valid=values.filter(v=>Number.isFinite(v)&&v>0);
 return valid.length<2?null:(valid.at(-1)!-valid[0])/valid[0]*100;
}

/** ADP has no assistance field. Restrict exact-rep comparisons to explicit free-weight equipment. */
export function exactRepLoads(workouts: readonly Workout[], exercise: Exercise|undefined, start:string, end:string) {
 if(!exercise||!/^barbells?$|^dumbbells?$|^kettlebells?$/i.test(exercise.equipment.trim())||
   /assist|band|body[ -]?weight|counterweight/i.test(exercise.name+' '+exercise.notes))return [];
 const rows=new Map<string,{date:string;time:number;reps:number;weight:number}>();
 for(const {workout,exercise:entry,sets} of completedWorkoutExercises(workouts,start,end)) {
  if(entry.exerciseId!==exercise.id||/assist|band|body[ -]?weight|counterweight/i.test(entry.notes))continue;
  for(const {reps,weight} of sets) {
   if(!Number.isInteger(reps)||reps<1||!Number.isFinite(weight)||weight<=0)continue;
   const key=JSON.stringify([workout.id,reps]);
   const previous=rows.get(key);
   if(!previous||weight>previous.weight)rows.set(key,{date:workout.date,time:workout.startedAt,reps,weight});
  }
 }
 return Array.from(rows.values()).sort((a,b)=>a.date.localeCompare(b.date)||a.time-b.time);
}
