import type {PlanExercise,Routine,Workout} from './model';

/** Return a new plan without changing exercise identity or a saved session. */
export function movePlanExercise(exercises:PlanExercise[],id:string,offset:-1|1):PlanExercise[]{
 const index=exercises.findIndex(e=>e.id===id),destination=index+offset;
 if(index<0||destination<0||destination>=exercises.length)return exercises;
 const result=exercises.slice();[result[index],result[destination]]=[result[destination],result[index]];return result;
}
export function workoutPlanGoal(workouts:Pick<Workout,'date'|'status'>[],weekStart:string,today:string,target:number){
 const completed=workouts.filter(w=>w.status==='completed'&&w.date>=weekStart&&w.date<=today).length;
 return {completed,target,percent:target>0?Math.round(Math.min(1,completed/target)*100):0};
}
export function routinePlanHash(id:string){return `training-tools?routine=${encodeURIComponent(id)}`;}
export function routineIdFromHash(hash:string){const [route,query]=hash.replace(/^#/,'').split('?');return route==='training-tools'?new URLSearchParams(query).get('routine'):null;}
export function routineDraftError(routine:Routine,exerciseIds:readonly string[]){
 if(!routine.name.trim())return 'Enter a workout name.';
 if(!routine.exercises.length||routine.exercises.length>30)return 'Add between 1 and 30 exercises.';
 if(routine.exercises.some(e=>!exerciseIds.includes(e.exerciseId)))return 'Replace unavailable exercises before saving.';
 return null;
}
