import type {FitnessState,Routine,Workout} from './model';
import {dayKey,previousExercise,uid} from './model';
import type {WorkoutJournal} from './workout-session';

/** Keep the existing storage namespace; never use a signed-in account's journal in preview. */
export function workoutJournalKey(ready:boolean,demo:boolean,accountId:string|undefined){
 return !ready?null:demo?'adp-workout-v2:preview':accountId?`adp-workout-v2:${accountId}`:null;
}
export function recoverableWorkout(journal:WorkoutJournal|null|undefined,workouts:readonly Workout[]){
 if(journal&&(journal.workout.status==='active'||journal.dirty||journal.pending))return journal.workout;
 return workouts.find(w=>w.status==='active');
}
export function createWorkoutDraft(data:FitnessState,routine:Routine,now=Date.now()):Workout{
 return {id:uid(),templateId:routine.id,name:routine.name,date:dayKey(new Date(now),data.targets.timezone),startedAt:now,finishedAt:null,status:'active',revision:0,cardioMinutes:routine.cardioMinutes??30,cardioCompleted:false,exercises:routine.exercises.map(e=>{
  const previous=previousExercise(data,e.exerciseId);
  return {id:uid(),exerciseId:e.exerciseId,rest:e.rest,notes:e.notes,sets:Array.from({length:e.sets},(_,i)=>({id:uid(),weight:previous?.sets[i]?.weight??e.weight,reps:previous?.sets[i]?.reps??e.reps,rpe:null,rir:null,completed:false}))};
 })};
}
