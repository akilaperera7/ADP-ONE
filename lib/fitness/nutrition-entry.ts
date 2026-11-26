import {scaleNutrients,recipeNutrients,zeroNutrients,type MealEntry,type Food,type Recipe} from './model';
import {recipeDraftError} from './nutrition-draft';
export function diaryEntryNutrients(existing:MealEntry|null,quantity:number|null,food:Food|undefined,recipe:Recipe|undefined,foods:Food[]){
 if(existing)return scaleNutrients(existing,(quantity??0)/existing.quantity);
 if(food)return scaleNutrients(food,(quantity??0)/100);
 if(recipe&&!recipeDraftError(recipe,foods))return scaleNutrients(recipeNutrients(recipe,foods),(quantity??0)/recipe.portions);
 return zeroNutrients();
}
