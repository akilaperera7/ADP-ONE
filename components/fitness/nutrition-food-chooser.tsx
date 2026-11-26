'use client';

import React from 'react';
import {Command,CommandInput,CommandList,CommandGroup,CommandItem} from '@/components/ui/command';
import {matchesNutritionSearch} from '@/lib/fitness/nutrition-draft';
import type {Food,Recipe} from '@/lib/fitness/model';
import styles from './nutrition-food-chooser.module.css';

type Props={foods:Food[];recipes:Recipe[];query:string;onQuery:(value:string)=>void;onFood:(food:Food)=>void;onRecipe:(recipe:Recipe)=>void;onCreate:()=>void};

/** Approved mobile food selection frame 72:3029. Actual library data, never design fixtures. */
export default function NutritionFoodChooser({foods,recipes,query,onQuery,onFood,onRecipe,onCreate}:Props){
 const matchingFoods=foods.filter(f=>matchesNutritionSearch([f.name,f.brand],query));
 const matchingRecipes=recipes.filter(r=>matchesNutritionSearch([r.name],query));
 return <div className={styles.content}>
   <Command className={styles.search} shouldFilter={false}>
     <label className={styles.searchLabel} htmlFor="nutrition-chooser-query">Search</label>
     <CommandInput id="nutrition-chooser-query" aria-label="Search saved foods or recipes" value={query} onValueChange={onQuery} placeholder="Search foods, brands or recipes"/>
     <CommandList className={styles.results}>
       <CommandGroup heading="Saved foods" className={styles.group}>
         {matchingFoods.length?matchingFoods.map(f=><CommandItem className={styles.item} key={f.id} value={'food:'+f.id} onSelect={()=>onFood(f)}>{f.name} · per 100 {f.unit}{f.brand&&<small>{f.brand}</small>}</CommandItem>):<p className={styles.empty}>No matching saved foods</p>}
       </CommandGroup>
       <CommandGroup heading="Recipes" className={styles.group}>
         {matchingRecipes.length?matchingRecipes.map(r=><CommandItem className={styles.item} key={r.id} value={'recipe:'+r.id} onSelect={()=>onRecipe(r)}>{r.name}</CommandItem>):<p className={styles.empty}>No matching recipes</p>}
       </CommandGroup>
     </CommandList>
   </Command>
   <button type="button" className={styles.create} onClick={onCreate}>Create saved food</button>
 </div>;
}
