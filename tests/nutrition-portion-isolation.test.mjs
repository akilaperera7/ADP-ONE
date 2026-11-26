import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scaleNutrients,recipeNutrients,sumNutrients} from '../lib/fitness/model.ts';
const food={id:'food-a',calories:200,protein:20,carbs:10,fat:8,fiber:2,sugar:null,sodium:100,micronutrients:{iron:2}};
const recipe={id:'recipe-a',name:'Synthetic recipe',portions:4,ingredients:[{foodId:'food-a',quantity:400}],notes:'400 g raw input; 300 g cooked yield'};
test('two independent accounts can log different portions from an identical recipe without mutating it',()=>{
 const batch=recipeNutrients(recipe,[food]);
 const a={...scaleNutrients(batch,1/recipe.portions),quantity:1,meal:'Lunch'};
 const b={...scaleNutrients(batch,1.5/recipe.portions),quantity:1.5,meal:'Dinner'};
 assert.equal(a.calories,200);assert.equal(b.calories,300);assert.equal(a.protein,20);assert.equal(b.protein,30);assert.equal(a.sugar,null);
 assert.equal(sumNutrients([a]).calories,200);assert.equal(sumNutrients([b]).calories,300);assert.equal(recipe.portions,4);assert.equal(food.calories,200);
 const changedLibrary={...food,calories:500};assert.equal(recipeNutrients(recipe,[changedLibrary]).calories,2000);
 const edited=scaleNutrients(a,2/a.quantity);assert.equal(edited.calories,400);assert.equal(edited.protein,40);assert.equal(a.calories,200);assert.equal(b.calories,300);
 assert.equal(sumNutrients([]).calories,0);
});
