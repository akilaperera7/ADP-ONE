// Date-only arithmetic: UTC noon avoids DST-related day-count errors.
import {shiftDay,sumNutrients,type MealEntry} from './model';
export const MAX_CUSTOM_NUTRITION_DAYS=366;
function validDate(value:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const t=Date.parse(value+'T12:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===value;}
export function nutritionPeriod(end:string,preset:number|'custom',customStart:string){
 if(!validDate(end))throw new Error('Invalid end date');
 const earliest=shiftDay(end,1-MAX_CUSTOM_NUTRITION_DAYS);
 const start=preset==='custom'?(validDate(customStart)&&customStart<=end?(customStart<earliest?earliest:customStart):end):shiftDay(end,1-preset);
 const days=Math.round((Date.parse(end+'T12:00:00Z')-Date.parse(start+'T12:00:00Z'))/86400000)+1;
 return {start,end,days};
}
export function summarizeNutritionPeriod(entries:MealEntry[],period:ReturnType<typeof nutritionPeriod>){
 const selected=entries.filter(e=>e.date>=period.start&&e.date<=period.end);
 return {entries:selected,total:sumNutrients(selected),loggedDays:new Set(selected.map(e=>e.date)).size,hasUnknownFiber:selected.some(e=>e.fiberUnknown)};
}
export function recordedNutrient(entries:MealEntry[],key:string){
 const values=entries.map(e=>key==='sugar'?e.sugar:key==='sodium'?e.sodium:e.micronutrients?.[key as keyof NonNullable<MealEntry['micronutrients']>]).filter((v):v is number=>typeof v==='number'&&Number.isFinite(v));
 return {value:values.length?values.reduce((a,b)=>a+b,0):null,partial:values.length>0&&values.length<entries.length};
}
