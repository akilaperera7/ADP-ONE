import {MICRONUTRIENTS,scaleNutrients,recipeNutrients,zeroNutrients,type MealEntry,type Food,type Recipe} from './model';
import {recipeDraftError} from './nutrition-draft';
export function diaryEntryNutrients(existing:MealEntry|null,quantity:number|null,food:Food|undefined,recipe:Recipe|undefined,foods:Food[]){
 if(existing)return scaleNutrients(existing,(quantity??0)/existing.quantity);
 if(food)return scaleNutrients(food,(quantity??0)/100);
 if(recipe&&!recipeDraftError(recipe,foods))return scaleNutrients(recipeNutrients(recipe,foods),(quantity??0)/recipe.portions);
 return zeroNutrients();
}

/** Offer a repeat only when the saved food still reproduces the historical portion. */
export function recentSavedFoodPortions(entries:readonly MealEntry[], foods:readonly Food[], date:string) {
 const index=new Map(foods.map(food=>[food.id,food]));
 const recent=new Map<string,{food:Food;quantity:number}>();
 for(const entry of [...entries].filter(item=>item.date<=date).sort((a,b)=>b.date.localeCompare(a.date))) {
  const food=entry.foodId?index.get(entry.foodId):undefined;
  if(!food||entry.recipeId||entry.fiberUnknown||recent.has(food.id)||entry.unit!==food.unit||entry.name!==food.name||entry.brand!==food.brand||
     entry.source!==food.source||entry.confidence!==food.confidence||!Number.isFinite(entry.quantity)||entry.quantity<.1||entry.quantity>10000)continue;
  const expected=scaleNutrients(food,entry.quantity/100);
  const keys=['calories','protein','carbs','fat','fiber','sugar','sodium'] as const;
  const equal=(a:number|null|undefined,b:number|null|undefined)=>a==null||b==null?a===b:Math.abs(a-b)<0.00001;
  if(!keys.every(key=>equal(expected[key],entry[key]))||
     !MICRONUTRIENTS.every(({key})=>equal(expected.micronutrients?.[key],entry.micronutrients?.[key]??null)))continue;
  recent.set(food.id,{food,quantity:entry.quantity});
  if(recent.size===3)break;
 }
 return Array.from(recent.values());
}
