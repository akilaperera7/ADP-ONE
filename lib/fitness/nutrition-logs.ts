import {z} from 'zod';
import {authConfig,AuthSession} from './server-auth';
import {AppError,calculateRecipeEntry} from './repository';
import {FitnessState,MealEntry,MealType,scaleNutrients} from './model';
import {entryInputSchema,micronutrientsSchema} from './validation';

// Only the server-validated session supplies identity and the Data API token.
export async function nutritionRequest(auth:AuthSession,query:URLSearchParams,method='GET',body?:unknown):Promise<any[]> {
  const config=authConfig();
  if(!config||!auth.user||!auth.accessToken)throw new AppError('Sign in to access nutrition.',401);
  query.set('user_id','eq.'+auth.user.id);
  const response=await fetch(config.url+'/rest/v1/nutrition_logs?'+query,{method,headers:{apikey:config.key,Authorization:'Bearer '+auth.accessToken,'Content-Type':'application/json',Prefer:'return=representation'},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw new AppError(response.status===401?'Please sign in again.':'Nutrition could not be synced. Please retry.',response.status===401?401:response.status===409?409:503);
  const rows=await response.json();
  if(!Array.isArray(rows))throw new AppError('Unexpected nutrition response. Please retry.',503);
  return rows;
}

export function fromNutritionLog(row:any):MealEntry {
  const meals:Record<string,MealType>={breakfast:'Breakfast',lunch:'Lunch',dinner:'Dinner',snack:'Snacks',snacks:'Snacks'};
  const meal=meals[String(row.meal_type).trim().toLowerCase()]||'Snacks';
  return {micronutrients:micronutrientsSchema.parse(row.micronutrients??{}),id:row.id,date:row.meal_date,meal,name:row.food_name,brand:row.brand||'',foodId:row.food_id||null,recipeId:row.recipe_id||null,quantity:Number(row.quantity)||1,unit:row.unit||'portion',calories:Number(row.calories),protein:Number(row.protein_g),carbs:Number(row.carbs_g),fat:Number(row.fat_g),fiber:Number(row.fiber_g??0),sugar:row.sugar_g==null?null:Number(row.sugar_g),sodium:row.sodium_mg==null?null:Number(row.sodium_mg),confidence:row.is_estimate?'Estimated':row.confidence||'User defined',source:row.source||'Nutrition log',quantityDescription:row.quantity_description||undefined,fiberUnknown:row.fiber_g==null};
}

export async function loadNutritionLogs(auth:AuthSession):Promise<MealEntry[]> {
  const entries:MealEntry[]=[];
  // Offset pagination avoids silently dropping history at PostgREST's row limit.
  for(let offset=0;;offset+=500){
    const rows=await nutritionRequest(auth,new URLSearchParams({select:'*',order:'meal_date.asc,id.asc',limit:'500',offset:String(offset)}));
    entries.push(...rows.map(fromNutritionLog));
    if(rows.length<500)return entries;
  }
}

export function calculateLog(input:unknown,data:FitnessState,old?:MealEntry):MealEntry {
  const v=entryInputSchema.parse(input);
  if(old){
    if(old.foodId!==v.foodId||old.recipeId!==v.recipeId)throw new AppError('Change the amount or create a new food entry.');
    return {...old,...scaleNutrients(old,v.quantity/old.quantity),...v,quantityDescription:v.quantity===old.quantity?old.quantityDescription:undefined};
  }
  if(v.foodId){
    const food=data.foods.find(f=>f.id===v.foodId);
    if(!food)throw new AppError('Food not found.',404);
    return {...v,...scaleNutrients(food,v.quantity/100),name:food.name,brand:food.brand,unit:food.unit,source:food.source,confidence:food.confidence};
  }
  const recipe=data.recipes.find(r=>r.id===v.recipeId);
  if(!recipe)throw new AppError('Select a saved food or recipe.',400);
  return calculateRecipeEntry(v,recipe,data.foods);
}

export async function saveNutritionLog(auth:AuthSession,input:unknown,data:FitnessState,createOnly=false):Promise<MealEntry> {
  const v=entryInputSchema.parse(input);z.string().uuid().parse(v.id);
  const query=new URLSearchParams({id:'eq.'+v.id});
  const rows=await nutritionRequest(auth,query);
  if(createOnly && rows[0]){
    const existing=fromNutritionLog(rows[0]);
    if(existing.date===v.date&&existing.meal===v.meal&&existing.foodId===v.foodId&&
      existing.recipeId===v.recipeId&&existing.quantity===v.quantity)return existing;
    throw new AppError('An existing nutrition entry conflicts with this draft.',409);
  }
  const entry=calculateLog(v,data,rows[0]?fromNutritionLog(rows[0]):undefined);
  const body={micronutrients:entry.micronutrients??{},user_id:auth.user!.id,meal_date:entry.date,meal_type:entry.meal.toLowerCase(),food_name:entry.name,quantity_description:entry.quantityDescription||`${entry.quantity} ${entry.unit}`,calories:entry.calories,protein_g:entry.protein,carbs_g:entry.carbs,fat_g:entry.fat,is_estimate:entry.confidence==='Estimated',source:entry.source,food_id:entry.foodId,recipe_id:entry.recipeId,quantity:entry.quantity,unit:entry.unit,brand:entry.brand,fiber_g:entry.fiberUnknown?null:entry.fiber,sugar_g:entry.sugar,sodium_mg:entry.sodium,confidence:entry.confidence};
  const saved=await nutritionRequest(auth,rows.length?query:new URLSearchParams(),rows.length?'PATCH':'POST',rows.length?body:{...body,id:v.id});
  if(!saved[0])throw new AppError('Nutrition entry was not saved. Please refresh and retry.',409);
  return fromNutritionLog(saved[0]);
}

export async function deleteNutritionLog(auth:AuthSession,id:string){
  z.string().uuid().parse(id);
  const rows=await nutritionRequest(auth,new URLSearchParams({id:'eq.'+id}),'DELETE');
  if(!rows.length)throw new AppError('Nutrition entry not found.',404);
}
