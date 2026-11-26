import type {Exercise, Workout} from './model';

/** Count only completed sets in completed sessions within the inclusive date window. */
export function muscleSetCounts(workouts: readonly Workout[], exercises: readonly Exercise[], start: string, end: string): Record<string, number> {
 const muscles = new Map(exercises.map(e => [e.id, e.muscle]));
 const counts: Record<string, number> = {};
 for (const workout of workouts) {
  if (workout.status !== 'completed' || workout.date < start || workout.date > end) continue;
  for (const exercise of workout.exercises) {
   const count = exercise.sets.filter(s => s.completed).length;
   if (!count) continue;
   const muscle = muscles.get(exercise.exerciseId) ?? 'Other';
   counts[muscle] = (counts[muscle] ?? 0) + count;
  }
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
