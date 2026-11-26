import type {Food,Recipe,MealEntry} from './model';
export function matchesNutritionSearch(fields:readonly string[],query:string):boolean {
 const normalize=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const haystack=normalize(fields.join(' '));
 return normalize(query).trim().split(/\s+/).every(token=>haystack.includes(token));
}
export function recipeDraftError(recipe:Recipe,foods:readonly Food[]):string|null {
 if(!recipe.name.trim())return 'Enter a recipe name.';
 if(!Number.isFinite(recipe.portions)||recipe.portions<.1||recipe.portions>100)return 'Enter between 0.1 and 100 portions.';
 if(!recipe.ingredients.length)return 'Add at least one ingredient.';
 const ids=new Set(foods.map(f=>f.id));
 if(recipe.ingredients.some(i=>!ids.has(i.foodId)))return 'Replace unavailable ingredients before saving.';
 if(recipe.ingredients.some(i=>!Number.isFinite(i.quantity)||i.quantity<.1||i.quantity>10000))return 'Enter a valid amount for every ingredient.';
 return null;
}

/** A new recipe log must never silently omit missing ingredients. Existing diary snapshots remain editable. */
export function logDraftError(quantity:number|null,existing:boolean,food:Food|undefined,recipe:Recipe|undefined,foods:readonly Food[]):string|null {
 if(quantity===null||!Number.isFinite(quantity)||quantity<.1||quantity>10000)return 'Enter an amount between 0.1 and 10,000.';
 if(existing)return null;
 if(food)return null;
 if(recipe)return recipeDraftError(recipe,foods);
 return 'Choose a saved food or recipe.';
}

/** Synchronous lock: React state alone cannot prevent two clicks in the same render. */
export class NutritionSaveGate {
 private active=false;
 get pending(){return this.active;}
 async run(save:()=>Promise<boolean>):Promise<'saved'|'failed'|'busy'>{
  if(this.active)return 'busy';
  this.active=true;
  try{return await save()?'saved':'failed';}catch{return 'failed';}finally{this.active=false;}
 }
}

/** Retain the exact first attempted diary write until acknowledged or explicitly discarded.
 * This is a dialog-scoped request snapshot, not a second nutrition datastore. */
export class NutritionEntryAttempt {
 private record:MealEntry|null=null;
 get pending(){return this.record!==null;}
 capture(record:MealEntry):MealEntry{
  if(!this.record)this.record=structuredClone(record);
  return structuredClone(this.record);
 }
 clear(){this.record=null;}
}
