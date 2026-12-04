import type {AcademicTask,StudyEvent,StudySession} from './academics';
export type Muscle = 'Chest'|'Back'|'Shoulders'|'Biceps'|'Triceps'|'Quads'|'Hamstrings'|'Glutes'|'Calves'|'Core';
export type Exercise = { id:string; name:string; muscle:Muscle; equipment:string; notes:string };
export type PlanExercise = { id:string; exerciseId:string; sets:number; reps:number; weight:number; rest:number; notes:string; rpe:number|null; rir:number|null };
export type Routine = { id:string; name:string; description:string; exercises:PlanExercise[]; days:number[]; cardioIncline?:number|null; cardioSpeed?:number|null; cardioMinutes?:number };
export type SetRecord = { id:string; weight:number; reps:number; rpe:number|null; rir:number|null; completed:boolean };
export type WorkoutExercise = { id:string; exerciseId:string; rest:number; notes:string; sets:SetRecord[] };
export type Workout = { id:string; templateId:string|null; name:string; date:string; startedAt:number; finishedAt:number|null; status:'active'|'completed'; revision:number; cardioMinutes?:number; cardioCompleted?:boolean; exercises:WorkoutExercise[] };
export type Measurement = { id:string; date:string; weight:number|null; bodyFat:number|null; waist:number|null; chest:number|null; arms:number|null; thighs:number|null; hips:number|null; notes:string };
export const MICRONUTRIENTS = [
 {key:'calcium',label:'Calcium',unit:'mg'},{key:'iron',label:'Iron',unit:'mg'},
 {key:'magnesium',label:'Magnesium',unit:'mg'},{key:'potassium',label:'Potassium',unit:'mg'},
 {key:'zinc',label:'Zinc',unit:'mg'},{key:'vitaminA',label:'Vitamin A',unit:'µg'},
 {key:'vitaminC',label:'Vitamin C',unit:'mg'},{key:'vitaminD',label:'Vitamin D',unit:'µg'},
 {key:'vitaminB12',label:'Vitamin B12',unit:'µg'},{key:'folate',label:'Folate',unit:'µg'},
] as const;
export type MicronutrientKey = typeof MICRONUTRIENTS[number]['key'];
export type Micronutrients = Partial<Record<MicronutrientKey,number|null>>;
export const DEFAULT_QUOTE = 'Small steps, repeated daily, become lasting progress.';
export type Nutrients = { calories:number; protein:number; carbs:number; fat:number; fiber:number; sugar:number|null; sodium:number|null; micronutrients?:Micronutrients };
export type Confidence = 'Verified'|'Estimated'|'User defined';
export type Food = Nutrients & { id:string; name:string; brand:string; unit:'g'|'ml'; servingSize:number; source:string; confidence:Confidence };
export type MealType = 'Breakfast'|'Lunch'|'Dinner'|'Snacks';
export type MealEntry = Nutrients & { quantityDescription?:string; fiberUnknown?:boolean; id:string; date:string; meal:MealType; foodId:string|null; recipeId:string|null; name:string; brand:string; quantity:number; unit:'g'|'ml'|'portion'; source:string; confidence:Confidence };
export type RecipeIngredient = { id:string; foodId:string; quantity:number };
export type Recipe = { id:string; name:string; portions:number; ingredients:RecipeIngredient[]; notes:string };
export type WeightPaceGuide = { startDate:string; kgPerWeek:number };
export type Targets = { weightPaceGuide?:WeightPaceGuide|null; homeWidgets?:string; theme?:'dark'|'light'|'system'; calories:number; protein:number; carbs:number; fat:number; fiber:number; weight:number|null; weeklyWorkouts:number; timezone:string; quote?:string };
export type HabitId = `custom-${string}`|'pushups'|'pullups'|'supplements_am'|'supplements_pm'|'healthy_eating'|'steps'|'prayer_am'|'prayer_pm';
export type HabitLog = { id:string; date:string; habitId:HabitId; value:number };
export type Todo = { id:string; text:string; completed:boolean; createdAt:number };
export type HabitDefinition = { id:HabitId; label:string; period:'Morning'|'Daytime'|'Evening'; target:number; unit:string; startDate?:string };
export const HABITS:HabitDefinition[] = [
 {id:'prayer_am',label:'Morning prayer',period:'Morning',target:1,unit:'done'},
 {id:'pushups',label:'5 push-ups',period:'Morning',target:5,unit:'reps'},
 {id:'pullups',label:'5 pull-ups',period:'Morning',target:5,unit:'reps'},
 {id:'supplements_am',label:'Morning supplements',period:'Morning',target:1,unit:'done'},
 {id:'healthy_eating',label:'Eat healthy',period:'Daytime',target:1,unit:'done'},
 {id:'steps',label:'10,000 steps',period:'Daytime',target:10000,unit:'steps'},
 {id:'supplements_pm',label:'Evening supplements',period:'Evening',target:1,unit:'done'},
 {id:'prayer_pm',label:'Night prayer',period:'Evening',target:1,unit:'done'},
];
export type CardioSession = {id:string;date:string;minutes:number;speed:number|null;incline:number|null;distance:number|null;calories:number|null};
export type FitnessState = { customHabits:HabitDefinition[]; cardioSessions:CardioSession[]; academicTasks:AcademicTask[]; studyEvents:StudyEvent[]; studySessions:StudySession[]; exercises:Exercise[]; routines:Routine[]; workouts:Workout[]; measurements:Measurement[]; foods:Food[]; entries:MealEntry[]; recipes:Recipe[]; habitLogs:HabitLog[]; todos:Todo[]; targets:Targets };
export const defaultTargets:Targets = { calories:2200,protein:150,carbs:250,fat:65,fiber:30,weight:null,weeklyWorkouts:4,timezone:'Europe/Rome',quote:DEFAULT_QUOTE };
export const zeroNutrients = ():Nutrients => ({calories:0,protein:0,carbs:0,fat:0,fiber:0,sugar:0,sodium:0});
export const uid = () => {
 if(typeof crypto.randomUUID==='function')return crypto.randomUUID();
 const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
 const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
};
export const round = (n:number,d=1) => Math.round((n+Number.EPSILON)*10**d)/10**d;
export function dayKey(date=new Date(),tz='Europe/Rome') { return new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(date); }
export function shiftDay(day:string,n:number) {const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
export const habitLogId = (date:string,habitId:HabitId) => `${date}_${habitId}`;
export function habitProgress(logs:HabitLog[],date:string,custom:HabitDefinition[]=[]) {
 const definitions=HABITS.concat(custom.filter(h=>!h.startDate||h.startDate<=date));
 const dayLogs=new Map(logs.filter(log=>log.date===date).map(log=>[log.habitId,log.value]));
 const completed=definitions.filter(habit=>(dayLogs.get(habit.id)??0)>=habit.target).length;
 return {completed,logged:definitions.filter(h=>dayLogs.has(h.id)).length,total:definitions.length,percent:Math.round(completed/definitions.length*100)};
}
export function habitSeries(logs:HabitLog[],habitId:HabitId,endDate:string,days:number,custom:HabitDefinition[]=[]) {
 const definition=HABITS.concat(custom).find(habit=>habit.id===habitId);
 const target=definition?.target??1;
 const values=new Map(logs.filter(log=>log.habitId===habitId).map(log=>[log.date,log.value]));
 return Array.from({length:days},(_,index)=>{const date=shiftDay(endDate,index-days+1);const active=!!definition&&(!definition.startDate||date>=definition.startDate);const value=active?(values.get(date)??null):null;return {date,value,target,active,completed:value===null?null:value>=target};});
}
export function habitStreak(logs:HabitLog[],habitId:HabitId,today:string,custom:HabitDefinition[]=[]) {
 const definition=HABITS.concat(custom).find(habit=>habit.id===habitId);
 const target=definition?.target??1;
 if(!definition)return 0;
 const completed=new Set(logs.filter(log=>log.habitId===habitId&&log.value>=target&&(!definition.startDate||log.date>=definition.startDate)).map(log=>log.date));
 let date=completed.has(today)?today:shiftDay(today,-1);let count=0;
 while(completed.has(date)){count++;date=shiftDay(date,-1);}return count;
}
export function monday(day:string) {return shiftDay(day,-((new Date(day+'T12:00:00Z').getUTCDay()+6)%7));}
export function sumNutrients(items:Nutrients[]):Nutrients {const sum=zeroNutrients();for(const item of items)for(const k of ['calories','protein','carbs','fat','fiber','sugar','sodium'] as const) {if(sum[k]===null||item[k]===null) (sum as any)[k]=null; else (sum as any)[k]=(sum[k]??0)+(item[k]??0);}sum.micronutrients=Object.fromEntries(MICRONUTRIENTS.map(({key})=>[key,items.length&&items.every(i=>i.micronutrients?.[key]!=null)?items.reduce((n,i)=>n+i.micronutrients![key]!,0):null]));return sum;}
export function scaleNutrients(food:Nutrients,factor:number):Nutrients {return {...Object.fromEntries(['calories','protein','carbs','fat','fiber','sugar','sodium'].map(k=>[k,(food as any)[k]===null?null:(food as any)[k]*factor])),micronutrients:Object.fromEntries(MICRONUTRIENTS.map(({key})=>[key,food.micronutrients?.[key]==null?null:food.micronutrients[key]!*factor]))} as Nutrients;}
export function recipeNutrients(recipe:Recipe,foods:Food[]) {return sumNutrients(recipe.ingredients.map(i=>{const f=foods.find(f=>f.id===i.foodId);return f?scaleNutrients(f,i.quantity/100):zeroNutrients();}));}
export function recipeConfidence(recipe:Recipe,foods:Food[]):Confidence {const statuses=recipe.ingredients.map(i=>foods.find(f=>f.id===i.foodId)?.confidence);return statuses.every(s=>s==='Verified')?'Verified':statuses.some(s=>s==='Estimated')?'Estimated':'User defined';}
/** Strict server-side snapshot calculation; the permissive display helper is not a save validator. */
export function recipeLogSnapshot(v:Pick<MealEntry,'id'|'date'|'meal'|'foodId'|'recipeId'|'quantity'>,recipe:Recipe,foods:Food[]):MealEntry {
 const inRange=(n:number,min:number,max:number)=>Number.isFinite(n)&&n>=min&&n<=max;
 if(!inRange(v.quantity,.1,10000))throw new Error('Invalid log quantity.');
 if(v.foodId||v.recipeId!==recipe.id)throw new Error('Select a saved food or recipe.');
 if(!inRange(recipe.portions,.1,100))throw new Error('Recipe has invalid portions. Correct the recipe before logging it.');
 if(!Array.isArray(recipe.ingredients)||!recipe.ingredients.length||recipe.ingredients.length>100||new Set(recipe.ingredients.map(i=>i.id)).size!==recipe.ingredients.length||recipe.ingredients.some(i=>!inRange(i.quantity,.1,10000)))throw new Error('Recipe has invalid ingredients or quantities. Correct the recipe before logging it.');
 if(recipe.ingredients.some(i=>!foods.some(f=>f.id===i.foodId)))throw new Error('Recipe contains a missing ingredient food. Correct the recipe before logging it.');
 const totals=scaleNutrients(recipeNutrients(recipe,foods),v.quantity/recipe.portions);
 if(Object.entries(totals).some(([k,n])=>k!=='micronutrients'&&n!==null&&(typeof n!=='number'||!Number.isFinite(n)||n<0))||Object.values(totals.micronutrients??{}).some(n=>n!==null&&(!Number.isFinite(n)||n<0)))throw new Error('Recipe nutrients are invalid. Correct the ingredient food profiles before logging it.');
 return {...v,...totals,name:recipe.name,brand:'Recipe',unit:'portion',source:'Calculated from saved recipe ingredient profiles',confidence:recipeConfidence(recipe,foods)};
}
export function workoutVolume(w:Workout) {return w.exercises.reduce((a,e)=>a+e.sets.filter(s=>s.completed).reduce((n,s)=>n+s.weight*s.reps,0),0);}
export function completeSets(w:Workout) {return w.exercises.reduce((n,e)=>n+e.sets.filter(s=>s.completed).length,0);}
export function estimated1RM(s:Pick<SetRecord,'weight'|'reps'>) {return s.reps===1?s.weight:s.reps>0&&s.reps<=12?s.weight*(1+s.reps/30):0;}
export function previousExercise(state:FitnessState,exerciseId:string,excludeId?:string) {const found=[...state.workouts].filter(w=>w.status==='completed'&&w.id!==excludeId).sort((a,b)=>b.startedAt-a.startedAt).flatMap(w=>w.exercises).find(e=>e.exerciseId===exerciseId&&e.sets.some(s=>s.completed));return found?{...found,sets:found.sets.filter(s=>s.completed)}:undefined;}
export function strengthSeries(state:FitnessState,exerciseId:string) {return state.workouts.filter(w=>w.status==='completed').sort((a,b)=>a.startedAt-b.startedAt).flatMap(w=>{const sets=w.exercises.filter(e=>e.exerciseId===exerciseId).flatMap(e=>e.sets).filter(s=>s.completed);return sets.length?[{date:w.date,weight:Math.max(...sets.map(s=>s.weight)),e1rm:Math.max(...sets.map(estimated1RM)),volume:sets.reduce((n,s)=>n+s.weight*s.reps,0)}]:[];});}
export function personalRecords(state:FitnessState,exerciseId:string) {const sets=state.workouts.filter(w=>w.status==='completed').flatMap(w=>w.exercises.filter(e=>e.exerciseId===exerciseId).flatMap(e=>e.sets.filter(s=>s.completed).map(s=>({...s,date:w.date}))));const best=(fn:(s:SetRecord)=>number)=>sets.reduce<(SetRecord&{date:string})|null>((a,s)=>!a||fn(s)>fn(a)?s:a,null);const series=strengthSeries(state,exerciseId);return {weight:best(s=>s.weight),e1rm:best(estimated1RM),volume:Math.max(0,...series.map(s=>s.volume)),repsByWeight:Object.fromEntries([...new Set(sets.map(s=>s.weight))].map(weight=>[weight,Math.max(...sets.filter(s=>s.weight===weight).map(s=>s.reps))]))};}
export function weeklyStreak(workouts:Workout[],today:string) {const completed=new Set(workouts.filter(w=>w.status==='completed').map(w=>monday(w.date)));let week=monday(today);if(!completed.has(week))week=shiftDay(week,-7);let count=0;while(completed.has(week)){count++;week=shiftDay(week,-7);}return count;}
export const formatNumber=(v:number,d=0)=>new Intl.NumberFormat('en-GB',{maximumFractionDigits:d}).format(v);
export const shortDate=(v:string)=>new Date(v+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short'});
